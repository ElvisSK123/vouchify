import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { cid, requireRole } from '../middleware/auth.js';
import { voucherRef } from '../lib/format.js';
import { amountToWords } from '../lib/numberToWords.js';
import {
  changeStatus, createVoucher, getVoucher, serialize, updateVoucher, voucherInclude, voucherSchema,
} from '../services/voucherService.js';
import { voucherPdf } from '../services/pdf.js';
import { registerWorkbook, vouchersWorkbook } from '../services/excel.js';
import archiver from 'archiver';
import { notifyVoucherStatus } from '../services/notifications.js';
import { fileSlug } from '../services/companyService.js';

const router = Router();

/** Who did it, for notifications. */
const actorOf = (req: Request) => ({ id: req.user!.id, name: req.user!.name, companyId: req.user!.companyId });

const emptyToUndef = (v: unknown) => (v === '' ? undefined : v);
const listQuery = z.object({
  q: z.string().trim().optional(),
  status: z.preprocess(emptyToUndef, z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID', 'VOID']).optional()),
  projectId: z.preprocess(emptyToUndef, z.string().optional()),
  currency: z.preprocess(emptyToUndef, z.string().trim().toUpperCase().max(5).optional()),
  from: z.preprocess(emptyToUndef, z.coerce.date().optional()),
  to: z.preprocess(emptyToUndef, z.coerce.date().optional()),
  /** An upload's id, or "manual" for vouchers created by hand */
  group: z.preprocess(emptyToUndef, z.string().max(64).optional()),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

function whereFrom(q: z.infer<typeof listQuery>, companyId: string): Prisma.VoucherWhereInput {
  const where: Prisma.VoucherWhereInput = { companyId };
  if (q.status) where.status = q.status;
  if (q.projectId) where.projectId = q.projectId;
  if (q.currency) where.currency = q.currency;
  if (q.group) where.uploadId = q.group === 'manual' ? null : q.group;
  if (q.from || q.to) where.date = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };
  if (q.q) {
    const n = Number(q.q.replace(/^jv-?/i, ''));
    const contains = { contains: q.q, mode: 'insensitive' as const };
    where.OR = [
      { companyName: contains }, { invoiceNumber: contains }, { invoiceDetails: contains },
      { project: { name: contains } }, { lines: { some: { narration: contains } } },
      ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : []),
    ];
  }
  return where;
}

const sendFile = (res: Response, buf: Buffer, name: string, type: string) => {
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send(buf);
};
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

router.get('/', async (req, res) => {
  const q = listQuery.parse(req.query);
  const where = whereFrom(q, cid(req));
  const [items, total] = await Promise.all([
    prisma.voucher.findMany({ where, include: voucherInclude, orderBy: [{ date: 'desc' }, { number: 'desc' }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.voucher.count({ where }),
  ]);
  res.json({ items: items.map(serialize), total, page: q.page, pageSize: q.pageSize });
});

router.get('/words', (req, res) => {
  const amount = Number(req.query.amount ?? 0);
  res.json({ words: amountToWords(amount, String(req.query.currency ?? 'RWF')) });
});

router.get('/export/register.xlsx', async (req, res) => {
  const q = listQuery.parse(req.query);
  const items = await prisma.voucher.findMany({ where: whereFrom(q, cid(req)), include: voucherInclude, orderBy: [{ date: 'asc' }, { number: 'asc' }], take: 10000 });
  sendFile(res, await registerWorkbook(items, req.user!.companyName), `voucher-register-${new Date().toISOString().slice(0, 10)}.xlsx`, XLSX_TYPE);
});

const idsSchema = z.object({ ids: z.array(z.string()).min(1).max(200) });
async function byIds(ids: string[], companyId: string) {
  const items = await prisma.voucher.findMany({ where: { id: { in: ids }, companyId }, include: voucherInclude, orderBy: { number: 'asc' } });
  if (!items.length) throw new HttpError(404, 'No vouchers found');
  return items;
}
router.post('/export/pdf', async (req, res) => {
  sendFile(res, await voucherPdf(await byIds(idsSchema.parse(req.body).ids, cid(req)), req.user!.companyName), 'vouchers.pdf', 'application/pdf');
});
router.post('/export/xlsx', async (req, res) => {
  sendFile(res, await vouchersWorkbook(await byIds(idsSchema.parse(req.body).ids, cid(req)), req.user!.companyName), 'vouchers.xlsx', XLSX_TYPE);
});

/* ---------------- Groups: the vouchers of one uploaded file, or the ones made by hand ---------------- */

const groupWhere = (companyId: string, group: string): Prisma.VoucherWhereInput => ({ companyId, uploadId: group === 'manual' ? null : group });

/** One entry per uploaded file with saved vouchers, plus "Manual vouchers": counts per status and totals per currency. */
router.get('/groups', async (req, res) => {
  const companyId = cid(req);
  const rows = await prisma.voucher.groupBy({ by: ['uploadId', 'status', 'currency'], where: { companyId }, _count: { _all: true }, _sum: { amount: true }, _max: { createdAt: true } });
  const ids = [...new Set(rows.map((r) => r.uploadId).filter((x): x is string => !!x))];
  const uploads = await prisma.upload.findMany({ where: { id: { in: ids }, companyId }, select: { id: true, fileName: true, createdAt: true, projects: true, result: false, createdBy: { select: { name: true } } } });
  const byId = new Map(uploads.map((u) => [u.id, u]));
  const groups = new Map<string, { id: string; fileName: string; createdAt: Date; uploadedBy: string | null; projects: string; count: number; statuses: Record<string, number>; amounts: Record<string, number> }>();
  for (const r of rows) {
    const id = r.uploadId ?? 'manual';
    const u = r.uploadId ? byId.get(r.uploadId) : undefined;
    const g = groups.get(id) ?? { id, fileName: u?.fileName ?? 'Vouchers made by hand', createdAt: u?.createdAt ?? r._max.createdAt ?? new Date(0), uploadedBy: u?.createdBy.name ?? null, projects: u?.projects ?? '', count: 0, statuses: {}, amounts: {} };
    if (!r.uploadId && r._max.createdAt && r._max.createdAt > g.createdAt) g.createdAt = r._max.createdAt;
    g.count += r._count._all;
    g.statuses[r.status] = (g.statuses[r.status] ?? 0) + r._count._all;
    g.amounts[r.currency] = Math.round(((g.amounts[r.currency] ?? 0) + Number(r._sum.amount ?? 0)) * 100) / 100;
    groups.set(id, g);
  }
  res.json([...groups.values()].sort((a, b) => +b.createdAt - +a.createdAt));
});

const BULK: Record<'submit' | 'approve' | 'pay', { from: 'DRAFT' | 'SUBMITTED' | 'APPROVED'; roles: string[] }> = {
  submit: { from: 'DRAFT', roles: ['ADMIN', 'ACCOUNTANT'] },
  approve: { from: 'SUBMITTED', roles: ['ADMIN', 'APPROVER'] },
  pay: { from: 'APPROVED', roles: ['ADMIN', 'ACCOUNTANT'] },
};

/** Moves every eligible voucher of a group one step: submit drafts, approve submitted ones, or mark approved ones paid. */
router.post('/groups/:group/status', async (req, res) => {
  const { action } = z.object({ action: z.enum(['submit', 'approve', 'pay']) }).parse(req.body);
  const rule = BULK[action];
  if (!rule.roles.includes(req.user!.role)) throw new HttpError(403, `Your role (${req.user!.role.toLowerCase()}) cannot ${action} vouchers`);
  const list = await prisma.voucher.findMany({ where: { ...groupWhere(cid(req), String(req.params.group)), status: rule.from }, select: { id: true, number: true }, orderBy: { number: 'asc' }, take: 5000 });
  let done = 0;
  const changed: { id: string; number: number; createdById: string }[] = [];
  const failed: { number: number; reason: string }[] = [];
  for (const v of list) {
    try {
      changed.push(await changeStatus(v.id, action, req.user!));
      done++;
    } catch (err) {
      failed.push({ number: v.number, reason: err instanceof Error ? err.message : 'Failed' });
    }
  }
  await notifyVoucherStatus(actorOf(req), action, changed).catch((e) => console.error('notify failed', e));
  res.json({ done, failed: failed.length, examples: failed.slice(0, 5) });
});

/** Every voucher of a group as separate PDFs in one ZIP, numbered in order. */
router.post('/groups/:group/zip', async (req, res) => {
  const items = await prisma.voucher.findMany({ where: groupWhere(cid(req), String(req.params.group)), include: voucherInclude, orderBy: { number: 'asc' }, take: 3000 });
  if (!items.length) throw new HttpError(404, 'No vouchers found');
  const folder = `${fileSlug(req.user!.companyName)}_Vouchers`;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${folder}.zip"`);
  const zip = archiver('zip', { zlib: { level: 6 } });
  zip.on('error', (err) => res.destroy(err));
  zip.pipe(res);
  const width = Math.max(3, String(items.length).length);
  let i = 0;
  for (const v of items) {
    i++;
    zip.append(await voucherPdf([v], req.user!.companyName), { name: `${folder}/${String(i).padStart(width, '0')}_${voucherRef(v.number)}.pdf` });
  }
  await zip.finalize();
});

router.get('/:id', async (req, res) => {
  const v = await getVoucher(String(req.params.id), cid(req));
  const audit = await prisma.auditLog.findMany({ where: { voucherId: v.id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' } });
  res.json({ ...serialize(v), audit });
});

router.get('/:id/pdf', async (req, res) => {
  const v = await getVoucher(String(req.params.id), cid(req));
  sendFile(res, await voucherPdf([v], req.user!.companyName), `${voucherRef(v.number)}.pdf`, 'application/pdf');
});

router.get('/:id/xlsx', async (req, res) => {
  const v = await getVoucher(String(req.params.id), cid(req));
  sendFile(res, await vouchersWorkbook([v], req.user!.companyName), `${voucherRef(v.number)}.xlsx`, XLSX_TYPE);
});

router.post('/', requireRole('ACCOUNTANT'), async (req, res) => {
  res.status(201).json(serialize(await createVoucher(voucherSchema.parse(req.body), req.user!)));
});

router.put('/:id', requireRole('ACCOUNTANT'), async (req, res) => {
  res.json(serialize(await updateVoucher(String(req.params.id), voucherSchema.parse(req.body), req.user!)));
});

router.post('/:id/duplicate', requireRole('ACCOUNTANT'), async (req, res) => {
  const v = await getVoucher(String(req.params.id), cid(req));
  const copy = await createVoucher(
    voucherSchema.parse({
      ...v,
      amountInWords: null,
      source: `copy of ${voucherRef(v.number)}`,
      date: new Date(),
      lines: v.lines.map((l) => ({ accountCode: l.accountCode, accountName: l.accountName, narration: l.narration, debit: Number(l.debit), credit: Number(l.credit) })),
    }),
    req.user!,
  );
  res.status(201).json(serialize(copy));
});

/** Changes the status of several selected vouchers; each one follows the same rules as a single change. */
router.post('/status', async (req, res) => {
  const { ids, action, note } = z
    .object({ ids: z.array(z.string()).min(1).max(200), action: z.enum(['submit', 'approve', 'reject', 'pay', 'void', 'reopen']), note: z.string().trim().max(500).optional() })
    .parse(req.body);
  const list = await prisma.voucher.findMany({ where: { id: { in: ids }, companyId: cid(req) }, select: { id: true, number: true }, orderBy: { number: 'asc' } });
  let done = 0;
  const changed: { id: string; number: number; createdById: string }[] = [];
  const failed: { number: number; reason: string }[] = [];
  for (const v of list) {
    try {
      changed.push(await changeStatus(v.id, action, req.user!, note));
      done++;
    } catch (err) {
      failed.push({ number: v.number, reason: err instanceof Error ? err.message : 'Failed' });
    }
  }
  await notifyVoucherStatus(actorOf(req), action, changed, note).catch((e) => console.error('notify failed', e));
  res.json({ done, failed: failed.length, examples: failed.slice(0, 5) });
});

router.post('/:id/status', async (req, res) => {
  const { action, note } = z
    .object({ action: z.enum(['submit', 'approve', 'reject', 'pay', 'void', 'reopen']), note: z.string().trim().max(500).optional() })
    .parse(req.body);
  const updated = await changeStatus(String(req.params.id), action, req.user!, note);
  await notifyVoucherStatus(actorOf(req), action, [updated], note).catch((e) => console.error('notify failed', e));
  res.json(serialize(updated));
});

router.delete('/:id', requireRole('ACCOUNTANT'), async (req, res) => {
  const v = await getVoucher(String(req.params.id), cid(req));
  if (v.status !== 'DRAFT') throw new HttpError(409, 'Only draft vouchers can be deleted. Void it instead.');
  await prisma.voucher.delete({ where: { id: v.id } });
  res.status(204).end();
});

export default router;
