import { z } from 'zod';
import { Prisma, type VoucherStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/http.js';
import { amountToWords } from '../lib/numberToWords.js';
import { round2 } from '../lib/format.js';
import type { AuthUser } from '../middleware/auth.js';

const optStr = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

const num = z.coerce.number().min(0).max(1e13).default(0);

export const lineSchema = z.object({
  accountCode: z.string().trim().max(50).default(''),
  accountName: z.string().trim().min(1, 'Account name is required').max(200),
  narration: optStr,
  debit: num,
  credit: num,
});

export const voucherSchema = z.object({
  date: z.coerce.date(),
  projectId: z.string().min(1, 'Project is required'),
  paymentMode: z.enum(['CHEQUE', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CASH']).default('CASH'),
  companyName: optStr,
  bankAccountName: optStr,
  bankAccountNumber: optStr,
  invoiceNumber: optStr,
  amountInWords: optStr,
  currency: z.string().trim().toUpperCase().min(3).max(5).default('RWF'),
  invoiceDetails: optStr,
  directorName: optStr,
  projectManagerName: optStr,
  financeManagerName: optStr,
  managingDirectorName: optStr,
  payeeName: optStr,
  receiptDate: z.coerce.date().optional().nullable(),
  notes: optStr,
  source: optStr,
  lines: z.array(lineSchema).min(1, 'Add at least one journal line').max(100),
});

export type VoucherInput = z.infer<typeof voucherSchema>;

export const voucherInclude = {
  project: true,
  lines: { orderBy: { position: 'asc' } },
  createdBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.VoucherInclude;

export type FullVoucher = Prisma.VoucherGetPayload<{ include: typeof voucherInclude }>;

export function totals(lines: { debit: unknown; credit: unknown }[]) {
  const debit = round2(lines.reduce((s, l) => s + Number(l.debit || 0), 0));
  const credit = round2(lines.reduce((s, l) => s + Number(l.credit || 0), 0));
  return { debit, credit, balanced: debit === credit && debit > 0, difference: round2(debit - credit) };
}

function validateLines(lines: VoucherInput['lines']) {
  lines.forEach((l, i) => {
    if (l.debit > 0 && l.credit > 0) throw new HttpError(400, `Line ${i + 1}: a line can be a debit or a credit, not both`);
    if (l.debit === 0 && l.credit === 0) throw new HttpError(400, `Line ${i + 1}: enter a debit or a credit amount`);
  });
}

/** Voucher numbers run separately for each company, starting at 1001. */
async function nextNumber(tx: Prisma.TransactionClient, companyId: string) {
  const key = `voucher:${companyId}`;
  const existing = await tx.counter.findUnique({ where: { key } });
  if (!existing) {
    const max = await tx.voucher.aggregate({ where: { companyId }, _max: { number: true } });
    const start = (max._max.number ?? 1000) + 1;
    await tx.counter.create({ data: { key, value: start } });
    return start;
  }
  const c = await tx.counter.update({ where: { key }, data: { value: { increment: 1 } } });
  return c.value;
}

async function assertProject(db: Prisma.TransactionClient, projectId: string, companyId: string) {
  const p = await db.project.findFirst({ where: { id: projectId, companyId }, select: { id: true } });
  if (!p) throw new HttpError(400, "Choose one of your company's projects");
}

function toData(input: VoucherInput) {
  validateLines(input.lines);
  const t = totals(input.lines);
  const { lines, ...rest } = input;
  return {
    data: {
      ...rest,
      amount: new Prisma.Decimal(t.debit),
      amountInWords: input.amountInWords || amountToWords(t.debit, input.currency),
    },
    lines: lines.map((l, i) => ({ ...l, position: i, debit: new Prisma.Decimal(l.debit), credit: new Prisma.Decimal(l.credit) })),
  };
}

export async function createVoucher(input: VoucherInput, user: AuthUser, tx?: Prisma.TransactionClient) {
  const run = async (db: Prisma.TransactionClient) => {
    const { data, lines } = toData(input);
    await assertProject(db, data.projectId, user.companyId);
    const number = await nextNumber(db, user.companyId);
    const v = await db.voucher.create({
      data: { ...data, number, companyId: user.companyId, source: data.source ?? 'manual', createdById: user.id, lines: { create: lines } },
      include: voucherInclude,
    });
    await db.auditLog.create({ data: { voucherId: v.id, userId: user.id, action: 'CREATED', note: data.source && data.source !== 'manual' ? `Imported from ${data.source}` : null } });
    return v;
  };
  return tx ? run(tx) : prisma.$transaction(run);
}

export async function updateVoucher(id: string, input: VoucherInput, user: AuthUser) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.voucher.findFirst({ where: { id, companyId: user.companyId } });
    if (!current) throw notFound('Voucher');
    if (!['DRAFT', 'REJECTED'].includes(current.status)) {
      throw new HttpError(409, `A ${current.status.toLowerCase()} voucher cannot be edited`);
    }
    const { data, lines } = toData(input);
    await assertProject(tx, data.projectId, user.companyId);
    await tx.voucherLine.deleteMany({ where: { voucherId: id } });
    const v = await tx.voucher.update({
      where: { id },
      data: { ...data, status: 'DRAFT', lines: { create: lines } },
      include: voucherInclude,
    });
    await tx.auditLog.create({ data: { voucherId: id, userId: user.id, action: 'UPDATED' } });
    return v;
  });
}

type Action = 'submit' | 'approve' | 'reject' | 'pay' | 'void' | 'reopen';

const transitions: Record<Action, { from: VoucherStatus[]; to: VoucherStatus; roles: string[] }> = {
  submit: { from: ['DRAFT'], to: 'SUBMITTED', roles: ['ACCOUNTANT'] },
  approve: { from: ['SUBMITTED'], to: 'APPROVED', roles: ['APPROVER'] },
  reject: { from: ['SUBMITTED'], to: 'REJECTED', roles: ['APPROVER'] },
  pay: { from: ['APPROVED'], to: 'PAID', roles: ['ACCOUNTANT'] },
  reopen: { from: ['REJECTED', 'SUBMITTED'], to: 'DRAFT', roles: ['ACCOUNTANT'] },
  void: { from: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'], to: 'VOID', roles: [] },
};

export async function changeStatus(id: string, action: Action, user: AuthUser, note?: string | null) {
  const rule = transitions[action];
  if (!rule) throw new HttpError(400, 'Unknown action');
  if (user.role !== 'ADMIN' && !rule.roles.includes(user.role)) {
    throw new HttpError(403, `Your role (${user.role.toLowerCase()}) cannot ${action} vouchers`);
  }
  return prisma.$transaction(async (tx) => {
    const v = await tx.voucher.findFirst({ where: { id, companyId: user.companyId }, include: { lines: true } });
    if (!v) throw notFound('Voucher');
    if (!rule.from.includes(v.status)) {
      throw new HttpError(409, `Cannot ${action} a voucher that is ${v.status.toLowerCase()}`);
    }
    if (action === 'submit') {
      const t = totals(v.lines);
      if (!t.balanced) throw new HttpError(400, `Debits (${t.debit}) and credits (${t.credit}) must balance before submitting`);
    }
    if (action === 'reject' && !note) throw new HttpError(400, 'Please give a reason for rejecting');
    const updated = await tx.voucher.update({ where: { id }, data: { status: rule.to }, include: voucherInclude });
    await tx.auditLog.create({ data: { voucherId: id, userId: user.id, action: rule.to, note: note || null } });
    return updated;
  });
}

export async function getVoucher(id: string, companyId: string) {
  const v = await prisma.voucher.findFirst({ where: { id, companyId }, include: voucherInclude });
  if (!v) throw notFound('Voucher');
  return v;
}

export function serialize(v: FullVoucher) {
  const t = totals(v.lines);
  return {
    ...v,
    amount: Number(v.amount),
    lines: v.lines.map((l) => ({ ...l, debit: Number(l.debit), credit: Number(l.credit) })),
    totals: t,
  };
}
