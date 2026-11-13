import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { cid } from '../middleware/auth.js';
import { serialize, voucherInclude } from '../services/voucherService.js';

const router = Router();

router.get('/', async (req, res) => {
  const companyId = cid(req);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [byStatus, month, recent, byProject, projectCount] = await Promise.all([
    prisma.voucher.groupBy({ by: ['status', 'currency'], where: { companyId }, _count: { _all: true }, _sum: { amount: true } }),
    prisma.voucher.aggregate({ where: { companyId, date: { gte: monthStart }, status: { not: 'VOID' } }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.voucher.findMany({ where: { companyId }, include: voucherInclude, orderBy: { createdAt: 'desc' }, take: 8 }),
    prisma.voucher.groupBy({
      by: ['projectId'],
      where: { companyId, status: { in: ['APPROVED', 'PAID'] } },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 6,
    }),
    prisma.project.count({ where: { companyId } }),
  ]);
  const projects = await prisma.project.findMany({ where: { companyId, id: { in: byProject.map((p) => p.projectId) } } });
  res.json({
    // amount sums every currency (kept for older clients); amounts splits it per currency
    status: byStatus.reduce<Record<string, { count: number; amount: number; amounts: Record<string, number> }>>((acc, s) => {
      const e = (acc[s.status] ??= { count: 0, amount: 0, amounts: {} });
      const amt = Number(s._sum.amount ?? 0);
      e.count += s._count._all;
      e.amount += amt;
      e.amounts[s.currency] = (e.amounts[s.currency] ?? 0) + amt;
      return acc;
    }, {}),
    currencies: [...new Set(byStatus.map((s) => s.currency))].sort(),
    thisMonth: { count: month._count._all, amount: Number(month._sum.amount ?? 0) },
    projectCount,
    topProjects: byProject.map((p) => ({
      name: projects.find((x) => x.id === p.projectId)?.name ?? '—',
      count: p._count._all,
      amount: Number(p._sum.amount ?? 0),
    })),
    recent: recent.map(serialize),
  });
});

export default router;
