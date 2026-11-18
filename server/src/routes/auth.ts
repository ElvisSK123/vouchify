import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { isRemembered, requireAuth, signToken } from '../middleware/auth.js';
import { env } from '../lib/env.js';
import { companyPublic, newJoinCode, publicUser } from '../services/companyService.js';
import { checkPassword, notRemoved, removeUser } from '../services/accountRemoval.js';
import { sendMail } from '../services/mail.js';
import { audit, isFounderEmail, track } from '../lib/platform.js';

const router = Router();

const opt = z.string().trim().max(200).optional().nullable().transform((v) => v || null);
const account = {
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
};
/** Interface languages a company can choose (English, French, Chinese). */
export const LANGUAGES = ['en', 'fr', 'zh'] as const;
/** Company fields as edited in Settings (existing companies may have older TIN formats). */
export const companyFields = z.object({
  name: z.string().trim().min(2, 'Enter the company name').max(150),
  tin: z.string().trim().max(30).optional().nullable().transform((v) => (v ? v.replace(/\s+/g, '') : null)),
  address: opt,
  phone: opt,
  email: z.union([z.string().trim().toLowerCase().email(), z.literal('')]).optional().nullable().transform((v) => v || null),
  country: z.string().trim().min(2).max(60).default('Rwanda'),
  currency: z.string().trim().toUpperCase().min(3).max(5).default('RWF'),
  language: z.enum(LANGUAGES).default('en'),
});

/** Currencies offered when a company is set up. */
export const ONBOARDING_CURRENCIES = ['RWF', 'USD', 'EUR', 'CNY', 'KES'] as const;
/**
 * Company details from the onboarding wizard: stricter than Settings.
 * The RRA TIN is required and must be 9 digits; the address is required.
 */
const onboardingCompany = companyFields.extend({
  tin: z.string().trim().transform((v) => v.replace(/\s+/g, '')).pipe(z.string().regex(/^\d{9}$/, 'The RRA TIN must be 9 digits')),
  address: z.string().trim().min(3, 'Enter the company address').max(200),
  currency: z.enum(ONBOARDING_CURRENCIES),
});

const registerSchema = z.object({ ...account, company: onboardingCompany, remember: z.boolean().optional().default(true) });

async function session(userId: string, remember = false) {
  const found = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { ...publicUser, company: { select: companyPublic } } });
  // isFounder lets the separate admin site accept this session; the server checks again on every founder request
  const user = { ...found, isFounder: isFounderEmail(found.email) };
  return { token: signToken(user, remember), user };
}

/** "Keep me signed in" checkbox; new accounts made with the onboarding wizard are remembered. */
const rememberField = z.boolean().optional().default(false);

router.get('/status', async (_req, res) => {
  res.json({ companies: await prisma.company.count() });
});

/**
 * Sign-up registers a new company and makes this person its administrator.
 * Other people do not sign up into an existing company: its administrators add them in Team members.
 */
type NewAccount = { name: string; email: string; passwordHash: string; company: z.infer<typeof onboardingCompany> };

async function createAccount(a: NewAccount) {
  // The email and TIN are unique in the database too, so a double submit or a refresh cannot create a second company
  if (await prisma.user.findUnique({ where: { email: a.email } })) {
    throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  }
  if (await prisma.company.findUnique({ where: { tin: a.company.tin } })) {
    throw new HttpError(409, 'A company with this TIN is already registered on Vouchify. Ask its administrator to add you in Team members.');
  }
  const created = await prisma.company.create({
    data: { ...a.company, joinCode: newJoinCode(), users: { create: { name: a.name, email: a.email, passwordHash: a.passwordHash, role: 'ADMIN' } } },
    include: { users: { select: { id: true } } },
  });
  track('sign_up', { id: created.users[0].id, companyId: created.id });
  await audit({ action: 'company.registered', actor: { id: created.users[0].id, name: a.name }, company: created, details: `${a.email} created the company` });
  return created.users[0].id;
}

router.post('/register', async (req, res) => {
  const body = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  res.status(201).json(await session(await createAccount({ ...body, passwordHash }), body.remember));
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
  /** Company details from the onboarding wizard, sent once a new Google user finishes it */
  company: onboardingCompany.optional(),
  remember: rememberField,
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
 * Unknown email: { needsSignup } and nothing is created, so the app opens the company onboarding wizard
 * and calls again with the company when it is finished.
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
    return res.json(await session(existing.id, body.remember));
  }
  if (!body.company) return res.json({ needsSignup: true, name, email });

  // Google accounts get an unusable random password; "Forgot password" can set a real one later
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  const id = await createAccount({ name, email, passwordHash, company: body.company });
  res.status(201).json(await session(id, body.remember));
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
  const { email, password, remember } = z.object({ email: z.string().trim().toLowerCase(), password: z.string(), remember: rememberField }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email }, include: { company: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Wrong email or password');
  assertCanSignIn(user);
  track('sign_in', { id: user.id, companyId: user.companyId });
  res.json(await session(user.id, remember));
});

/**
 * The signed-in person. For "Keep me signed in" sessions it also returns a fresh 30-day token,
 * so someone who keeps opening the app is never logged out.
 */
router.get('/me', requireAuth, async (req, res) => {
  const s = await session(req.user!.id, isRemembered(req));
  res.json(isRemembered(req) ? { user: s.user, token: s.token } : { user: s.user });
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
