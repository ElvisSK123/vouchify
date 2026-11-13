/**
 * Platform-wide records for the founder workspace: who the founders are, the audit log,
 * feature-usage events, server errors and API response times.
 * Recording never breaks the request it belongs to: failures are only logged.
 */
import type { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma.js';
import { env } from './env.js';
import { HttpError } from './http.js';

/** Founders are the accounts whose email is listed in FOUNDER_EMAILS on the server. Nobody can grant this from the app. */
export const isFounderEmail = (email: string | undefined | null) => !!email && env.founderEmails.includes(email.toLowerCase());

/** Backend guard for every /api/founder route (runs after requireAuth). */
export function requireFounder(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, 'Please sign in'));
  if (!isFounderEmail(req.user.email)) return next(new HttpError(403, 'This area is only for the Vouchify founder'));
  next();
}

type AuditEntry = {
  action: string;
  actor?: { id: string; name: string } | null;
  company?: { id: string; name: string } | null;
  target?: { id: string; name: string } | null;
  details?: string | null;
};

/** Appends to the platform audit log. There is no route that edits or deletes these rows. */
export function audit(e: AuditEntry) {
  return prisma.platformAuditLog
    .create({
      data: {
        action: e.action,
        actorId: e.actor?.id, actorName: e.actor?.name,
        companyId: e.company?.id, companyName: e.company?.name,
        targetId: e.target?.id, targetName: e.target?.name,
        details: e.details ?? null,
      },
    })
    .catch((err) => console.error('audit log failed', err));
}

/** Requests that count as using a feature. Matched on method and path once the response is sent. */
const FEATURES: [method: string, path: RegExp, type: string][] = [
  ['POST', /^\/api\/batch\/(parse|uploads)$/, 'excel_upload'],
  ['POST', /^\/api\/batch\/uploads\/[^/]+\/reparse$/, 'excel_reparse'],
  ['POST', /^\/api\/batch\/(uploads\/[^/]+\/)?save$/, 'vouchers_saved'],
  ['POST', /^\/api\/batch\/pdf$/, 'pdf_download'],
  ['GET', /^\/api\/vouchers\/[^/]+\/pdf$/, 'pdf_download'],
  ['POST', /^\/api\/vouchers\/export\/pdf$/, 'pdf_download'],
  ['POST', /^\/api\/batch\/zip$/, 'zip_export'],
  ['POST', /^\/api\/vouchers\/groups\/[^/]+\/zip$/, 'zip_export'],
  ['GET', /^\/api\/vouchers\/(export\/register\.xlsx|[^/]+\/xlsx)$/, 'excel_export'],
  ['POST', /^\/api\/vouchers\/export\/xlsx$/, 'excel_export'],
  ['POST', /^\/api\/vouchers$/, 'voucher_created'],
  ['POST', /^\/api\/vouchers\/[^/]+\/duplicate$/, 'voucher_created'],
  ['POST', /^\/api\/vouchers\/(status|[^/]+\/status|groups\/[^/]+\/status)$/, 'status_change'],
  ['POST', /^\/api\/projects$/, 'project_created'],
];

/** Records one feature use directly (for sign-in and sign-up, where the person is only known inside the route). */
export function track(type: string, who: { id: string; companyId: string }) {
  prisma.usageEvent.create({ data: { type, companyId: who.companyId, userId: who.id } }).catch((err) => console.error('usage event failed', err));
}

/** Response times of the most recent API requests since the server started (kept in memory only). */
const timings: number[] = [];
export const startedAt = new Date();
let requestCount = 0;
let serverErrorCount = 0;
export const apiStats = () => {
  const sorted = [...timings].sort((a, b) => a - b);
  const pick = (q: number) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]) : null);
  return { sample: sorted.length, p50: pick(0.5), p95: pick(0.95), requests: requestCount, serverErrors: serverErrorCount };
};

/** Records feature usage and response time for each API request. */
export function trackUsage(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const path = req.originalUrl.split('?')[0];
    if (!path.startsWith('/api/')) return;
    requestCount++;
    if (res.statusCode >= 500) serverErrorCount++;
    timings.push(Number(process.hrtime.bigint() - start) / 1e6);
    if (timings.length > 1000) timings.shift();
    const hit = FEATURES.find(([m, re]) => m === req.method && re.test(path));
    if (!hit) return;
    // Wrong passwords and invalid input are not feature use; failed uploads are, so they show as failed imports
    if (res.statusCode >= 400 && hit[2] !== 'excel_upload' && hit[2] !== 'excel_reparse') return;
    if (res.statusCode === 401 || res.statusCode === 429) return;
    prisma.usageEvent
      .create({ data: { type: hit[2], ok: res.statusCode < 400, companyId: req.user?.companyId ?? null, userId: req.user?.id ?? null } })
      .catch((err) => console.error('usage event failed', err));
  });
  next();
}

const featureOf = (path: string) => {
  const m = path.match(/^\/api\/([^/]+)/);
  return m ? m[1] : 'other';
};

/** Saves an unexpected server error (status 500) for the System Monitoring page. */
export function recordError(err: unknown, req: Request) {
  const e = err instanceof Error ? err : new Error(String(err));
  const path = req.originalUrl.split('?')[0];
  prisma.systemError
    .create({ data: { type: e.name || 'Error', message: e.message.slice(0, 500), path, feature: featureOf(path), severity: 'high' } })
    .catch((x) => console.error('error log failed', x));
}
