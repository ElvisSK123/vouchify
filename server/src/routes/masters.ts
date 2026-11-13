import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/http.js';
import { cid, requireRole } from '../middleware/auth.js';

const opt = z.string().trim().max(200).optional().nullable().transform((v) => v || null);

async function ownProject(req: Request) {
  const p = await prisma.project.findFirst({ where: { id: String(req.params.id), companyId: cid(req) }, select: { id: true } });
  if (!p) throw notFound('Project');
  return p.id;
}
async function ownAccount(req: Request) {
  const a = await prisma.account.findFirst({ where: { id: String(req.params.id), companyId: cid(req) }, select: { id: true } });
  if (!a) throw notFound('Account');
  return a.id;
}

export const projects = Router();
const projectSchema = z.object({ name: z.string().trim().min(2).transform((s) => s.toUpperCase()), code: opt, cashAccountCode: opt, cashAccountName: opt, active: z.boolean().optional() });

/** Per-project figures read from existing vouchers: amounts per currency (void excluded), counts per status, last voucher date. */
async function projectStats(companyId: string, projectId?: string) {
  const rows = await prisma.voucher.groupBy({
    by: ['projectId', 'status', 'currency'],
    where: { companyId, ...(projectId ? { projectId } : {}) },
    _count: { _all: true },
    _sum: { amount: true },
    _max: { date: true },
  });
  const stats = new Map<string, { amounts: Record<string, number>; statuses: Record<string, number>; lastVoucherAt: Date | null }>();
  for (const r of rows) {
    const s = stats.get(r.projectId) ?? { amounts: {}, statuses: {}, lastVoucherAt: null };
    s.statuses[r.status] = (s.statuses[r.status] ?? 0) + r._count._all;
    if (r.status !== 'VOID') s.amounts[r.currency] = (s.amounts[r.currency] ?? 0) + Number(r._sum.amount ?? 0);
    if (r._max.date && (!s.lastVoucherAt || r._max.date > s.lastVoucherAt)) s.lastVoucherAt = r._max.date;
    stats.set(r.projectId, s);
  }
  return stats;
}
const emptyStats = { amounts: {}, statuses: {}, lastVoucherAt: null };

projects.get('/', async (req, res) => {
  const companyId = cid(req);
  const [rows, stats] = await Promise.all([
    prisma.project.findMany({ where: { companyId }, orderBy: { name: 'asc' }, include: { _count: { select: { vouchers: true } } } }),
    projectStats(companyId),
  ]);
  res.json(rows.map((p) => ({ ...p, stats: stats.get(p.id) ?? emptyStats })));
});
projects.get('/:id', async (req, res) => {
  const id = await ownProject(req);
  const [p, stats] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id }, include: { _count: { select: { vouchers: true } } } }),
    projectStats(cid(req), id),
  ]);
  res.json({ ...p, stats: stats.get(id) ?? emptyStats });
});
projects.post('/', requireRole('ACCOUNTANT'), async (req, res) => {
  res.status(201).json(await prisma.project.create({ data: { ...projectSchema.parse(req.body), companyId: cid(req) } }));
});
projects.patch('/:id', requireRole('ACCOUNTANT'), async (req, res) => {
  res.json(await prisma.project.update({ where: { id: await ownProject(req) }, data: projectSchema.partial().parse(req.body) }));
});

export const accounts = Router();
const accountSchema = z.object({
  code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200),
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']).default('EXPENSE'),
  active: z.boolean().optional(),
});

accounts.get('/', async (req, res) => {
  res.json(await prisma.account.findMany({ where: { companyId: cid(req) }, orderBy: { code: 'asc' } }));
});
accounts.post('/', requireRole('ACCOUNTANT'), async (req, res) => {
  res.status(201).json(await prisma.account.create({ data: { ...accountSchema.parse(req.body), companyId: cid(req) } }));
});
accounts.patch('/:id', requireRole('ACCOUNTANT'), async (req, res) => {
  res.json(await prisma.account.update({ where: { id: await ownAccount(req) }, data: accountSchema.partial().parse(req.body) }));
});
accounts.delete('/:id', requireRole('ACCOUNTANT'), async (req, res) => {
  await prisma.account.delete({ where: { id: await ownAccount(req) } });
  res.status(204).end();
});
