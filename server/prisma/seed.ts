/**
 * Optional starter data for one company: the projects and account codes from the STECOL template.
 * Usage: npm run db:seed -- "STECOL CORPORATION"
 * It creates no users and no passwords. Companies and their administrators are created by signing up in the app.
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const name = process.argv[2];
  if (!name) throw new Error('Give the company name, e.g. npm run db:seed -- "STECOL CORPORATION"');
  const company = await prisma.company.findFirst({ where: { name } });
  if (!company) throw new Error(`No company called ${name}. Register it in the app first.`);
  const companyId = company.id;

  const projects = [
    { name: 'MUVUMBA PROJECT', code: 'MUV', cashAccountCode: '570111', cashAccountName: 'Muvumba project cash 01-143#' },
    { name: 'RWEMPASHA PROJECT', code: 'RWE', cashAccountCode: '', cashAccountName: 'Rwempasha project cash Rwf' },
  ];
  for (const p of projects) {
    await prisma.project.upsert({ where: { companyId_name: { companyId, name: p.name } }, update: {}, create: { ...p, companyId } });
  }

  const accounts = [
    { code: '650000', name: 'Staff cost: Staff Medical', type: 'EXPENSE' as const },
    { code: '570111', name: 'Muvumba project cash 01-143#', type: 'ASSET' as const },
    { code: '6123', name: 'Security', type: 'EXPENSE' as const },
  ];
  for (const a of accounts) {
    await prisma.account.upsert({ where: { companyId_code: { companyId, code: a.code } }, update: {}, create: { ...a, companyId } });
  }

  console.log(`Seed complete: starter projects and account codes added to ${name}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
