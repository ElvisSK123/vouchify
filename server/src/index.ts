import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './lib/env.js';
import { errorHandler, HttpError } from './lib/http.js';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import voucherRoutes from './routes/vouchers.js';
import dashboardRoutes from './routes/dashboard.js';
import batchRoutes from './routes/batch.js';
import companyRoutes from './routes/company.js';
import { accounts, projects } from './routes/masters.js';
import notificationRoutes from './routes/notifications.js';
import founderRoutes from './routes/founder.js';
import { trackUsage } from './lib/platform.js';


const app = express();
// Behind Render/Caddy/Cloudflare the real visitor address is in X-Forwarded-For
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Google sign-in popup
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", 'https://accounts.google.com/gsi/client'],
      'frame-src': ["'self'", 'https://accounts.google.com/gsi/'],
      'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
    },
  },
}));
// The customer app is served from this server; the founder admin site lives at its own address (ADMIN_URL).
// Render may add a suffix to the admin site's name, so any vouchify-admin*.onrender.com address is accepted too.
app.use(cors({ origin: [env.clientOrigin, env.adminUrl, /^https:\/\/vouchify-admin[a-z0-9-]*\.onrender\.com$/], exposedHeaders: ['Content-Disposition'] }));
app.use('/api/batch', requireAuth, express.json({ limit: '100mb' }));
app.use(express.json({ limit: '5mb' }));
app.use(morgan(env.production ? 'combined' : 'dev'));
// Feature usage and response times for the founder workspace (no request contents are stored)
app.use(trackUsage);

// Slow down password guessing: 10 sign-in attempts per 15 minutes per address
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Please wait 15 minutes and try again.' } });
app.use(['/api/auth/login', '/api/auth/google', '/api/auth/founder-register', '/api/auth/forgot-password', '/api/auth/reset-password'], authLimiter);
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many sign-ups from this network. Try again later.' } }));
// General ceiling against abuse
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
/** Public settings the sign-in page needs (no secrets). */
app.get('/api/config', (_req, res) => res.json({ googleClientId: env.googleClientId || null, passwordResetByEmail: Boolean(env.resendApiKey), founderSignup: Boolean(env.founderSetupCode) }));

app.use('/api/auth', authRoutes);
app.use('/api', requireAuth);
app.use('/api/company', companyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/vouchers', voucherRoutes);
app.use('/api/batch', batchRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/projects', projects);
app.use('/api/accounts', accounts);
app.use('/api/notifications', notificationRoutes);
app.use('/api/founder', founderRoutes);
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'API route not found')));

// In production, serve the built React app from client/dist
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

app.listen(env.port, () => console.log(`Vouchify API running on http://localhost:${env.port}`));
