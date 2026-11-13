# Vouchify

Journal voucher and payment application for companies: create balanced vouchers, turn an Excel file of transactions into separate PDF vouchers, run an approval workflow, and export PDFs and Excel registers. Each company has its own private workspace.

| Layer | Tech |
|---|---|
| Frontend | React 19 + TypeScript, Vite, Tailwind CSS v4, shadcn/ui, TanStack Query |
| Backend | Node.js + Express 5 (TypeScript) |
| Database | PostgreSQL + Prisma ORM |
| Sign-in | Email + password (bcrypt, JWT), Sign in with Google, password reset by email |
| Files | SheetJS (reading Excel uploads), ExcelJS (exports), PDFKit (voucher PDFs) |

## Run it on your PC

1. Install everything:
   ```bash
   npm run install:all
   ```
2. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to your PostgreSQL and put a long random string in `JWT_SECRET` (the server refuses to start with the placeholder).
3. Create the tables:
   ```bash
   npm run db:push
   ```
4. Start the app:
   ```bash
   npm run dev
   ```
   Web app: http://localhost:5173 · API: http://localhost:4000

## Accounts and roles

- Anyone can **register a company**; they become its administrator.
- Colleagues **join with the company's join code** (Settings → Company). The first members become administrators, later ones start as Viewers.
- Roles: **Administrator** (everything), **Accountant** (create, import, submit, pay), **Approver** (approve or reject), **Viewer** (read only).

## Put it online

See **[DEPLOY.md](DEPLOY.md)**: free hosting on Render with a Neon database, Google sign-in, password-reset emails and nightly backups.

## Useful scripts

| Command | What it does |
|---|---|
| `npm run build` then `npm start` | Production build, served by Express on port 4000 |
| `node server/scripts/backup-db.cjs` | Saves the local database to `backups/` (never committed) |
| `node server/scripts/move-to-cloud.cjs` | Copies the local database into an empty cloud database |
