// Production start: tidies DATABASE_URL, updates the database tables, then starts the server.
// People often paste Neon's "psql '…'" snippet or stray quotes/spaces; this fixes those,
// and explains other mistakes in the log without ever printing the password.
const { execSync } = require('node:child_process');
const path = require('node:path');

let url = (process.env.DATABASE_URL || '').trim();
url = url.replace(/^psql\s+/i, '').trim();                 // "psql 'postgresql://…'"
url = url.replace(/^['"`]+|['"`]+$/g, '').trim();          // surrounding quotes
url = url.replace(/^DATABASE_URL\s*=\s*/i, '').replace(/^['"`]+|['"`]+$/g, '').trim(); // "DATABASE_URL=…"

if (!/^postgres(ql)?:\/\/[^\s]+$/.test(url)) {
  const why = !url ? 'it is empty'
    : /[•*]{4,}/.test(url) ? 'it contains hidden dots/stars (the password was copied while masked). Use Neon\'s "Copy snippet" button'
    : /\s/.test(url) ? 'it contains spaces or line breaks'
    : `it starts with "${url.slice(0, 6).replace(/[^a-z:/]/gi, '?')}" instead of "postgresql://"`;
  console.error(`\nDATABASE_URL is not a valid connection string: ${why}.`);
  console.error('Fix it in Render → vouchify → Environment, then deploy again. See DEPLOY.md step 4.\n');
  process.exit(1);
}
try {
  const u = new URL(url);
  console.log(`Database: ${u.hostname}${u.pathname} (${/-pooler\./.test(u.hostname) ? 'pooled' : 'direct'} connection)`);
} catch { /* still let Prisma report it */ }
process.env.DATABASE_URL = url;

const server = path.resolve(__dirname, '..');
console.log('Updating database tables…');
execSync('npx prisma db push --skip-generate', { cwd: server, stdio: 'inherit', env: process.env });
console.log('Starting Vouchify…');
require(path.join(server, 'dist', 'index.js'));
