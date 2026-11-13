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

export function signToken(user: { id: string; role: Role }) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] });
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
