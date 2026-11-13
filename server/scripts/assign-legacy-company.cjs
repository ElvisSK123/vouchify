// One-off migration to multi-company: users created before companies existed are put in one company.
// Usage: node scripts/assign-legacy-company.cjs "STECOL CORPORATION"
require('dotenv').config({ quiet: true });
const crypto = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');
const id = () => 'c' + crypto.randomBytes(12).toString('hex');

(async () => {
  const name = process.argv[2] || 'STECOL CORPORATION';
  const p = new PrismaClient();
  try {
    const orphans = await p.$queryRawUnsafe('SELECT count(*)::int AS n FROM "User" WHERE "companyId" IS NULL');
    if (!orphans[0].n) return console.log('Nothing to do: every user already belongs to a company.');
    let company = (await p.$queryRawUnsafe('SELECT id FROM "Company" WHERE name = $1 LIMIT 1', name))[0];
    if (!company) {
      company = { id: id() };
      await p.$executeRawUnsafe(
        'INSERT INTO "Company" (id, name, country, currency, "joinCode", active, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, true, now(), now())',
        company.id, name, 'Rwanda', 'RWF', code(),
      );
      console.log('Created company', name);
    }
    const moved = await p.$executeRawUnsafe('UPDATE "User" SET "companyId" = $1 WHERE "companyId" IS NULL', company.id);
    await p.$executeRawUnsafe('UPDATE "Counter" SET key = $1 WHERE key = $2', `voucher:${company.id}`, 'voucher');
    console.log(`Linked ${moved} existing user(s) to ${name}.`);
  } finally {
    await p.$disconnect();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
