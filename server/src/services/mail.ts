import { env } from '../lib/env.js';
import { HttpError } from '../lib/http.js';

/**
 * Sends an email through Resend (https://resend.com, free for 3,000 emails a month).
 * Needs RESEND_API_KEY; MAIL_FROM must use a domain verified in Resend
 * (until then Resend only delivers "onboarding@resend.dev" mail to your own Resend account email).
 */
export async function sendMail(m: { to: string; subject: string; text: string; html: string }) {
  if (!env.resendApiKey) throw new HttpError(501, 'Email is not set up on this server');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.mailFrom, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
  });
  if (!r.ok) {
    console.error('Resend error', r.status, (await r.text()).slice(0, 300));
    throw new HttpError(502, 'The email could not be sent. Please try again later.');
  }
}
