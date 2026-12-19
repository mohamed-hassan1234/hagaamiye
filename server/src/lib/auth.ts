import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { Session, User, type Role, type UserDoc } from '../models/system.js';
import { forbidden, unauthorized } from './errors.js';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, keylen: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** scrypt$N$r$p$salt$hash (base64) */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, N, r, p, saltB64, hashB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export const SESSION_COOKIE = 'zk_session';
export const CSRF_COOKIE = 'zk_csrf';
export const CSRF_HEADER = 'x-csrf-token';

const sha256 = (s: string) => crypto.createHmac('sha256', config.sessionSecret || 'dev-only-secret').update(s).digest('hex');

export async function createSession(res: Response, userId: string, userAgent = '') {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionTtlHours * 3600 * 1000);
  await Session.create({ tokenHash: sha256(token), userId, csrfToken, userAgent: userAgent.slice(0, 300), expiresAt });
  const base = { secure: config.cookieSecure, sameSite: 'lax' as const, path: '/', expires: expiresAt };
  res.cookie(SESSION_COOKIE, token, { ...base, httpOnly: true });
  res.cookie(CSRF_COOKIE, csrfToken, { ...base, httpOnly: false });
  return { csrfToken, expiresAt };
}

export async function destroySession(req: Request, res: Response) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) await Session.deleteOne({ tokenHash: sha256(token) });
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.clearCookie(CSRF_COOKIE, { path: '/' });
}

export type AuthedUser = Pick<UserDoc, 'email' | 'name' | 'role'> & { id: string };
declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthedUser;
    csrfToken?: string;
  }
}

/** Attaches req.user when a valid session cookie is present. Never throws. */
export async function loadSession(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return next();
    const session = await Session.findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } }).lean();
    if (!session) return next();
    const user = await User.findById(session.userId).lean();
    if (!user || !user.active) return next();
    req.user = { id: String(user._id), email: user.email, name: user.name, role: user.role as Role };
    req.csrfToken = session.csrfToken;
  } catch {
    /* treat as anonymous */
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  next();
}

/** Double-submit CSRF check for state-changing requests made with the session cookie. */
export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.get(CSRF_HEADER);
  if (!req.csrfToken || !sent || sent.length !== req.csrfToken.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.csrfToken))) {
    return next(forbidden('Invalid or missing CSRF token'));
  }
  next();
}

export type Permission = 'read' | 'content:write' | 'content:publish' | 'media:write' | 'settings:write' | 'feedback:manage' | 'users:manage' | 'logs:read';

const PERMS: Record<Role, Permission[]> = {
  super_admin: ['read', 'content:write', 'content:publish', 'media:write', 'settings:write', 'feedback:manage', 'users:manage', 'logs:read'],
  admin: ['read', 'content:write', 'content:publish', 'media:write', 'settings:write', 'feedback:manage', 'logs:read'],
  editor: ['read', 'content:write', 'content:publish', 'feedback:manage'],
  media_manager: ['read', 'media:write'],
  viewer: ['read'],
};

export const permissionsFor = (role: Role) => PERMS[role] ?? [];
export const can = (user: AuthedUser | undefined, p: Permission) => !!user && permissionsFor(user.role as Role).includes(p);

export function requirePerm(p: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!can(req.user, p)) return next(forbidden(`Your role cannot perform this action (${p}).`));
    next();
  };
}
