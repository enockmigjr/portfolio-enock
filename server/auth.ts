import type { NextFunction, Request, Response } from 'express';
import { config } from './config';
import { hashPassword, sha256, verifyPassword, randomToken } from './crypto';
import { get, getAdminByEmail, getAdminById, run } from './db';
import { adminCookieOptions, getCookie, requestIpHash } from './request';
import type { AdminUser } from '../shared/types';

const DUMMY_HASH = hashPassword('timing-equalizer-not-a-real-password-2027');

export interface AdminSessionInfo extends AdminUser {
  sessionHash: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminSessionInfo;
    }
  }
}

/* ----------------------------- Tentatives de connexion ----------------------------- */

interface LoginFailure {
  count: number;
  windowStart: number;
  blockedUntil: number;
}

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const loginFailures = new Map<string, LoginFailure>();

export function loginRetryAfterSeconds(key: string): number {
  const entry = loginFailures.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.blockedUntil > now) return Math.ceil((entry.blockedUntil - now) / 1000);
  if (now - entry.windowStart > LOGIN_WINDOW_MS) {
    loginFailures.delete(key);
  }
  return 0;
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || now - entry.windowStart > LOGIN_WINDOW_MS) {
    loginFailures.set(key, { count: 1, windowStart: now, blockedUntil: 0 });
    return;
  }
  entry.count += 1;
  if (entry.count >= LOGIN_MAX_FAILURES) {
    entry.blockedUntil = now + LOGIN_WINDOW_MS;
  }
}

export function clearLoginFailures(key: string): void {
  loginFailures.delete(key);
}

export async function verifyAdminCredentials(email: string, password: string): Promise<AdminUser | null> {
  const admin = await getAdminByEmail(email);
  const valid = verifyPassword(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !valid) return null;
  return { id: Number(admin.id), name: admin.name, email: admin.email };
}

/* ----------------------------- Sessions ----------------------------- */

export async function createAdminSession(adminId: number, req: Request): Promise<string> {
  const token = randomToken(32);
  const hash = sha256(token);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + config.sessionTtlMs).toISOString();
  const ua = String(req.headers['user-agent'] || '').slice(0, 300);
  await run('DELETE FROM admin_sessions WHERE expires_at < ?', [createdAt]);
  await run('INSERT INTO admin_sessions (token_hash, admin_id, created_at, expires_at, user_agent, ip_hash) VALUES (?, ?, ?, ?, ?, ?)', [
    hash,
    adminId,
    createdAt,
    expiresAt,
    ua,
    requestIpHash(req),
  ]);
  return token;
}

export function setAdminCookie(req: Request, res: Response, token: string): void {
  res.cookie(config.adminCookie, token, adminCookieOptions(req, config.sessionTtlMs));
}

export function clearAdminCookie(req: Request, res: Response): void {
  res.clearCookie(config.adminCookie, { ...adminCookieOptions(req, 0), maxAge: undefined });
}

export async function getSessionFromRequest(req: Request): Promise<AdminSessionInfo | null> {
  const token = getCookie(req, config.adminCookie);
  if (!token || token.length > 200) return null;
  const hash = sha256(token);
  const row = await get<{ token_hash: string; expires_at: string; id: number; name: string; email: string }>(
    `SELECT s.token_hash, s.expires_at, u.id, u.name, u.email
     FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = ?`,
    [hash]
  );
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await run('DELETE FROM admin_sessions WHERE token_hash = ?', [hash]);
    return null;
  }
  return { id: Number(row.id), name: row.name, email: row.email, sessionHash: row.token_hash };
}

export async function destroySessionByToken(req: Request): Promise<void> {
  const token = getCookie(req, config.adminCookie);
  if (token) await run('DELETE FROM admin_sessions WHERE token_hash = ?', [sha256(token)]);
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const admin = await getSessionFromRequest(req);
  if (!admin) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  req.admin = admin;
  next();
}

export function requireAdminCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const marker = req.headers['x-requested-with'];
  if (marker !== 'emj-admin') {
    res.status(403).json({ error: 'Requête refusée : en-tête de sécurité manquant.' });
    return;
  }
  const origin = req.headers.origin;
  if (origin) {
    const host = req.headers.host;
    try {
      const originHost = new URL(origin).host;
      if (host && originHost !== host) {
        res.status(403).json({ error: 'Origine non autorisée.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origine invalide.' });
      return;
    }
  }
  next();
}

/* ----------------------------- Limiteur générique ----------------------------- */

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: { prefix: string; windowMs: number; max: number; message: string; key?: (req: Request) => string }) {
  const buckets = new Map<string, RateBucket>();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, 5 * 60 * 1000);
  timer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${options.prefix}:${options.key ? options.key(req) : requestIpHash(req)}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > options.max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      res.status(429).json({ error: options.message });
      return;
    }
    next();
  };
}

export { getAdminById };