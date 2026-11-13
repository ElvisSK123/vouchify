import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { recordError } from './platform.js';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; '),
      details: err.issues,
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return res.status(409).json({ error: `Already exists (${String(err.meta?.target ?? 'unique field')})` });
    if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
  }
  console.error(err);
  recordError(err, req);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
