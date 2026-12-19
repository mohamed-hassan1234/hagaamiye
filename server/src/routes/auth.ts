import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createSession, destroySession, hashPassword, permissionsFor, requireAuth, requireCsrf, verifyPassword } from '../lib/auth.js';
import { parse, unauthorized, badRequest } from '../lib/errors.js';
import { loginSchema, passwordSchema } from '../lib/schemas.js';
import { User, type Role } from '../models/system.js';
import { logActivity } from '../lib/activity.js';
import { z } from 'zod';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true, // only failed attempts count
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// constant-time-ish dummy hash to avoid user enumeration through timing
let dummyHash = '';
void hashPassword('dummy-password-for-timing').then((h) => (dummyHash = h));

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    if (dummyHash) await verifyPassword(password, dummyHash);
    throw unauthorized('Incorrect email or password');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) throw unauthorized('Account temporarily locked. Try again later.');
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok || !user.active) {
    user.failedLogins = (user.failedLogins ?? 0) + 1;
    if (user.failedLogins >= 8) {
      user.lockedUntil = new Date(Date.now() + 15 * 60_000);
      user.failedLogins = 0;
    }
    await user.save();
    throw unauthorized('Incorrect email or password');
  }
  user.failedLogins = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();
  const { csrfToken, expiresAt } = await createSession(res, String(user._id), req.get('user-agent') ?? '');
  req.user = { id: String(user._id), email: user.email, name: user.name, role: user.role as Role };
  await logActivity(req, 'auth.login', 'user', String(user._id));
  res.json({ user: { id: String(user._id), email: user.email, name: user.name, role: user.role, permissions: permissionsFor(user.role as Role) }, csrfToken, expiresAt });
});

authRouter.post('/logout', requireAuth, requireCsrf, async (req, res) => {
  await logActivity(req, 'auth.logout', 'user', req.user!.id);
  await destroySession(req, res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ user: { ...req.user, permissions: permissionsFor(req.user!.role as Role) }, csrfToken: req.csrfToken });
});

authRouter.post('/change-password', requireAuth, requireCsrf, async (req, res) => {
  const body = parse(z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }), req.body);
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user || !(await verifyPassword(body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
  user.passwordHash = await hashPassword(body.newPassword);
  await user.save();
  await logActivity(req, 'auth.change_password', 'user', req.user!.id);
  res.json({ ok: true });
});
