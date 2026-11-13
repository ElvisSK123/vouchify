import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';

// Every company still gets a unique internal code (the database requires one); it is no longer shown or used to join.
// No 0/O/1/I/L so codes are easy to read out and type
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newJoinCode() {
  return Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

/** Company fields every member may see. */
export const companyPublic = {
  id: true, name: true, tin: true, address: true, phone: true, email: true, country: true, currency: true, language: true, createdAt: true,
} satisfies Prisma.CompanySelect;

export const publicUser = { id: true, name: true, email: true, role: true, active: true, createdAt: true, companyId: true, emailNotifications: true } satisfies Prisma.UserSelect;

/** Safe file-name prefix from a company name, e.g. "STECOL CORPORATION" -> "STECOL_CORPORATION". */
export const fileSlug = (name: string) => name.normalize('NFKD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'Company';
