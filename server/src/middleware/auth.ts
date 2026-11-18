import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Every request is limited to the data of this company. */
  companyId: string;
  companyName: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** How long a "Keep me signed in" session lasts. It restarts every time the app is opened (see GET /auth/me). */
export const REMEMBER_FOR = '30d';

/**
 * remember = true ("Keep me signed in"): 30 days, renewed while the person keeps using the app.
 * Otherwise the usual JWT_EXPIRES_IN (8 hours), and the app keeps it only until the browser is closed.
 */
export function signToken(user: { id: string; role: Role }, remember = false) {
  return jwt.sign({ sub: user.id, role: user.role, ...(remember ? { rem: 1 } : {}) }, env.jwtSecret, {
    expiresIn: (remember ? REMEMBER_FOR : env.jwtExpiresIn) as jwt.SignOptions['expiresIn'],
  });
}

/** True when the request's own token was a "Keep me signed in" one. */
export function isRemembered(req: Request) {
  const header = req.headers.authorization ?? '';
  const claims = jwt.decode(header.startsWith('Bearer ') ? header.slice(7) : '') as { rem?: number } | null;
  return claims?.rem === 1;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return next(new HttpError(401, 'Please sign in'));
  let sub: string;
  try {
    sub = (jwt.verify(token, env.jwtSecret) as { sub: string }).sub;
  } catch {
    return next(new HttpError(401, 'Session expired, please sign in again'));
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: sub }, include: { company: { select: { name: true, active: true } } } });
    if (!user || !user.active) return next(new HttpError(401, 'Account is disabled or missing'));
    if (!user.companyId || !user.company) return next(new HttpError(403, 'This account is not linked to a company'));
    if (!user.company.active) return next(new HttpError(403, 'This company has been disabled'));
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role, companyId: user.companyId, companyName: user.company.name };
    // "Last active" for the founder dashboard, written at most every 5 minutes per person
    if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > 5 * 60 * 1000) {
      prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }).catch(() => {});
    }
    next();
  } catch (err) {
    next(err);
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'Please sign in'));
    if (req.user.role !== 'ADMIN' && !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to do this'));
    }
    next();
  };

/** Shorthand for the signed-in user's company id. */
export const cid = (req: Request) => req.user!.companyId;
