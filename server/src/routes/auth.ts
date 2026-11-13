import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { env } from '../lib/env.js';
import { companyPublic, newJoinCode, normalizeJoinCode, publicUser } from '../services/companyService.js';
import { checkPassword, notRemoved, removeUser } from '../services/accountRemoval.js';
import { sendMail } from '../services/mail.js';
import { notifyMemberJoined } from '../services/notifications.js';
import { audit, isFounderEmail, track } from '../lib/platform.js';

const router = Router();

const opt = z.string().trim().max(200).optional().nullable().transform((v) => v || null);
const account = {
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
};
export const companyFields = z.object({
  name: z.string().trim().min(2, 'Enter the company name').max(150),
  tin: z.string().trim().max(30).optional().nullable().transform((v) => (v ? v.replace(/\s+/g, '') : null)),
  address: opt,
  phone: opt,
  email: z.union([z.string().trim().toLowerCase().email(), z.literal('')]).optional().nullable().transform((v) => v || null),
  country: z.string().trim().min(2).max(60).default('Rwanda'),
  currency: z.string().trim().toUpperCase().min(3).max(5).default('RWF'),
});

const registerSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('company'), ...account, company: companyFields }),
  z.object({ mode: z.literal('join'), ...account, joinCode: z.string().trim().min(4) }),
]);

async function companyByCode(code: string) {
  const c = await prisma.company.findUnique({ where: { joinCode: normalizeJoinCode(code) } });
  if (!c || !c.active) throw new HttpError(404, 'No company uses this join code. Check it with your administrator.');
  return c;
}

async function session(userId: string) {
  const found = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { ...publicUser, company: { select: companyPublic } } });
  // isFounder only decides whether the app shows the founder workspace link; the server checks again on every founder request
  const user = { ...found, isFounder: isFounderEmail(found.email) };
  return { token: signToken(user), user };
}

router.get('/status', async (_req, res) => {
  res.json({ companies: await prisma.company.count() });
});

/** Lets the sign-up form show which company a join code belongs to before the account is created. */
router.get('/join/:code', async (req, res) => {
  const c = await companyByCode(String(req.params.code));
  const admins = await prisma.user.count({ where: { companyId: c.id, role: 'ADMIN' } });
  res.json({ companyName: c.name, adminSlotsLeft: Math.max(0, env.adminSignupLimit - admins) });
});

/**
 * Sign-up. "company" registers a new company and makes this person its administrator.
 * "join" adds the person to an existing company: while it has fewer than ADMIN_SIGNUP_LIMIT
 * administrators the newcomer becomes one, after that they start as a Viewer.
 */
type NewAccount = { name: string; email: string; passwordHash: string } & ({ mode: 'company'; company: z.infer<typeof companyFields> } | { mode: 'join'; joinCode: string });

/** Creates the person, either with a new company (they become its administrator) or inside an existing one. */
async function createAccount(a: NewAccount) {
  if (await prisma.user.findUnique({ where: { email: a.email } })) {
    throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  }
  const person = { name: a.name, email: a.email, passwordHash: a.passwordHash };
  if (a.mode === 'company') {
    if (a.company.tin && (await prisma.company.findUnique({ where: { tin: a.company.tin } }))) {
      throw new HttpError(409, 'A company with this TIN is already registered. Ask its administrator for the join code.');
    }
    const created = await prisma.company.create({
      data: { ...a.company, joinCode: newJoinCode(), users: { create: { ...person, role: 'ADMIN' } } },
      include: { users: { select: { id: true } } },
    });
    track('sign_up', { id: created.users[0].id, companyId: created.id });
    await audit({ action: 'company.registered', actor: { id: created.users[0].id, name: a.name }, company: created, details: `${a.email} created the company` });
    return created.users[0].id;
  }
  const company = await companyByCode(a.joinCode);
  const created = await prisma.$transaction(
    async (tx) => {
      const admins = await tx.user.count({ where: { companyId: company.id, role: 'ADMIN' } });
      return tx.user.create({ data: { ...person, companyId: company.id, role: admins < env.adminSignupLimit ? 'ADMIN' : 'VIEWER' } });
    },
    { isolationLevel: 'Serializable' },
  );
  await notifyMemberJoined(company.id, created).catch((e) => console.error('notify failed', e));
  track('sign_up', { id: created.id, companyId: company.id });
  await audit({ action: 'user.registered', actor: created, company, target: created, details: `${created.email} joined as ${created.role}` });
  return created.id;
}

router.post('/register', async (req, res) => {
  const body = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  res.status(201).json(await session(await createAccount({ ...body, passwordHash })));
});

/** Refuses sign-in for disabled people or companies. */
function assertCanSignIn(user: { active: boolean; company: { active: boolean } | null }) {
  if (!user.active) throw new HttpError(403, 'This account has been disabled');
  if (!user.company) throw new HttpError(403, 'This account is not linked to a company');
  if (!user.company.active) throw new HttpError(403, 'This company has been disabled');
}

/* ---------- Sign in with Google (free) ---------- */
const google = new OAuth2Client();
const googleSchema = z.object({
  /** ID token from Google's standard button */
  credential: z.string().min(20).optional(),
  /** Access token from the Google popup behind Vouchify's own "Continue with Google" button */
  accessToken: z.string().min(20).optional(),
  mode: z.enum(['company', 'join']).optional(),
  company: companyFields.optional(),
  joinCode: z.string().trim().min(4).optional(),
}).refine((b) => b.credential || b.accessToken, { message: 'Missing Google sign-in token' });

/** Asks Google who signed in, and checks the sign-in was made for THIS app (not another site's token). */
async function googleIdentity(b: { credential?: string; accessToken?: string }): Promise<{ email: string; name: string; verified: boolean }> {
  if (b.credential) {
    const payload = (await google.verifyIdToken({ idToken: b.credential, audience: env.googleClientId })).getPayload();
    return { email: payload?.email ?? '', name: payload?.name ?? '', verified: Boolean(payload?.email_verified) };
  }
  const info = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(b.accessToken!)}`).then((r) => (r.ok ? r.json() : null)) as
    { aud?: string; azp?: string; email?: string; email_verified?: string | boolean; expires_in?: string } | null;
  if (!info || (info.aud !== env.googleClientId && info.azp !== env.googleClientId) || Number(info.expires_in ?? 0) <= 0) throw new Error('token not for this app');
  const profile = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${b.accessToken}` } }).then((r) => (r.ok ? r.json() : {})) as { name?: string };
  return { email: info.email ?? '', name: profile.name ?? '', verified: info.email_verified === true || info.email_verified === 'true' };
}

/**
 * Sign in with Google. Known email: signed in.
 * Unknown email: { needsSignup } so the page asks to create a company or join one, then calls again with that choice.
 */
router.post('/google', async (req, res) => {
  if (!env.googleClientId) throw new HttpError(501, 'Google sign-in is not set up on this server yet');
  const body = googleSchema.parse(req.body);
  let who;
  try {
    who = await googleIdentity(body);
  } catch {
    throw new HttpError(401, 'Google sign-in failed. Please try again.');
  }
  if (!who.email || !who.verified) throw new HttpError(401, 'Your Google email address is not verified');
  const email = who.email.toLowerCase();
  const name = (who.name || email.split('@')[0]).trim();

  const existing = await prisma.user.findUnique({ where: { email }, include: { company: true } });
  if (existing) {
    assertCanSignIn(existing);
    track('sign_in', { id: existing.id, companyId: existing.companyId });
    return res.json(await session(existing.id));
  }
  if (!body.mode) return res.json({ needsSignup: true, name, email });

  // Google accounts get an unusable random password; "Forgot password" can set a real one later
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  const id = body.mode === 'company'
    ? await createAccount({ mode: 'company', name, email, passwordHash, company: companyFields.parse(body.company ?? {}) })
    : await createAccount({ mode: 'join', name, email, passwordHash, joinCode: z.string().trim().min(4).parse(body.joinCode) });
  res.status(201).json(await session(id));
});

/* ---------- Forgot password (email through Resend) ---------- */
// The link is tied to the current password: once the password changes, old links stop working
const fingerprint = (passwordHash: string) => crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);

router.post('/forgot-password', async (req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email() }).parse(req.body);
  if (!env.resendApiKey) throw new HttpError(501, 'Password reset by email is not set up. Ask an administrator of your company to reset your password.');
  const user = await prisma.user.findFirst({ where: { email, active: true, ...notRemoved } });
  if (user) {
    const token = jwt.sign({ sub: user.id, purpose: 'reset', fp: fingerprint(user.passwordHash) }, env.jwtSecret, { expiresIn: '30m' });
    const link = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your Vouchify password',
      text: `Hello ${user.name},\n\nSomeone asked to reset the password for your Vouchify account. If it was you, open this link within 30 minutes:\n\n${link}\n\nIf you did not ask for this, ignore this email; your password stays the same.\n\nVouchify`,
      html: `<p>Hello ${escapeHtml(user.name)},</p><p>Someone asked to reset the password for your Vouchify account. If it was you, click the button within 30 minutes:</p><p><a href="${link}" style="display:inline-block;background:#3267D6;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Choose a new password</a></p><p style="color:#5F6B7E;font-size:13px">If you did not ask for this, ignore this email; your password stays the same.</p>`,
    });
  }
  // Same answer whether or not the email exists, so nobody can test which emails have accounts
  res.json({ ok: true });
});

router.post('/reset-password', async (req, res) => {
  const { token, password } = z.object({ token: z.string().min(20), password: account.password }).parse(req.body);
  let claims: { sub: string; purpose: string; fp: string };
  try {
    claims = jwt.verify(token, env.jwtSecret) as typeof claims;
  } catch {
    throw new HttpError(400, 'This reset link has expired. Ask for a new one.');
  }
  const user = claims.purpose === 'reset' ? await prisma.user.findUnique({ where: { id: claims.sub } }) : null;
  if (!user || !user.active || fingerprint(user.passwordHash) !== claims.fp) {
    throw new HttpError(400, 'This reset link has already been used or is no longer valid. Ask for a new one.');
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  res.json({ ok: true });
});

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

router.post('/login', async (req, res) => {
  const { email, password } = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email }, include: { company: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Wrong email or password');
  assertCanSignIn(user);
  track('sign_in', { id: user.id, companyId: user.companyId });
  res.json(await session(user.id));
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: (await session(req.user!.id)).user });
});

router.patch('/me', requireAuth, async (req, res) => {
  // Own profile: name and whether to receive notification emails
  const data = z.object({ name: z.string().trim().min(2).max(120).optional(), emailNotifications: z.boolean().optional() }).parse(req.body);
  await prisma.user.update({ where: { id: req.user!.id }, data });
  res.json({ user: (await session(req.user!.id)).user });
});

/** Closes the signed-in user's own account. The last member must delete the company instead. */
router.delete('/me', requireAuth, async (req, res) => {
  const { password } = z.object({ password: z.string().min(1) }).parse(req.body ?? {});
  await checkPassword(req.user!.id, password);
  const others = await prisma.user.count({ where: { companyId: req.user!.companyId, id: { not: req.user!.id }, active: true, ...notRemoved } });
  if (!others) throw new HttpError(400, 'You are the only member of this company. Delete the company instead (Settings → Company → Delete company).');
  const removed = await removeUser(req.user!.companyId, req.user!.id);
  await audit({ action: 'user.closed_account', actor: req.user!, company: { id: req.user!.companyId, name: req.user!.companyName }, target: req.user!, details: `Account ${removed}` });
  res.json({ removed });
});

/* ---------- Founder account for the admin site ---------- */
// Creates the founder's account from the admin site (or sets a new password on an existing one).
// Needs an email listed in FOUNDER_EMAILS AND the secret FOUNDER_SETUP_CODE from the server settings,
// so nobody else can claim a founder email. The account gets its own "Vouchify" company.
router.post('/founder-register', async (req, res) => {
  const body = z.object({ name: account.name, email: account.email, password: account.password, setupCode: z.string().trim().min(1, 'Enter the setup code') }).parse(req.body);
  if (!env.founderSetupCode) throw new HttpError(501, 'Founder sign-up is not switched on. Set FOUNDER_SETUP_CODE on the server.');
  const given = Buffer.from(body.setupCode), expected = Buffer.from(env.founderSetupCode);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw new HttpError(403, 'The setup code is not correct');
  if (!isFounderEmail(body.email)) throw new HttpError(403, 'This email is not on the founder list (FOUNDER_EMAILS)');
  const passwordHash = await bcrypt.hash(body.password, 12);
  const existing = await prisma.user.findUnique({ where: { email: body.email }, include: { company: true } });
  if (existing) {
    assertCanSignIn(existing);
    await prisma.user.update({ where: { id: existing.id }, data: { passwordHash } });
    await audit({ action: 'founder.password_set', actor: existing, company: existing.company, target: existing, details: `${existing.email} set a new password from the admin site` });
    return res.json(await session(existing.id));
  }
  const company = await prisma.company.create({
    data: { name: 'Vouchify', joinCode: newJoinCode(), users: { create: { name: body.name, email: body.email, passwordHash, role: 'ADMIN' } } },
    include: { users: { select: { id: true, name: true } } },
  });
  const user = company.users[0];
  await audit({ action: 'founder.registered', actor: user, company, target: user, details: `${body.email} created a founder account` });
  res.status(201).json(await session(user.id));
});

router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = z.object({ currentPassword: z.string(), newPassword: z.string().min(8) }).parse(req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is wrong');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12) } });
  res.json({ ok: true });
});

export default router;
