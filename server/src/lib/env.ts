import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  port: Number(process.env.API_PORT ?? process.env.PORT ?? 4000),
  jwtSecret: jwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  adminSignupLimit: Number(process.env.ADMIN_SIGNUP_LIMIT ?? 2),
  cjkFont: process.env.PDF_CJK_FONT,
  production: process.env.NODE_ENV === 'production',
  /** Public address of the app, e.g. https://vouchify.onrender.com (used in password-reset emails) */
  appUrl: (process.env.APP_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, ''),
  /** Google sign-in: OAuth client ID from Google Cloud Console. Empty = Google button hidden. */
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  /** Password-reset emails through Resend (free tier). Empty = "Forgot password" asks you to contact an administrator. */
  resendApiKey: process.env.RESEND_API_KEY ?? '',
  mailFrom: process.env.MAIL_FROM ?? 'Vouchify <onboarding@resend.dev>',
  /** Address of the separate founder admin site (Vouchify Admin). Allowed to call the API from the browser. */
  adminUrl: (process.env.ADMIN_URL ?? 'http://localhost:5175').replace(/\/$/, ''),
  /** Emails of the Vouchify founders (comma separated). Only these accounts can use the admin site. */
  founderEmails: (process.env.FOUNDER_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  /** Secret code needed to create a founder account on the admin site. Empty = founder sign-up switched off. */
  founderSetupCode: process.env.FOUNDER_SETUP_CODE ?? '',
};

function jwtSecret(): string {
  const v = required('JWT_SECRET');
  if (v.length < 32 || v.startsWith('replace-with') || v.startsWith('change-me')) {
    throw new Error('JWT_SECRET in server/.env must be a long random string (see .env.example).');
  }
  return v;
}
