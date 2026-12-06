import { Router } from 'express';
import multer from 'multer';
import archiver from 'archiver';
import { z } from 'zod';
import { HttpError } from '../lib/http.js';
import { parseBatchWorkbook, type BatchResult, type BatchVoucher } from '../services/batchVouchers.js';
import { createUpload, deleteUpload, getUpload, listUploads, removeFromUpload, reparseUpload } from '../services/uploads.js';
import { batchVoucherPdf } from '../services/batchPdf.js';
import { fileSlug } from '../services/companyService.js';
import { prisma } from '../lib/prisma.js';
import { cid, requireRole } from '../middleware/auth.js';
import { saveBatchVouchers } from '../services/saveBatch.js';
import { normalizeCurrency } from '../lib/currencies.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    // Multer reads the file name as latin1; browsers send UTF-8, so Chinese/French names arrive garbled
    const utf8 = Buffer.from(file.originalname, 'latin1').toString('utf8');
    if (!utf8.includes('�')) file.originalname = utf8;
    cb(null, /\.(xlsx|xlsm|xls|csv)$/i.test(file.originalname));
  },
});

const entry = z.object({
  row: z.number(),
  nr: z.string(),
  code: z.string(),
  name: z.string(),
  narration: z.string(),
  debit: z.number().nullable(),
  credit: z.number().nullable(),
  extra: z.record(z.string(), z.string()).optional(),
  supplier: z.string().max(500).optional(),
});
const voucher = z.object({
  key: z.string(),
  no: z.number().int().min(0).default(0),
  ref: z.string(),
  date: z.string().nullable(),
  rawDate: z.string(),
  supplier: z.string(),
  paymentMode: z.string(),
  paymentModeRaw: z.string(),
  project: z.string(),
  invoiceNumber: z.string(),
  bankAccountName: z.string(),
  bankAccountNumber: z.string(),
  currency: z.string(),
  entries: z.array(entry).min(1),
  totalDebit: z.number(),
  totalCredit: z.number(),
  difference: z.number(),
  amount: z.number(),
  amountInWords: z.string(),
  status: z.enum(['Balanced', 'Unbalanced', 'Needs Review']),
  issues: z.array(z.string()),
  fileName: z.string().regex(/^[\w.() -]+\.pdf$/),
  description: z.string().default(''),
  details: z.array(z.object({ label: z.string(), zh: z.string(), value: z.string() })).default([]),
  lineColumns: z.array(z.object({ key: z.string(), label: z.string(), zh: z.string(), align: z.enum(['left', 'right']), weight: z.number() })).default([]),
  originalAmount: z.string().default(''),
});

const uses = z.enum([
  'ref', 'date', 'debit', 'credit', 'amount', 'dc', 'code', 'name', 'narration', 'supplier',
  'mode', 'project', 'invoice', 'bankName', 'bankNumber', 'currency', 'nr', 'creditName', 'vat', 'detail', 'skip',
]);
const mappingSchema = z.record(z.string().max(300), uses).refine((m) => Object.keys(m).length <= 300, 'Too many columns');

/** Optional `mapping` field: JSON of column heading -> what it means, sent when someone corrects the matching. */
router.post('/parse', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an .xlsx, .xls or .csv file');
  let mapping: z.infer<typeof mappingSchema> | undefined;
  if (typeof req.body?.mapping === 'string' && req.body.mapping) {
    try {
      mapping = mappingSchema.parse(JSON.parse(req.body.mapping));
    } catch {
      throw new HttpError(400, 'The column matching could not be read');
    }
  }
  const company = await prisma.company.findUnique({ where: { id: cid(req) }, select: { currency: true } });
  const chosen = typeof req.body?.currency === 'string' && req.body.currency ? req.body.currency : undefined;
  if (chosen && !normalizeCurrency(chosen)) throw new HttpError(400, `"${chosen}" is not a currency code`);
  res.json(parseBatchWorkbook(req.file.buffer, req.file.originalname, mapping, { defaultCurrency: company?.currency, currency: chosen }));
});

router.post('/pdf', async (req, res) => {
  const v = voucher.parse(req.body.voucher) as BatchVoucher;
  const pdf = await batchVoucherPdf(v, req.user!.companyName);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${v.fileName}"`);
  res.send(pdf);
});

router.post('/zip', async (req, res) => {
  const list = z.array(voucher).min(1).parse(req.body.vouchers) as BatchVoucher[];
  res.setHeader('Content-Type', 'application/zip');
  const folder = `${fileSlug(req.user!.companyName)}_Generated_Vouchers`;
  res.setHeader('Content-Disposition', `attachment; filename="${folder}.zip"`);
  const zip = archiver('zip', { zlib: { level: 6 } });
  zip.on('error', (err) => res.destroy(err));
  zip.pipe(res);
  // Number first so the files sort in the same order as the list: 001_Voucher_119.pdf
  const width = Math.max(3, String(Math.max(0, ...list.map((v) => v.no))).length);
  for (const v of list) {
    const prefix = v.no ? `${String(v.no).padStart(width, '0')}_` : '';
    zip.append(await batchVoucherPdf(v, req.user!.companyName), { name: `${folder}/${prefix}${v.fileName}` });
  }
  await zip.finalize();
});

/* ---------------- Uploads: each file is kept, listed as a card and opened again later ---------------- */

function readMapping(raw: unknown) {
  if (raw === undefined || raw === null || raw === '') return undefined;
  try {
    return mappingSchema.parse(typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch {
    throw new HttpError(400, 'The column matching could not be read');
  }
}
const accountChoice = z.object({ code: z.string().trim().max(50), name: z.string().trim().min(1).max(200) }).nullable().optional();
const choicesSchema = z.object({
  grouping: z.enum(['auto', 'row', 'date', 'supplier', 'all']).optional(),
  lineAccount: accountChoice,
  paidFrom: accountChoice,
});
/** Optional `choices`: how to group rows without voucher numbers, the account for lines without one, the account paid from */
function readChoices(raw: unknown) {
  if (raw === undefined || raw === null || raw === '') return {};
  try {
    return choicesSchema.parse(typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch {
    throw new HttpError(400, 'The choices for this file could not be read');
  }
}
function readCurrency(raw: unknown) {
  if (typeof raw !== 'string' || !raw) return undefined;
  if (!normalizeCurrency(raw)) throw new HttpError(400, `"${raw}" is not a currency code`);
  return raw;
}

router.get('/uploads', async (req, res) => {
  res.json(await listUploads(cid(req)));
});

router.post('/uploads', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an .xlsx, .xls or .csv file');
  res.status(201).json(await createUpload(req.user!, req.file.originalname, req.file.buffer, readMapping(req.body?.mapping), readCurrency(req.body?.currency)));
});

router.get('/uploads/:id', async (req, res) => {
  res.json(await getUpload(String(req.params.id), cid(req)));
});

router.post('/uploads/:id/reparse', async (req, res) => {
  res.json(await reparseUpload(String(req.params.id), req.user!, readMapping(req.body?.mapping), readCurrency(req.body?.currency), readChoices(req.body?.choices)));
});

router.post('/uploads/:id/remove', async (req, res) => {
  const { keys } = z.object({ keys: z.array(z.string()).min(1).max(5000) }).parse(req.body);
  res.json(await removeFromUpload(String(req.params.id), cid(req), keys));
});

router.delete('/uploads/:id', async (req, res) => {
  res.json(await deleteUpload(String(req.params.id), cid(req)));
});

/** Saves vouchers of an upload (all, or the given keys) as draft vouchers linked to the upload. */
router.post('/uploads/:id/save', requireRole('ACCOUNTANT'), async (req, res) => {
  const body = z.object({ keys: z.array(z.string()).max(5000).optional(), projectId: z.string().optional().nullable() }).parse(req.body);
  const u = await getUpload(String(req.params.id), cid(req));
  const result = u.result as unknown as BatchResult;
  const wanted = body.keys ? new Set(body.keys) : null;
  const list = result.vouchers.filter((v) => !wanted || wanted.has(v.key));
  if (!list.length) throw new HttpError(400, 'Choose at least one voucher to save');
  const results = await saveBatchVouchers(list, u.fileName, req.user!, body.projectId || undefined, u.id);
  res.json({
    saved: results.filter((r) => r.status === 'saved').length,
    skipped: results.filter((r) => r.status === 'skipped').length,
    failed: results.filter((r) => r.status === 'failed').length,
    results,
  });
});

/**
 * Saves generated vouchers as draft vouchers in the database. Body: { file, vouchers, projectId? }.
 * Vouchers already saved from the same file are skipped, so pressing Save twice is safe.
 */
router.post('/save', requireRole('ACCOUNTANT'), async (req, res) => {
  const body = z
    .object({
      file: z.string().trim().min(1).max(255),
      projectId: z.string().optional().nullable(),
      vouchers: z.array(voucher).min(1).max(2000),
    })
    .parse(req.body);
  const results = await saveBatchVouchers(body.vouchers as BatchVoucher[], body.file, req.user!, body.projectId || undefined);
  res.json({
    saved: results.filter((r) => r.status === 'saved').length,
    skipped: results.filter((r) => r.status === 'skipped').length,
    failed: results.filter((r) => r.status === 'failed').length,
    results,
  });
});

export default router;
