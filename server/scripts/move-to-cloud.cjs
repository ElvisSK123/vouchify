// Copies everything from this PC's database (DATABASE_URL in server/.env) into an EMPTY cloud database.
// Run it BEFORE the first Render deploy, from the server folder, in your own terminal:
//
//   PowerShell:  $env:TARGET_DATABASE_URL = "<Neon connection string>"; node scripts/move-to-cloud.cjs
//
// Nothing is printed that contains a password. The local database is only read, never changed.
require('dotenv').config({ quiet: true });
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const target = process.env.TARGET_DATABASE_URL;
if (!target || !/^postgres(ql)?:\/\//.test(target)) {
  console.error('Set TARGET_DATABASE_URL to the cloud (Neon) connection string first. See DEPLOY.md, step 4.');
  process.exit(1);
}
const source = new URL(process.env.DATABASE_URL);
source.search = ''; // pg_dump does not understand Prisma's ?schema=public
if (new URL(target).host === source.host) {
  console.error('TARGET_DATABASE_URL points at this PC\'s database. Use the Neon connection string.');
  process.exit(1);
}

const versions = ['18', '17', '16', '15', '14'];
const find = (exe) => versions.map((v) => `C:/Program Files/PostgreSQL/${v}/bin/${exe}.exe`).find((p) => fs.existsSync(p)) ?? exe;
const dumpFile = path.join(os.tmpdir(), `vouchify-move-${Date.now()}.sql`);

try {
  console.log('1/3  Reading this PC\'s database…');
  execFileSync(find('pg_dump'), ['--no-owner', '--no-privileges', '--file', dumpFile, source.toString()], { stdio: ['ignore', 'inherit', 'inherit'] });
  console.log(`     ${(fs.statSync(dumpFile).size / 1024).toFixed(0)} KB read.`);

  console.log('2/3  Checking the cloud database is empty…');
  const tables = execFileSync(find('psql'), [target, '-tAc', "select count(*) from information_schema.tables where table_schema = 'public'"], { encoding: 'utf8' }).trim();
  if (Number(tables) > 0) {
    console.error(`     The cloud database already has ${tables} table(s). Use a new, empty Neon database (or delete its tables) and run this again.`);
    process.exit(1);
  }

  console.log('3/3  Copying into the cloud database…');
  execFileSync(find('psql'), [target, '--quiet', '--set', 'ON_ERROR_STOP=1', '--file', dumpFile], { stdio: ['ignore', 'ignore', 'inherit'] });
  const count = execFileSync(find('psql'), [target, '-tAc', 'select (select count(*) from "Company") || \' companies, \' || (select count(*) from "Voucher") || \' vouchers\''], { encoding: 'utf8' }).trim();
  console.log(`Done: ${count} now in the cloud. You can deploy on Render now.`);
} finally {
  fs.rmSync(dumpFile, { force: true });
}
