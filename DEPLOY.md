# Putting Vouchify online

## Current setup (live)

| | |
|---|---|
| Website | https://vouchify-8tbo.onrender.com (Render, free plan, service `vouchify`) |
| Code | https://github.com/ElvisSK123/vouchify (private); every push to `main` redeploys |
| Database | Neon project `vouchify`, Frankfurt, direct connection |
| Google sign-in | Google Cloud project `vouchify-514612`, client "Vouchify web". **Testing mode**: only test users can use Google sign-in (Google Auth Platform → Audience → Add users, up to 100). To open it to everyone, add a home page, privacy policy and terms links under Branding, then **Publish app**. |
| Start command | `node server/scripts/start.cjs` (tidies `DATABASE_URL`, updates tables, starts the app) |

This guide hosts Vouchify for free:

| Part | Service | Free plan |
|---|---|---|
| Code | GitHub (private repository) | Free |
| App (website + API) | Render | Free web service. **Sleeps after 15 minutes without visitors**; the next visit takes about 30–60 seconds to wake it. |
| Database | Neon (PostgreSQL) | Free: 0.5 GB storage, plenty for thousands of vouchers |
| Sign in with Google | Google Cloud | Free |
| Password-reset emails | Resend | Free: 3,000 emails a month |
| Backups | GitHub Actions | Free: one backup every night, kept 30 days |

> When a company starts using it every day, upgrade Render to **Starter (about $7/month)** so it never sleeps. Check current prices on each website before you pay or quote a client.

You create every account yourself and sign in yourself. Never paste a password into a chat or a file.

---

## 1. Put the code on GitHub

1. Sign in at https://github.com as **ElvisSK123**.
2. Go to https://github.com/new
   - Repository name: `vouchify`
   - Choose **Private** (your code and settings stay private)
   - Do **not** tick "Add a README" (the project already has one)
   - Click **Create repository**
3. Open the Vouchify folder in **VS Code**, open **Terminal → New Terminal**, and run:
   ```bash
   git remote add origin https://github.com/ElvisSK123/vouchify.git
   ```
   ```bash
   git push -u origin main
   ```
   A browser window asks you to sign in to GitHub. Sign in and click **Authorize**. The code uploads.

Commits are made as **ElvisSK123 &lt;kagabashimwa@gmail.com&gt;**. For GitHub to show them on your profile, that email must be listed at https://github.com/settings/emails.

**Later changes:** in the VS Code terminal run `git add -A`, then `git commit -m "what changed"`, then `git push`. Render updates the website automatically after each push.

## 2. Create the database on Neon

1. Go to https://neon.tech and **Sign up with GitHub**.
2. Create a project:
   - Name: `vouchify`
   - Region: **AWS Europe Central (Frankfurt)**, the closest to Rwanda and the same region as Render
3. On the project dashboard click **Connect**, turn **Connection pooling off**, and copy the connection string. It looks like `postgresql://neondb_owner:…@ep-….eu-central-1.aws.neon.tech/neondb?sslmode=require`.
   Keep it private: it is the key to all the data.

## 3. (Optional) Copy your current data to Neon

Do this **before** step 4 if you want the companies, users and vouchers on this PC to be in the online system. Skip it to start empty.

In the VS Code terminal (PowerShell), from the Vouchify folder:
```powershell
cd server
$env:TARGET_DATABASE_URL = "PASTE-THE-NEON-CONNECTION-STRING-HERE"
node scripts/move-to-cloud.cjs
```
It reads this PC's database (without changing it), checks the Neon database is empty, and copies everything. It ends with `Done: N companies, N vouchers now in the cloud.`

## 4. Put the app on Render

1. Go to https://render.com and **Sign up with GitHub**. Allow Render to see the `vouchify` repository.
2. Click **New → Blueprint**, choose the `vouchify` repository, and click **Apply**. Render reads `render.yaml` from the project.
3. Render asks for the secret settings:
   - **DATABASE_URL**: paste the Neon connection string
   - **GOOGLE_CLIENT_ID**, **RESEND_API_KEY**, **MAIL_FROM**: leave empty for now (steps 5 and 6)
4. Wait for the deploy to finish (about 5 minutes). Your address appears at the top, for example `https://vouchify-abcd.onrender.com`. Open it: the Vouchify home page should load.
   - `JWT_SECRET` is created by Render automatically.
   - If you skipped step 3, register your company on the new site.

## 5. Turn on "Sign in with Google" (free)

1. Go to https://console.cloud.google.com and create a project named `Vouchify`.
2. **APIs & Services → OAuth consent screen**: choose **External**, app name `Vouchify`, your support email, then save. Under **Audience**, click **Publish app** so everyone can use it (only your name, email and photo are requested, so Google does not need to review it).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - **Authorized JavaScript origins**: add your Render address (e.g. `https://vouchify-abcd.onrender.com`) and `http://localhost:4000`
   - Click **Create** and copy the **Client ID** (it ends with `.apps.googleusercontent.com`; it is not secret)
4. In Render: your service → **Environment** → set `GOOGLE_CLIENT_ID` to that Client ID → **Save, rebuild and deploy**.

The sign-in page now shows **Continue with Google**. People who already have an account sign in at once; new people choose "New company" or "Join a company" first.

## 6. Turn on "Forgot password" emails (free)

1. Go to https://resend.com and sign up.
2. **API Keys → Create API key** (permission: Sending access). Copy it; it starts with `re_` and is secret.
3. In Render → **Environment**: set `RESEND_API_KEY` to it → **Save, rebuild and deploy**.

Until you add your own domain in Resend, emails can only go to the email address of your Resend account. To send to everyone, buy a domain (step 8), add it in Resend → **Domains**, and set `MAIL_FROM` to e.g. `Vouchify <no-reply@yourdomain.com>`.

Without this step, "Forgot password?" tells people to ask their administrator, who can set a new password in **Team members**.

## 7. Turn on nightly backups (free)

1. On GitHub, open the `vouchify` repository → **Settings → Secrets and variables → Actions → New repository secret**.
2. Name: `DATABASE_URL`, value: the Neon connection string → **Add secret**.
3. Open **Actions → Nightly database backup → Run workflow** to test it. After about a minute the run shows a green tick and a backup file you can download.

A backup then runs every night at 03:00 Kigali time and is kept for 30 days. Neon also keeps a short history you can restore from in its dashboard.

## 8. (Later) Your own address

When you buy a domain (for example `vouchify.rw` from a RICTA-accredited registrar, or `vouchify.com`, about $10–20 a year):
1. Render → your service → **Settings → Custom Domains → Add**, e.g. `app.vouchify.rw`, and add the DNS record Render shows at your domain registrar. HTTPS is set up automatically.
2. Add the new address to the Google **Authorized JavaScript origins** (step 5) and set `APP_URL` in Render to it.

---

## Checklist before a company uses it daily

- [ ] Upgrade Render to Starter so it never sleeps
- [ ] Nightly backup run shows a green tick
- [ ] Your own domain, and `MAIL_FROM` on that domain
- [ ] Terms of use and privacy policy for clients; registration with Rwanda's data protection authority (NCSA) as a data controller
- [ ] Ask each client whether their data must stay in Rwanda; if so, plan local hosting instead
