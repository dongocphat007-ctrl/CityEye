import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthUser, Role } from '../types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'cityeye-dev-secret-key-change-in-prod-2026';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export interface JwtPayload {
  sub: number;
  role: Role;
  exp: number;
  iat: number;
}

export function signJwt(userId: number, role: Role): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({ sub: userId, role, iat: now, exp: now + TOKEN_TTL_SECONDS }),
  );
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest();
  return `${header}.${payload}.${base64UrlEncode(signature)}`;
}

export function verifyJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const expected = base64UrlEncode(
      crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest(),
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payload)) as JwtPayload;
    if (!decoded.sub || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

function loadUserFromToken(db: DatabaseSync, req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
              u.is_super_admin, u.status, u.reputation_score, u.telegram_chat_id,
              a.name AS area_name, c.name AS category_name
       FROM users u
       LEFT JOIN areas a ON a.id = u.area_id
       LEFT JOIN categories c ON c.id = u.category_id
       WHERE u.id = ?`,
    )
    .get(payload.sub) as AuthUser | undefined;
  if (!row || row.status !== 'ACTIVE') return null;
  return row;
}

export function createAuthMiddleware(db: DatabaseSync) {
  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const user = loadUserFromToken(db, req);
    if (!user) {
      res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa.' });
      return;
    }
    req.user = user;
    next();
  }

  function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
    const user = loadUserFromToken(db, req);
    if (user) req.user = user;
    next();
  }

  function requireRole(...roles: Role[]) {
    return (req: AuthedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({ error: 'Chưa đăng nhập.' });
        return;
      }
      if (!roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
        return;
      }
      next();
    };
  }

  return { requireAuth, optionalAuth, requireRole };
}
