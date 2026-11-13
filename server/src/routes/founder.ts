/**
 * Founder workspace API (/api/founder), used by the separate Vouchify Admin site (admin/). Every route needs a signed-in account whose email is in FOUNDER_EMAILS.
 * It shows platform-wide figures and accounts, never voucher contents, files or passwords.
 * Revenue counts only payments marked PAID with a recorded verification.
 */
import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import os from 'node:os';
import { prisma } from '../lib/prisma.js';
import { env } from '../lib/env.js';
import { HttpError, notFound } from '../lib/http.js';
import { apiStats, audit, isFounderEmail, requireFounder, startedAt } from '../lib/platform.js';
import { notRemoved } from '../services/accountRemoval.js';

const router = Router();
router.use(requireFounder);

/* ------------------------------------------------------------------ Dates (Kigali, UTC+2, no daylight saving) */

const OFFSET = 2 * 60 * 60 * 1000;
const TZ = 'Africa/Kigali';
const kDay = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);
/** Midnight in Kigali of the given Kigali calendar day, as a UTC instant. */
const kMidnight = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET);
const startOfToday = () => kMidnight(kDay(new Date()));
const startOfMonth = (monthsBack = 0) => {
  const [y, m] = kDay(new Date()).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 - monthsBack, 1));
  return kMidnight(d.toISOString().slice(0, 10));
};
const startOfYear = () => kMidnight(`${kDay(new Date()).slice(0, 4)}-01-01`);

const RANGES = ['today', '7d', '30d', '90d', 'year', 'all'] as const;
type Range = (typeof RANGES)[number];
const rangeSchema = z.enum(RANGES).catch('30d');

async function rangeBounds(range: Range): Promise<{ from: Date; unit: 'day' | 'month' }> {
  const days = (n: number) => kMidnight(kDay(new Date(Date.now() - (n - 1) * 86400000)));
  switch (range) {
    case 'today': return { from: startOfToday(), unit: 'day' };
    case '7d': return { from: days(7), unit: 'day' };
    case '30d': return { from: days(30), unit: 'day' };
    case '90d': return { from: days(90), unit: 'day' };
    case 'year': return { from: startOfYear(), unit: 'month' };
    case 'all': {
      const first = await prisma.company.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } });
      const from = first ? kMidnight(`${kDay(first.createdAt).slice(0, 7)}-01`) : startOfYear();
      return { from, unit: 'month' };
    }
  }
}

/** Every bucket key from `from` until now, so charts show empty days or months as zero. */
function bucketKeys(from: Date, unit: 'day' | 'month') {
  const keys: string[] = [];
  const end = kDay(new Date());
  if (unit === 'day') {
    for (let d = kDay(from); d <= end; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) keys.push(d);
  } else {
    let [y, m] = kDay(from).split('-').map(Number);
    const last = end.slice(0, 7);
    for (;;) {
      const k = `${y}-${String(m).padStart(2, '0')}`;
      keys.push(k);
      if (k >= last) break;
      m++; if (m > 12) { m = 1; y++; }
    }
  }
  return keys;
}

const TABLES = { User: 'User', Company: 'Company', Voucher: 'Voucher', UsageEvent: 'UsageEvent', Payment: 'Payment', Subscription: 'Subscription' } as const;
const bucket = (col: string, unit: 'day' | 'month') =>
  Prisma.raw(`to_char(date_trunc('${unit}', ("${col}" AT TIME ZONE 'UTC') AT TIME ZONE '${TZ}'), '${unit === 'day' ? 'YYYY-MM-DD' : 'YYYY-MM'}')`);

/** Count (or sum of a column) per day/month, filled with zeros for missing buckets. */
async function series(table: keyof typeof TABLES, col: string, from: Date, unit: 'day' | 'month', opts: { where?: Prisma.Sql; sum?: string } = {}) {
  const value = opts.sum ? Prisma.raw(`COALESCE(SUM("${opts.sum}"),0)::bigint`) : Prisma.raw('count(*)::bigint');
  const rows = await prisma.$queryRaw<{ b: string; n: bigint }[]>`
    SELECT ${bucket(col, unit)} AS b, ${value} AS n FROM ${Prisma.raw(`"${TABLES[table]}"`)}
    WHERE ${Prisma.raw(`"${col}"`)} >= ${from} ${opts.where ?? Prisma.empty} GROUP BY 1`;
  const map = new Map(rows.map((r) => [r.b, Number(r.n)]));
  return bucketKeys(from, unit).map((b) => ({ b, v: map.get(b) ?? 0 }));
}

const pct = (now: number, before: number) => (before === 0 ? (now > 0 ? null : 0) : Math.round(((now - before) / before) * 1000) / 10);
const sumPaid = async (where: Prisma.PaymentWhereInput = {}) => (await prisma.payment.aggregate({ where: { status: 'PAID', ...where }, _sum: { amount: true } }))._sum.amount ?? 0;

/* ------------------------------------------------------------------ Subscriptions helpers */

const LIVE: Prisma.SubscriptionWhereInput = { status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } };
/** Monthly value of a subscription (yearly divided by 12). Custom cycles count as monthly. */
const monthlyValue = (s: { amount: number; billingCycle: string }) => (s.billingCycle === 'YEARLY' ? s.amount / 12 : s.amount);

/** Estimated MRR at a moment: paying subscriptions (not trials) that had started and not yet ended. */
async function mrrAt(at: Date) {
  const subs = await prisma.subscription.findMany({
    where: { startDate: { lte: at }, OR: [{ endedAt: null }, { endedAt: { gt: at } }], status: { not: 'TRIAL' } },
    select: { amount: true, billingCycle: true, status: true },
  });
  return Math.round(subs.reduce((t, s) => t + monthlyValue(s), 0));
}

/** The current (trial, active or overdue) subscription of each company, newest first. */
async function currentPlans(companyIds?: string[]) {
  const subs = await prisma.subscription.findMany({
    where: { ...LIVE, ...(companyIds ? { companyId: { in: companyIds } } : {}) },
    orderBy: { startDate: 'desc' },
    select: { companyId: true, planName: true, status: true },
  });
  const map = new Map<string, { planName: string; status: string }>();
  for (const s of subs) if (s.companyId && !map.has(s.companyId)) map.set(s.companyId, { planName: s.planName, status: s.status });
  return map;
}

const isOverdue = (s: { status: string; renewalDate: Date | null }) => s.status === 'PAST_DUE' || (s.status === 'ACTIVE' && !!s.renewalDate && s.renewalDate < new Date());

/* ------------------------------------------------------------------ Overview */

router.get('/overview', async (req, res) => {
  const range = rangeSchema.parse(req.query.range);
  const { from, unit } = await rangeBounds(range);
  const month = startOfMonth(), prevMonth = startOfMonth(1), today = startOfToday(), year = startOfYear();
  const users = { ...notRemoved };

  const [
    totalUsers, usersThisMonth, usersPrevMonth, totalCompanies, activeCompanies, companiesThisMonth,
    totalVouchers, vouchersToday, vouchersMonth, received, receivedMonth, receivedYear, pending, refunded, failedPayments,
    liveSubs, uploadEvents, failedUploads, filesStored, fromUploads, activeUsers, newUsersInRange, newCompaniesInRange,
    unresolvedErrors, errors24h, overdueSubs,
  ] = await Promise.all([
    prisma.user.count({ where: users }),
    prisma.user.count({ where: { ...users, createdAt: { gte: month } } }),
    prisma.user.count({ where: { ...users, createdAt: { gte: prevMonth, lt: month } } }),
    prisma.company.count(),
    prisma.company.count({ where: { active: true } }),
    prisma.company.count({ where: { createdAt: { gte: month } } }),
    prisma.voucher.count(),
    prisma.voucher.count({ where: { createdAt: { gte: today } } }),
    prisma.voucher.count({ where: { createdAt: { gte: month } } }),
    sumPaid(),
    sumPaid({ paidAt: { gte: month } }),
    sumPaid({ paidAt: { gte: year } }),
    prisma.payment.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true }, _count: true }),
    prisma.payment.aggregate({ where: { status: 'REFUNDED' }, _sum: { amount: true }, _count: true }),
    prisma.payment.count({ where: { status: 'FAILED' } }),
    prisma.subscription.findMany({ where: LIVE, select: { companyId: true, planName: true, status: true, renewalDate: true } }),
    prisma.usageEvent.count({ where: { type: 'excel_upload', createdAt: { gte: from } } }),
    prisma.usageEvent.count({ where: { type: 'excel_upload', ok: false, createdAt: { gte: from } } }),
    prisma.upload.count(),
    prisma.upload.aggregate({ _sum: { voucherCount: true } }),
    prisma.user.count({ where: { ...users, lastActiveAt: { gte: from } } }),
    prisma.user.count({ where: { ...users, createdAt: { gte: from } } }),
    prisma.company.count({ where: { createdAt: { gte: from } } }),
    prisma.systemError.count({ where: { resolved: false } }),
    prisma.systemError.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } }),
    prisma.subscription.findMany({ where: { status: { in: ['ACTIVE', 'PAST_DUE'] } }, select: { status: true, renewalDate: true } }),
  ]);

  const mrrNow = await mrrAt(new Date());
  const mrrPrev = await mrrAt(new Date(month.getTime() - 1));

  // Free = companies with no current subscription
  const subscribed = new Set(liveSubs.map((s) => s.companyId).filter(Boolean));
  const byPlan = new Map<string, number>();
  let trials = 0;
  for (const s of liveSubs) {
    if (s.status === 'TRIAL') { trials++; continue; }
    byPlan.set(s.planName, (byPlan.get(s.planName) ?? 0) + 1);
  }

  const recentCompanies = await prisma.$queryRaw<{ id: string; name: string; last: Date | null }[]>`
    SELECT c."id", c."name", MAX(u."lastActiveAt") AS last FROM "Company" c JOIN "User" u ON u."companyId" = c."id"
    WHERE u."lastActiveAt" IS NOT NULL GROUP BY c."id", c."name" ORDER BY last DESC LIMIT 6`;

  const paid = Prisma.sql`AND "status" = 'PAID'`;
  const [revenue, registrations, companies, vouchers, subsNew, subsEnded, revenueMonthly] = await Promise.all([
    series('Payment', 'paidAt', from, unit, { where: paid, sum: 'amount' }),
    series('User', 'createdAt', from, unit, { where: Prisma.sql`AND "email" NOT LIKE ${'%' + '@removed.vouchify.invalid'}` }),
    series('Company', 'createdAt', from, unit),
    series('Voucher', 'createdAt', from, unit),
    series('Subscription', 'startDate', from, unit),
    series('Subscription', 'endedAt', from, unit, { where: Prisma.sql`AND "status" = 'CANCELLED'` }),
    series('Payment', 'paidAt', startOfMonth(11), 'month', { where: paid, sum: 'amount' }),
  ]);
  const byPlanRevenue = await prisma.payment.groupBy({ by: ['planName'], where: { status: 'PAID', paidAt: { gte: from } }, _sum: { amount: true } });

  const overdue = overdueSubs.filter(isOverdue).length;
  const alerts: { tone: 'red' | 'amber' | 'blue'; text: string; to: string }[] = [];
  if (unresolvedErrors) alerts.push({ tone: 'red', text: `${unresolvedErrors} server error${unresolvedErrors === 1 ? '' : 's'} not yet resolved`, to: '/system' });
  if (overdue) alerts.push({ tone: 'amber', text: `${overdue} subscription${overdue === 1 ? ' is' : 's are'} overdue for renewal or payment`, to: '/subscriptions' });
  if (pending._count) alerts.push({ tone: 'amber', text: `${pending._count} payment${pending._count === 1 ? '' : 's'} waiting for confirmation`, to: '/payments' });
  if (failedUploads) alerts.push({ tone: 'amber', text: `${failedUploads} Excel upload${failedUploads === 1 ? '' : 's'} failed in this period`, to: '/usage' });
  if (!env.resendApiKey) alerts.push({ tone: 'blue', text: 'Email sending is not set up, so customers get no email notifications or password resets', to: '/settings' });

  res.json({
    range, unit,
    status: { ok: errors24h === 0, errors24h },
    users: { total: totalUsers, newThisMonth: usersThisMonth, growth: pct(usersThisMonth, usersPrevMonth) },
    companies: { total: totalCompanies, active: activeCompanies, suspended: totalCompanies - activeCompanies, newThisMonth: companiesThisMonth },
    vouchers: { total: totalVouchers, today: vouchersToday, thisMonth: vouchersMonth },
    revenue: { received, thisMonth: receivedMonth, thisYear: receivedYear, pending: pending._sum.amount ?? 0, pendingCount: pending._count, refunded: refunded._sum.amount ?? 0, failed: failedPayments },
    mrr: { current: mrrNow, previous: mrrPrev, change: pct(mrrNow, mrrPrev) },
    subscriptions: { free: Math.max(0, totalCompanies - subscribed.size), trial: trials, byPlan: [...byPlan].map(([name, count]) => ({ name, count })) },
    processing: { uploads: uploadEvents, ok: uploadEvents - failedUploads, failed: failedUploads, filesStored, vouchersFromUploads: fromUploads._sum.voucherCount ?? 0 },
    activity: { activeUsers, newUsers: newUsersInRange, newCompanies: newCompaniesInRange, recentCompanies },
    alerts,
    charts: {
      revenue, registrations, companies, vouchers, subsNew, subsEnded, revenueMonthly,
      revenueByPlan: byPlanRevenue.map((r) => ({ name: r.planName ?? 'No plan', v: r._sum.amount ?? 0 })).sort((a, b) => b.v - a.v),
    },
  });
});

/* ------------------------------------------------------------------ Users */

const founderActor = (req: Express.Request) => ({ id: req.user!.id, name: `${req.user!.name} (founder)` });

router.get('/users', async (req, res) => {
  const q = z.object({
    q: z.string().trim().optional(),
    status: z.enum(['active', 'suspended']).optional().catch(undefined),
    role: z.enum(['ADMIN', 'ACCOUNTANT', 'APPROVER', 'VIEWER']).optional().catch(undefined),
    page: z.coerce.number().int().min(1).catch(1),
  }).parse(req.query);
  const where: Prisma.UserWhereInput = {
    ...notRemoved,
    ...(q.status ? { active: q.status === 'active' } : {}),
    ...(q.role ? { role: q.role } : {}),
    ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }, { company: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
  };
  const PAGE = 50;
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * PAGE, take: PAGE,
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true, lastActiveAt: true, company: { select: { id: true, name: true, active: true } }, _count: { select: { vouchersCreated: true } } },
    }),
  ]);
  const plans = await currentPlans(rows.map((r) => r.company.id));
  res.json({
    total, page: q.page, pageSize: PAGE,
    rows: rows.map((u) => ({ ...u, isFounder: isFounderEmail(u.email), vouchers: u._count.vouchersCreated, plan: plans.get(u.company.id)?.planName ?? 'Free' })),
  });
});

router.get('/users/:id', async (req, res) => {
  const id = String(req.params.id);
  const user = await prisma.user.findFirst({
    where: { id, ...notRemoved },
    select: {
      id: true, name: true, email: true, role: true, active: true, emailNotifications: true, createdAt: true, lastActiveAt: true,
      company: { select: { id: true, name: true, active: true, country: true, createdAt: true } },
      _count: { select: { vouchersCreated: true, uploads: true } },
    },
  });
  if (!user) throw notFound('User');
  const [events, usage, history, subscription] = await Promise.all([
    prisma.usageEvent.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 25, select: { id: true, type: true, ok: true, createdAt: true } }),
    prisma.usageEvent.groupBy({ by: ['type'], where: { userId: id }, _count: true }),
    prisma.platformAuditLog.findMany({ where: { OR: [{ targetId: id }, { actorId: id }] }, orderBy: { createdAt: 'desc' }, take: 25 }),
    prisma.subscription.findFirst({ where: { companyId: user.company.id, ...LIVE }, orderBy: { startDate: 'desc' } }),
  ]);
  res.json({ user: { ...user, isFounder: isFounderEmail(user.email) }, events, usage: usage.map((u) => ({ type: u.type, count: u._count })), history, subscription });
});

router.patch('/users/:id', async (req, res) => {
  const id = String(req.params.id);
  const body = z.object({ active: z.boolean().optional(), role: z.enum(['ADMIN', 'ACCOUNTANT', 'APPROVER', 'VIEWER']).optional(), reason: z.string().trim().max(300).optional() }).parse(req.body);
  const user = await prisma.user.findFirst({ where: { id, ...notRemoved }, include: { company: { select: { id: true, name: true } } } });
  if (!user) throw notFound('User');
  if (id === req.user!.id && body.active === false) throw new HttpError(400, 'You cannot suspend your own account');
  if (isFounderEmail(user.email) && body.active === false) throw new HttpError(400, 'Founder accounts cannot be suspended here; remove the email from FOUNDER_EMAILS first');
  const updated = await prisma.user.update({ where: { id }, data: { active: body.active, role: body.role }, select: { id: true, active: true, role: true } });
  const reason = body.reason ? ` Reason: ${body.reason}` : '';
  if (body.active !== undefined && body.active !== user.active) {
    await audit({ action: body.active ? 'user.reactivated' : 'user.suspended', actor: founderActor(req), company: user.company, target: user, details: `${user.email}${reason}` });
  }
  if (body.role && body.role !== user.role) {
    await audit({ action: 'user.role_changed', actor: founderActor(req), company: user.company, target: user, details: `${user.role} → ${body.role}${reason}` });
  }
  res.json(updated);
});

/* ------------------------------------------------------------------ Companies */

router.get('/companies', async (req, res) => {
  const q = z.object({ q: z.string().trim().optional(), status: z.enum(['active', 'suspended']).optional().catch(undefined) }).parse(req.query);
  const companies = await prisma.company.findMany({
    where: {
      ...(q.status ? { active: q.status === 'active' } : {}),
      ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }, { tin: { contains: q.q } }] } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, tin: true, email: true, phone: true, country: true, active: true, createdAt: true, _count: { select: { vouchers: true } } },
  });
  const ids = companies.map((c) => c.id);
  const [plans, members] = await Promise.all([
    currentPlans(ids),
    prisma.user.groupBy({ by: ['companyId'], where: { companyId: { in: ids }, ...notRemoved }, _count: true, _max: { lastActiveAt: true } }),
  ]);
  const m = new Map(members.map((x) => [x.companyId, x]));
  res.json(companies.map((c) => ({
    ...c, vouchers: c._count.vouchers, users: m.get(c.id)?._count ?? 0, lastActive: m.get(c.id)?._max.lastActiveAt ?? null,
    plan: plans.get(c.id)?.planName ?? 'Free', planStatus: plans.get(c.id)?.status ?? null,
  })));
});

router.get('/companies/:id', async (req, res) => {
  const id = String(req.params.id);
  const company = await prisma.company.findUnique({
    where: { id },
    select: { id: true, name: true, tin: true, address: true, phone: true, email: true, country: true, currency: true, active: true, createdAt: true },
  });
  if (!company) throw notFound('Company');
  const [users, byStatus, uploads, usage, vouchersMonthly, subscriptions, payments, history, projects] = await Promise.all([
    prisma.user.findMany({ where: { companyId: id, ...notRemoved }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true, email: true, role: true, active: true, createdAt: true, lastActiveAt: true } }),
    prisma.voucher.groupBy({ by: ['status'], where: { companyId: id }, _count: true }),
    prisma.upload.count({ where: { companyId: id } }),
    prisma.usageEvent.groupBy({ by: ['type', 'ok'], where: { companyId: id }, _count: true }),
    series('Voucher', 'createdAt', startOfMonth(5), 'month', { where: Prisma.sql`AND "companyId" = ${id}` }),
    prisma.subscription.findMany({ where: { companyId: id }, orderBy: { startDate: 'desc' } }),
    prisma.payment.findMany({ where: { companyId: id }, orderBy: { createdAt: 'desc' } }),
    prisma.platformAuditLog.findMany({ where: { companyId: id }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.project.count({ where: { companyId: id } }),
  ]);
  res.json({
    company, users, uploads, projects, vouchersMonthly,
    vouchersByStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
    usage: usage.map((u) => ({ type: u.type, ok: u.ok, count: u._count })),
    subscriptions, payments, history,
  });
});

router.patch('/companies/:id', async (req, res) => {
  const id = String(req.params.id);
  const body = z.object({ active: z.boolean(), reason: z.string().trim().max(300).optional() }).parse(req.body);
  const company = await prisma.company.findUnique({ where: { id }, select: { id: true, name: true, active: true } });
  if (!company) throw notFound('Company');
  if (!body.active && company.id === req.user!.companyId) throw new HttpError(400, 'You cannot suspend your own company');
  await prisma.company.update({ where: { id }, data: { active: body.active } });
  if (body.active !== company.active) {
    await audit({ action: body.active ? 'company.reactivated' : 'company.suspended', actor: founderActor(req), company, details: body.reason ? `Reason: ${body.reason}` : null });
  }
  res.json({ id, active: body.active });
});

/* ------------------------------------------------------------------ Plans */

/** Starting plans, matching the public pricing table. Created once, then edited from the founder workspace. */
const DEFAULT_PLANS = [
  { code: 'free', name: 'Free', description: 'Companies without a paid subscription.', monthlyPrice: 0, annualPrice: 0, voucherLimit: null, userLimit: null, features: ['Excel and CSV upload', 'Voucher generation', 'PDF vouchers'] },
  { code: 'starter', name: 'Starter', description: 'For small businesses turning their first spreadsheets into vouchers.', monthlyPrice: 35000, annualPrice: 336000, voucherLimit: 300, userLimit: 3, features: ['Excel and CSV upload in any layout', 'Automatic voucher generation and numbering', 'Debit and credit balance checks', 'PDF vouchers ready to print and sign', 'Email support'] },
  { code: 'professional', name: 'Professional', description: 'For finance teams that prepare, approve and pay vouchers every week.', monthlyPrice: 95000, annualPrice: 912000, voucherLimit: 2000, userLimit: 10, features: ['Everything in Starter', 'Column matching for any spreadsheet', 'Approval workflow', 'Bulk PDF and ZIP downloads', 'Priority support'] },
  { code: 'business', name: 'Business', description: 'For organizations managing high volumes across several projects.', monthlyPrice: 220000, annualPrice: 2112000, voucherLimit: 10000, userLimit: 30, features: ['Everything in Professional', 'Projects with totals', 'Bulk actions', 'Voucher register and Excel exports', 'Guided onboarding'] },
  { code: 'enterprise', name: 'Enterprise', description: 'For groups and large organizations with specific needs.', monthlyPrice: null, annualPrice: null, voucherLimit: null, userLimit: null, features: ['Everything in Business', 'Data migration', 'On-site training', 'Dedicated account manager'] },
];

async function ensurePlans() {
  if ((await prisma.plan.count()) > 0) return;
  await prisma.plan.createMany({ data: DEFAULT_PLANS.map((p, i) => ({ ...p, sortOrder: i })), skipDuplicates: true });
}

const planBody = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional().nullable(),
  monthlyPrice: z.number().int().min(0).nullable(),
  annualPrice: z.number().int().min(0).nullable(),
  voucherLimit: z.number().int().min(0).nullable(),
  userLimit: z.number().int().min(0).nullable(),
  features: z.array(z.string().trim().min(1).max(120)).max(40),
  active: z.boolean(),
});

router.get('/plans', async (_req, res) => {
  await ensurePlans();
  const plans = await prisma.plan.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { subscriptions: { where: LIVE } } } } });
  res.json(plans.map(({ _count, ...p }) => ({ ...p, subscribers: _count.subscriptions })));
});

router.post('/plans', async (req, res) => {
  const body = planBody.parse(req.body);
  const code = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan';
  const max = await prisma.plan.aggregate({ _max: { sortOrder: true } });
  const plan = await prisma.plan.create({ data: { ...body, code: `${code}-${Date.now().toString(36)}`, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await audit({ action: 'plan.created', actor: founderActor(req), target: plan, details: priceText(plan) });
  res.status(201).json(plan);
});

const priceText = (p: { monthlyPrice: number | null; annualPrice: number | null }) =>
  `Monthly ${p.monthlyPrice == null ? 'custom' : p.monthlyPrice.toLocaleString('en-US')} RWF, yearly ${p.annualPrice == null ? 'custom' : p.annualPrice.toLocaleString('en-US')} RWF`;

/** Editing a plan only affects new subscriptions: existing ones keep the name and amount they were created with. */
router.patch('/plans/:id', async (req, res) => {
  const id = String(req.params.id);
  const before = await prisma.plan.findUnique({ where: { id } });
  if (!before) throw notFound('Plan');
  const body = planBody.partial().parse(req.body);
  const plan = await prisma.plan.update({ where: { id }, data: body });
  const changes: string[] = [];
  if (body.monthlyPrice !== undefined && body.monthlyPrice !== before.monthlyPrice) changes.push(`monthly ${before.monthlyPrice ?? 'custom'} → ${body.monthlyPrice ?? 'custom'}`);
  if (body.annualPrice !== undefined && body.annualPrice !== before.annualPrice) changes.push(`yearly ${before.annualPrice ?? 'custom'} → ${body.annualPrice ?? 'custom'}`);
  if (body.active !== undefined && body.active !== before.active) changes.push(body.active ? 'activated' : 'deactivated');
  if (body.voucherLimit !== undefined && body.voucherLimit !== before.voucherLimit) changes.push(`voucher limit ${before.voucherLimit ?? 'unlimited'} → ${body.voucherLimit ?? 'unlimited'}`);
  if (body.userLimit !== undefined && body.userLimit !== before.userLimit) changes.push(`user limit ${before.userLimit ?? 'unlimited'} → ${body.userLimit ?? 'unlimited'}`);
  if (body.name && body.name !== before.name) changes.push(`renamed from ${before.name}`);
  if (body.features) changes.push('features updated');
  await audit({ action: 'plan.updated', actor: founderActor(req), target: plan, details: changes.join('; ') || 'No changes' });
  res.json(plan);
});

/* ------------------------------------------------------------------ Subscriptions */

router.get('/subscriptions', async (_req, res) => {
  const subs = await prisma.subscription.findMany({ orderBy: { startDate: 'desc' }, include: { payments: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } } } });
  const companies = await prisma.company.count();
  const live = await currentPlans();
  const rows = subs.map(({ payments, ...s }) => ({ ...s, overdue: isOverdue(s), lastPayment: payments[0]?.status ?? null }));
  res.json({
    rows,
    stats: {
      total: subs.length,
      active: subs.filter((s) => s.status === 'ACTIVE' || s.status === 'PAST_DUE').length,
      trial: subs.filter((s) => s.status === 'TRIAL').length,
      expired: subs.filter((s) => s.status === 'EXPIRED').length,
      cancelled: subs.filter((s) => s.status === 'CANCELLED').length,
      overdue: rows.filter((s) => s.overdue).length,
      free: Math.max(0, companies - live.size),
    },
  });
});

const subBody = z.object({
  companyId: z.string().min(1),
  planId: z.string().min(1),
  billingCycle: z.enum(['MONTHLY', 'YEARLY', 'CUSTOM']),
  amount: z.number().int().min(0).optional(),
  status: z.enum(['TRIAL', 'ACTIVE']),
  startDate: z.coerce.date(),
  renewalDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

/** Starts a subscription. A company's previous current subscription is ended (recorded as a plan change, not a cancellation). */
router.post('/subscriptions', async (req, res) => {
  const body = subBody.parse(req.body);
  const [company, plan] = await Promise.all([
    prisma.company.findUnique({ where: { id: body.companyId }, select: { id: true, name: true } }),
    prisma.plan.findUnique({ where: { id: body.planId } }),
  ]);
  if (!company) throw notFound('Company');
  if (!plan) throw notFound('Plan');
  const listPrice = body.billingCycle === 'YEARLY' ? plan.annualPrice : plan.monthlyPrice;
  const amount = body.amount ?? listPrice;
  if (amount == null) throw new HttpError(400, `${plan.name} has a custom price: enter the agreed amount`);
  const previous = await prisma.subscription.findMany({ where: { companyId: company.id, ...LIVE } });
  const sub = await prisma.$transaction(async (tx) => {
    for (const p of previous) {
      await tx.subscription.update({ where: { id: p.id }, data: { status: 'EXPIRED', endedAt: body.startDate, notes: [p.notes, `Replaced by ${plan.name} on ${kDay(body.startDate)}`].filter(Boolean).join('\n') } });
    }
    return tx.subscription.create({
      data: { companyId: company.id, companyName: company.name, planId: plan.id, planName: plan.name, billingCycle: body.billingCycle, amount, status: body.status, startDate: body.startDate, renewalDate: body.renewalDate ?? null, notes: body.notes ?? null },
    });
  });
  const change = previous.length ? `Plan changed from ${previous[0].planName} to ${plan.name}` : `Subscribed to ${plan.name}`;
  await audit({ action: previous.length ? 'subscription.changed' : 'subscription.created', actor: founderActor(req), company, target: { id: sub.id, name: plan.name }, details: `${change}: ${amount.toLocaleString('en-US')} RWF ${body.billingCycle.toLowerCase()}` });
  res.status(201).json(sub);
});

router.patch('/subscriptions/:id', async (req, res) => {
  const id = String(req.params.id);
  const body = z.object({
    status: z.enum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED']).optional(),
    renewalDate: z.coerce.date().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }).parse(req.body);
  const before = await prisma.subscription.findUnique({ where: { id } });
  if (!before) throw notFound('Subscription');
  const ending = body.status === 'CANCELLED' || body.status === 'EXPIRED';
  const sub = await prisma.subscription.update({
    where: { id },
    data: { ...body, endedAt: ending ? (before.endedAt ?? new Date()) : body.status ? null : undefined },
  });
  const details = [body.status && body.status !== before.status ? `${before.status} → ${body.status}` : null, body.renewalDate !== undefined ? `renewal ${body.renewalDate ? kDay(body.renewalDate) : 'cleared'}` : null].filter(Boolean).join('; ');
  await audit({ action: 'subscription.updated', actor: founderActor(req), company: before.companyId ? { id: before.companyId, name: before.companyName } : null, target: { id, name: before.planName }, details: details || 'Notes updated' });
  res.json(sub);
});

/* ------------------------------------------------------------------ Payments */

const METHOD_LABEL: Record<string, string> = { BANK_TRANSFER: 'Bank transfer', MTN_MOMO: 'MTN Mobile Money', AIRTEL_MONEY: 'Airtel Money', CARD: 'Card', CASH: 'Cash', OTHER: 'Other' };

router.get('/payments', async (req, res) => {
  const q = z.object({ status: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']).optional().catch(undefined), q: z.string().trim().optional(), format: z.string().optional() }).parse(req.query);
  const rows = await prisma.payment.findMany({
    where: {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ companyName: { contains: q.q, mode: 'insensitive' } }, { reference: { contains: q.q, mode: 'insensitive' } }] } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });
  if (q.format === 'csv') {
    const cell = (v: unknown) => {
      const s = v == null ? '' : v instanceof Date ? kDay(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ['Transaction ID', 'Reference', 'Company', 'Plan', 'Method', 'Amount', 'Currency', 'Status', 'Paid on', 'Recorded on', 'Verification', 'Notes'];
    const lines = rows.map((p) => [p.id, p.reference, p.companyName, p.planName, METHOD_LABEL[p.method], p.amount, p.currency, p.status, p.paidAt, p.createdAt, p.verification, p.notes].map(cell).join(','));
    await audit({ action: 'payments.exported', actor: founderActor(req), details: `${rows.length} payment records exported to CSV` });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="vouchify-payments-${kDay(new Date())}.csv"`);
    return res.send('﻿' + [head.join(','), ...lines].join('\r\n'));
  }
  const month = startOfMonth(), year = startOfYear();
  const [received, receivedMonth, receivedYear, pending, failed, refunded, count] = await Promise.all([
    sumPaid(), sumPaid({ paidAt: { gte: month } }), sumPaid({ paidAt: { gte: year } }),
    prisma.payment.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true }, _count: true }),
    prisma.payment.aggregate({ where: { status: 'FAILED' }, _sum: { amount: true }, _count: true }),
    prisma.payment.aggregate({ where: { status: 'REFUNDED' }, _sum: { amount: true }, _count: true }),
    prisma.payment.count(),
  ]);
  res.json({
    rows,
    stats: {
      received, receivedMonth, receivedYear, count,
      pending: pending._sum.amount ?? 0, pendingCount: pending._count,
      failed: failed._sum.amount ?? 0, failedCount: failed._count,
      refunded: refunded._sum.amount ?? 0, refundedCount: refunded._count,
    },
  });
});

const paymentBody = z.object({
  companyId: z.string().min(1),
  subscriptionId: z.string().min(1).optional().nullable(),
  reference: z.string().trim().min(2, 'Enter the bank or mobile money reference').max(120),
  method: z.enum(['BANK_TRANSFER', 'MTN_MOMO', 'AIRTEL_MONEY', 'CARD', 'CASH', 'OTHER']),
  amount: z.number().int().positive(),
  currency: z.string().trim().toUpperCase().min(3).max(5).default('RWF'),
  status: z.enum(['PENDING', 'PAID', 'FAILED']),
  paidAt: z.coerce.date().optional().nullable(),
  verification: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

/** A payment only counts as received when it is confirmed: who checked it and when it arrived. */
function assertVerified(status: string, paidAt: Date | null | undefined, verification: string | null | undefined) {
  if (status !== 'PAID') return;
  if (!paidAt) throw new HttpError(400, 'Enter the date the money was received');
  if (!verification) throw new HttpError(400, 'Say how the payment was confirmed (for example "Seen on BK statement")');
}

router.post('/payments', async (req, res) => {
  const body = paymentBody.parse(req.body);
  assertVerified(body.status, body.paidAt, body.verification);
  const company = await prisma.company.findUnique({ where: { id: body.companyId }, select: { id: true, name: true } });
  if (!company) throw notFound('Company');
  const sub = body.subscriptionId ? await prisma.subscription.findFirst({ where: { id: body.subscriptionId, companyId: company.id } }) : null;
  if (body.subscriptionId && !sub) throw notFound('Subscription');
  const payment = await prisma.payment.create({
    data: {
      reference: body.reference, companyId: company.id, companyName: company.name, subscriptionId: sub?.id ?? null, planName: sub?.planName ?? null,
      method: body.method, amount: body.amount, currency: body.currency, status: body.status,
      paidAt: body.status === 'PAID' ? body.paidAt : null, verification: body.verification ?? null, notes: body.notes ?? null,
    },
  });
  await audit({ action: 'payment.recorded', actor: founderActor(req), company, target: { id: payment.id, name: body.reference }, details: `${body.amount.toLocaleString('en-US')} ${body.currency} by ${METHOD_LABEL[body.method]}, ${body.status}` });
  res.status(201).json(payment);
});

router.patch('/payments/:id', async (req, res) => {
  const id = String(req.params.id);
  const before = await prisma.payment.findUnique({ where: { id } });
  if (!before) throw notFound('Payment');
  const body = z.object({
    status: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']).optional(),
    paidAt: z.coerce.date().nullable().optional(),
    verification: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }).parse(req.body);
  const status = body.status ?? before.status;
  if (status === 'REFUNDED' && before.status !== 'PAID' && before.status !== 'REFUNDED') throw new HttpError(400, 'Only a received payment can be refunded');
  const paidAt = body.paidAt !== undefined ? body.paidAt : before.paidAt;
  const verification = body.verification !== undefined ? body.verification : before.verification;
  assertVerified(status, paidAt, verification);
  const payment = await prisma.payment.update({
    where: { id },
    data: {
      status, verification, notes: body.notes !== undefined ? body.notes : undefined,
      paidAt: status === 'PAID' || status === 'REFUNDED' ? paidAt : null,
      refundedAt: status === 'REFUNDED' ? (before.refundedAt ?? new Date()) : null,
    },
  });
  if (status !== before.status) {
    await audit({ action: 'payment.updated', actor: founderActor(req), company: before.companyId ? { id: before.companyId, name: before.companyName } : null, target: { id, name: before.reference }, details: `${before.status} → ${status}` });
  }
  res.json(payment);
});

/* ------------------------------------------------------------------ Usage analytics */

const FEATURE_LABEL: Record<string, string> = {
  excel_upload: 'Excel uploads', excel_reparse: 'Re-reading a file', vouchers_saved: 'Saving vouchers from a file', pdf_download: 'PDF downloads',
  zip_export: 'ZIP exports', excel_export: 'Excel exports', voucher_created: 'Manual vouchers', status_change: 'Approvals and status changes',
  project_created: 'Projects created', sign_in: 'Sign-ins', sign_up: 'Sign-ups',
};

router.get('/usage', async (req, res) => {
  const range = rangeSchema.parse(req.query.range);
  const { from, unit } = await rangeBounds(range);
  const [byType, projects, vouchers, activeUsers, perCompany, firstEvent, uploadsOk, uploadsFailed, errorsByFeature] = await Promise.all([
    prisma.usageEvent.groupBy({ by: ['type', 'ok'], where: { createdAt: { gte: from } }, _count: true }),
    prisma.project.count({ where: { createdAt: { gte: from } } }),
    prisma.voucher.count({ where: { createdAt: { gte: from } } }),
    prisma.user.count({ where: { ...notRemoved, lastActiveAt: { gte: from } } }),
    prisma.usageEvent.groupBy({ by: ['companyId'], where: { createdAt: { gte: from }, companyId: { not: null } }, _count: true, orderBy: { _count: { companyId: 'desc' } }, take: 10 }),
    prisma.usageEvent.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
    series('UsageEvent', 'createdAt', from, unit, { where: Prisma.sql`AND "type" = 'excel_upload' AND "ok" = true` }),
    series('UsageEvent', 'createdAt', from, unit, { where: Prisma.sql`AND "type" = 'excel_upload' AND "ok" = false` }),
    prisma.systemError.groupBy({ by: ['feature'], where: { createdAt: { gte: from } }, _count: true }),
  ]);
  const vouchersSeries = await series('Voucher', 'createdAt', from, unit);

  const totals = new Map<string, { ok: number; failed: number }>();
  for (const t of byType) {
    const e = totals.get(t.type) ?? { ok: 0, failed: 0 };
    if (t.ok) e.ok += t._count; else e.failed += t._count;
    totals.set(t.type, e);
  }
  const features = Object.keys(FEATURE_LABEL)
    .filter((k) => k !== 'sign_in' && k !== 'sign_up')
    .map((k) => ({ type: k, label: FEATURE_LABEL[k], ok: totals.get(k)?.ok ?? 0, failed: totals.get(k)?.failed ?? 0 }))
    .sort((a, b) => b.ok + b.failed - (a.ok + a.failed));

  const names = new Map((await prisma.company.findMany({ where: { id: { in: perCompany.map((c) => c.companyId!) } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
  // Companies whose people have not used Vouchify for 30 days (or never signed in again after joining)
  const quiet = await prisma.$queryRaw<{ id: string; name: string; last: Date | null; createdAt: Date }[]>`
    SELECT c."id", c."name", c."createdAt", MAX(u."lastActiveAt") AS last FROM "Company" c LEFT JOIN "User" u ON u."companyId" = c."id"
    WHERE c."active" = true GROUP BY c."id", c."name", c."createdAt"
    HAVING MAX(u."lastActiveAt") IS NULL OR MAX(u."lastActiveAt") < ${new Date(Date.now() - 30 * 86400000)}
    ORDER BY last ASC NULLS FIRST LIMIT 10`;
  const failedByCompany = await prisma.usageEvent.groupBy({ by: ['companyId'], where: { ok: false, createdAt: { gte: from }, companyId: { not: null } }, _count: true, orderBy: { _count: { companyId: 'desc' } }, take: 5 });
  const failNames = new Map((await prisma.company.findMany({ where: { id: { in: failedByCompany.map((c) => c.companyId!) } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));

  res.json({
    range, unit, trackingSince: firstEvent?.createdAt ?? null,
    totals: {
      uploads: (totals.get('excel_upload')?.ok ?? 0) + (totals.get('excel_upload')?.failed ?? 0),
      uploadsOk: totals.get('excel_upload')?.ok ?? 0, uploadsFailed: totals.get('excel_upload')?.failed ?? 0,
      vouchers, pdf: totals.get('pdf_download')?.ok ?? 0, zip: totals.get('zip_export')?.ok ?? 0, projects, activeUsers,
      signIns: totals.get('sign_in')?.ok ?? 0,
    },
    features,
    topCompanies: perCompany.map((c) => ({ id: c.companyId!, name: names.get(c.companyId!) ?? 'Deleted company', events: c._count })),
    quietCompanies: quiet,
    errors: {
      failedByCompany: failedByCompany.map((c) => ({ id: c.companyId!, name: failNames.get(c.companyId!) ?? 'Deleted company', count: c._count })),
      serverErrorsByFeature: errorsByFeature.map((e) => ({ feature: e.feature ?? 'other', count: e._count })).sort((a, b) => b.count - a.count),
    },
    charts: { uploadsOk, uploadsFailed, vouchers: vouchersSeries },
  });
});

/* ------------------------------------------------------------------ System monitoring */

router.get('/system', async (_req, res) => {
  let db: { ok: boolean; latencyMs: number | null; sizeBytes: number | null; error?: string };
  try {
    const t = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Math.round(performance.now() - t);
    const size = await prisma.$queryRaw<{ s: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS s`;
    db = { ok: true, latencyMs, sizeBytes: Number(size[0]?.s ?? 0) };
  } catch (e) {
    db = { ok: false, latencyMs: null, sizeBytes: null, error: (e as Error).message.slice(0, 200) };
  }
  const [files, errors, failedJobs, open24] = await Promise.all([
    prisma.upload.aggregate({ _count: true, _sum: { fileSize: true } }),
    prisma.systemError.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.usageEvent.findMany({ where: { ok: false }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, type: true, createdAt: true, company: { select: { id: true, name: true } } } }),
    prisma.systemError.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } }),
  ]);
  const mem = process.memoryUsage();
  res.json({
    checkedAt: new Date(),
    api: { ok: true, startedAt, uptimeSeconds: Math.round(process.uptime()), ...apiStats() },
    backend: { node: process.version, memoryMb: Math.round(mem.rss / 1048576), platform: `${os.type()} ${os.arch()}`, environment: env.production ? 'production' : 'development' },
    database: db,
    storage: { ok: db.ok, files: files._count, bytes: files._sum.fileSize ?? 0, where: 'Uploaded files are stored in the database' },
    processing: { ok: open24 === 0, failedRecent: failedJobs.length },
    email: { configured: Boolean(env.resendApiKey) },
    errors, failedJobs,
  });
});

router.patch('/system/errors/:id', async (req, res) => {
  const id = String(req.params.id);
  const { resolved } = z.object({ resolved: z.boolean() }).parse(req.body);
  const err = await prisma.systemError.update({ where: { id }, data: { resolved, resolvedAt: resolved ? new Date() : null } });
  await audit({ action: resolved ? 'error.resolved' : 'error.reopened', actor: founderActor(req), target: { id, name: err.type }, details: err.message.slice(0, 200) });
  res.json(err);
});

/* ------------------------------------------------------------------ Audit log (read only) */

router.get('/audit', async (req, res) => {
  const q = z.object({ q: z.string().trim().optional(), action: z.string().trim().optional(), page: z.coerce.number().int().min(1).catch(1) }).parse(req.query);
  const where: Prisma.PlatformAuditLogWhereInput = {
    ...(q.action ? { action: { startsWith: q.action } } : {}),
    ...(q.q ? { OR: ['actorName', 'companyName', 'targetName', 'details', 'action'].map((f) => ({ [f]: { contains: q.q, mode: 'insensitive' } })) } : {}),
  };
  const PAGE = 50;
  const [total, rows] = await Promise.all([
    prisma.platformAuditLog.count({ where }),
    prisma.platformAuditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * PAGE, take: PAGE }),
  ]);
  res.json({ total, page: q.page, pageSize: PAGE, rows });
});

/* ------------------------------------------------------------------ Settings (read only status) */

router.get('/settings', async (_req, res) => {
  const accounts = await prisma.user.findMany({ where: { email: { in: env.founderEmails } }, select: { email: true, name: true, active: true, lastActiveAt: true } });
  res.json({
    founders: env.founderEmails.map((email) => ({ email, account: accounts.find((a) => a.email === email) ?? null })),
    platform: { appUrl: env.appUrl, environment: env.production ? 'production' : 'development', timezone: TZ, currency: 'RWF' },
    integrations: {
      email: { configured: Boolean(env.resendApiKey), from: env.resendApiKey ? env.mailFrom : null },
      googleSignIn: { configured: Boolean(env.googleClientId) },
      payments: { provider: null, note: 'No payment provider is connected. Payments are recorded by hand after you check them.' },
    },
  });
});

export default router;
