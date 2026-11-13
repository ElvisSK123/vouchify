import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';

/**
 * Removed users whose name is on vouchers or history keep that name (accounting records must not change),
 * but lose their email, password and access. Their email gets this marker so it can be reused and hidden.
 */
export const REMOVED_EMAIL_DOMAIN = '@removed.vouchify.invalid';
export const notRemoved = { NOT: { email: { endsWith: REMOVED_EMAIL_DOMAIN } } };

export async function checkPassword(userId: string, password: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(password, u.passwordHash))) throw new HttpError(400, 'Password is wrong');
}

/**
 * Removes one user from a company. Refuses when it would leave the company without an active administrator.
 * Returns how it was removed: 'deleted' (no records), or 'anonymised' (records kept, sign-in removed).
 */
export async function removeUser(companyId: string, userId: string): Promise<'deleted' | 'anonymised'> {
  const user = await prisma.user.findFirst({ where: { id: userId, companyId, ...notRemoved } });
  if (!user) throw new HttpError(404, 'User not found');

  if (user.role === 'ADMIN' && user.active) {
    const otherAdmins = await prisma.user.count({ where: { companyId, role: 'ADMIN', active: true, id: { not: userId }, ...notRemoved } });
    if (!otherAdmins) throw new HttpError(400, 'The company needs at least one administrator. Make another member an administrator first.');
  }

  const [vouchers, uploads, history] = await Promise.all([
    prisma.voucher.count({ where: { createdById: userId } }),
    prisma.upload.count({ where: { createdById: userId } }),
    prisma.auditLog.count({ where: { userId } }),
  ]);
  if (!vouchers && !uploads && !history) {
    await prisma.user.delete({ where: { id: userId } });
    return 'deleted';
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      email: `removed-${userId}${REMOVED_EMAIL_DOMAIN}`,
      passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
      active: false,
      role: 'VIEWER',
    },
  });
  return 'anonymised';
}

/** Permanently deletes a company and everything in it, in an order the foreign keys allow. */
export async function deleteCompany(companyId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { OR: [{ voucher: { companyId } }, { user: { companyId } }] } });
    await tx.voucher.deleteMany({ where: { companyId } }); // lines cascade
    await tx.upload.deleteMany({ where: { companyId } });
    await tx.project.deleteMany({ where: { companyId } });
    await tx.account.deleteMany({ where: { companyId } });
    await tx.counter.deleteMany({ where: { key: { startsWith: `voucher:${companyId}` } } });
    await tx.user.deleteMany({ where: { companyId } });
    await tx.company.delete({ where: { id: companyId } });
  }, { timeout: 60_000 });
}
