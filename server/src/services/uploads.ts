/**
 * Excel to Voucher uploads: each file is kept as one record with what was read from it,
 * so the page can list uploads as cards and open any of them again later.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/http.js';
import type { AuthUser } from '../middleware/auth.js';
import { parseBatchWorkbook } from './batchVouchers.js';
import type { BatchResult, ParseOptions } from './sheetUtils.js';
import type { Overrides } from './genericSheet.js';

export function summarize(result: BatchResult) {
  const vs = result.vouchers;
  return {
    rowCount: result.transactionCount,
    voucherCount: vs.length,
    balanced: vs.filter((v) => v.status === 'Balanced').length,
    unbalanced: vs.filter((v) => v.status === 'Unbalanced').length,
    needsReview: vs.filter((v) => v.status === 'Needs Review').length,
    projects: [...new Set(vs.map((v) => v.project).filter(Boolean))].slice(0, 5).join(', ').slice(0, 300),
  };
}

async function companyCurrency(companyId: string) {
  return (await prisma.company.findUnique({ where: { id: companyId }, select: { currency: true } }))?.currency ?? 'RWF';
}

export async function createUpload(user: AuthUser, fileName: string, buffer: Buffer, mapping?: Overrides, currency?: string) {
  const result = parseBatchWorkbook(buffer, fileName, mapping, { defaultCurrency: await companyCurrency(user.companyId), currency });
  const upload = await prisma.upload.create({
    data: {
      companyId: user.companyId,
      createdById: user.id,
      fileName: fileName.slice(0, 255),
      fileSize: buffer.length,
      fileData: new Uint8Array(buffer),
      result: result as unknown as Prisma.InputJsonValue,
      mapping: mapping ? (mapping as Prisma.InputJsonValue) : Prisma.DbNull,
      currency: currency ?? null,
      ...summarize(result),
    },
    select: { id: true },
  });
  return getUpload(upload.id, user.companyId);
}

async function ownUpload(id: string, companyId: string) {
  const u = await prisma.upload.findFirst({ where: { id, companyId } });
  if (!u) throw notFound('Upload');
  return u;
}

/** Reads the stored file again, e.g. with a corrected column matching or a different currency. Vouchers already deleted come back. */
export async function reparseUpload(id: string, user: AuthUser, mapping?: Overrides, currency?: string, choices: Pick<ParseOptions, 'grouping' | 'lineAccount' | 'paidFrom'> = {}) {
  const u = await ownUpload(id, user.companyId);
  if (!u.fileData) throw notFound('The original file');
  // The choices are kept inside the stored result (result.choices), so the next read starts from them
  const result = parseBatchWorkbook(Buffer.from(u.fileData), u.fileName, mapping, { defaultCurrency: await companyCurrency(user.companyId), currency, ...choices });
  await prisma.upload.update({
    where: { id },
    data: {
      result: result as unknown as Prisma.InputJsonValue,
      mapping: mapping && Object.keys(mapping).length ? (mapping as Prisma.InputJsonValue) : Prisma.DbNull,
      currency: currency ?? null,
      ...summarize(result),
    },
  });
  return getUpload(id, user.companyId);
}

/** Removes generated vouchers from an upload (not from the Excel file, and not vouchers already saved). */
export async function removeFromUpload(id: string, companyId: string, keys: string[]) {
  const u = await ownUpload(id, companyId);
  const result = u.result as unknown as BatchResult | null;
  if (!result) throw notFound('Upload');
  const gone = new Set(keys);
  const next = { ...result, vouchers: result.vouchers.filter((v) => !gone.has(v.key)) };
  await prisma.upload.update({ where: { id }, data: { result: next as unknown as Prisma.InputJsonValue, ...summarize(next), rowCount: result.transactionCount } });
  return getUpload(id, companyId);
}

/**
 * Removes an upload from Excel to Voucher. Vouchers already saved from it stay under Vouchers, still grouped by the file;
 * only the file and the unsaved generated vouchers are dropped.
 */
export async function deleteUpload(id: string, companyId: string) {
  await ownUpload(id, companyId);
  const saved = await prisma.voucher.count({ where: { uploadId: id } });
  if (saved) await prisma.upload.update({ where: { id }, data: { fileData: null, result: Prisma.DbNull } });
  else await prisma.upload.delete({ where: { id } });
  return { keptSavedVouchers: saved };
}

export async function getUpload(id: string, companyId: string) {
  const u = await prisma.upload.findFirst({
    where: { id, companyId },
    select: {
      id: true, fileName: true, fileSize: true, result: true, mapping: true, currency: true, createdAt: true,
      createdBy: { select: { name: true } },
      vouchers: { select: { id: true, number: true, status: true, batchKey: true } },
    },
  });
  if (!u || !u.result) throw notFound('Upload');
  const saved: Record<string, { id: string; number: number; status: string }> = {};
  for (const v of u.vouchers) if (v.batchKey) saved[v.batchKey] = { id: v.id, number: v.number, status: v.status };
  const { vouchers: _v, ...rest } = u;
  return { ...rest, saved };
}

/** Cards for Excel to Voucher: uploads that still have their generated vouchers. */
export async function listUploads(companyId: string) {
  const uploads = await prisma.upload.findMany({
    where: { companyId, NOT: { result: { equals: Prisma.DbNull } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true, fileName: true, fileSize: true, createdAt: true, projects: true, rowCount: true, voucherCount: true,
      balanced: true, unbalanced: true, needsReview: true, currency: true, createdBy: { select: { name: true } },
    },
  });
  const counts = await prisma.voucher.groupBy({
    by: ['uploadId', 'status'],
    where: { companyId, uploadId: { in: uploads.map((u) => u.id) } },
    _count: { _all: true },
  });
  return uploads.map((u) => {
    const statuses: Record<string, number> = {};
    for (const c of counts) if (c.uploadId === u.id) statuses[c.status] = c._count._all;
    return { ...u, saved: Object.values(statuses).reduce((a, b) => a + b, 0), statuses };
  });
}
