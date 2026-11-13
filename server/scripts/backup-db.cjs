// Dumps the database in DATABASE_URL to backups/vouchify-<timestamp>.sql (password never printed).
require('dotenv').config({ quiet: true });
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const url = new URL(process.env.DATABASE_URL);
url.search = '';
const dir = path.resolve(__dirname, '../../backups');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `vouchify-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`);
const candidates = ['18', '17', '16', '15', '14'].map((v) => `C:/Program Files/PostgreSQL/${v}/bin/pg_dump.exe`);
const bin = candidates.find((p) => fs.existsSync(p)) ?? 'pg_dump';
execFileSync(bin, ['--no-owner', '--file', file, url.toString()], { stdio: ['ignore', 'inherit', 'inherit'] });
console.log('Backup written to', file, `(${fs.statSync(file).size} bytes)`);
