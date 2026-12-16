import type { Request } from 'express';
import { config } from './config';
import { hmac } from './crypto';
import { getAnalyticsSalt } from './db';

export function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  return typeof proto === 'string' && proto.split(',')[0].trim() === 'https';
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
  const cf = req.headers['cf-connecting-ip'];
  const raw = (typeof cf === 'string' && cf) || forwardedIp || req.ip || req.socket.remoteAddress || 'unknown';
  return raw.trim().replace(/^::ffff:/, '');
}

export function hashIp(ip: string): string {
  return hmac(ip || 'unknown', getAnalyticsSalt());
}

export function requestIpHash(req: Request): string {
  return hashIp(getClientIp(req));
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function getCookie(req: Request, name: string): string | undefined {
  return parseCookies(req.headers.cookie)[name];
}

export function adminCookieOptions(req: Request, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: isSecureRequest(req),
    path: '/',
    maxAge,
  };
}

export function getBaseUrl(req: Request): string {
  if (config.publicUrl) return config.publicUrl;
  const proto = isSecureRequest(req) ? 'https' : 'http';
  const host = req.headers.host || `localhost:${config.port}`;
  return `${proto}://${host}`;
}