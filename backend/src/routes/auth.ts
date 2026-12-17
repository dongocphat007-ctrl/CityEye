import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  createAuthMiddleware,
  hashPassword,
  signJwt,
  verifyPassword,
  type AuthedRequest,
} from '../utils/auth.js';
import { writeAuditLog } from '../services/audit.js';
import { getConfigBoolean } from '../services/reportPolicy.js';

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware(db);

  router.post('/register', (req, res) => {
    const { username, email, password, fullName, phone, areaId } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      username.trim().length < 3 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6 ||
      typeof fullName !== 'string' ||
      fullName.trim().length < 2
    ) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ username (>=3 ký tự), email hợp lệ, họ tên và mật khẩu (>=6 ký tự).',
      });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const dup = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(cleanUsername, cleanEmail) as { id: number } | undefined;
    if (dup) {
      res.status(409).json({ error: 'Tên đăng nhập hoặc email đã tồn tại.' });
      return;
    }

    const requireApproval = getConfigBoolean(db, 'require_new_account_approval', false);
    const status = requireApproval ? 'PENDING' : 'ACTIVE';
    const now = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, full_name, phone, role, area_id, category_id, is_super_admin, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'CITIZEN', ?, NULL, 0, ?, ?, ?)`,
      )
      .run(
        cleanUsername,
        cleanEmail,
        hashPassword(password),
        fullName.trim(),
        typeof phone === 'string' ? phone.trim() : null,
        typeof areaId === 'number' ? areaId : null,
        status,
        now,
        now,
      );

    const userId = Number(result.lastInsertRowid);
    writeAuditLog(db, {
      userId,
      action: 'REGISTER',
      entityType: 'USER',
      entityId: userId,
      details: { username: cleanUsername, status },
      ipAddress: req.ip,
    });

    if (status === 'PENDING') {
      res.status(201).json({
        pendingApproval: true,
        message: 'Đăng ký thành công. Tài khoản đang chờ Admin duyệt kích hoạt.',
      });
      return;
    }

    const user = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
                u.is_super_admin, u.status, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         WHERE u.id = ?`,
      )
      .get(userId);
    const token = signJwt(userId, 'CITIZEN');
    res.status(201).json({ token, user });
  });

  router.post('/login', (req, res) => {
    const { identifier, username, password } = req.body ?? {};
    const loginKey = (typeof identifier === 'string' ? identifier : username)?.trim().toLowerCase();
    if (!loginKey || typeof password !== 'string') {
      res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập/email và mật khẩu.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.password_hash, u.full_name, u.phone, u.role, u.area_id,
                u.category_id, u.is_super_admin, u.status, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         WHERE lower(u.username) = ? OR lower(u.email) = ?`,
      )
      .get(loginKey, loginKey) as
      | {
          id: number;
          username: string;
          email: string;
          password_hash: string;
          full_name: string;
          phone: string | null;
          role: 'CITIZEN' | 'LEADER' | 'OFFICER' | 'SUPERVISOR' | 'ADMIN';
          area_id: number | null;
          category_id: number | null;
          is_super_admin: number;
          status: string;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu.' });
      return;
    }
    if (row.status === 'LOCKED') {
      res.status(403).json({ error: 'Tài khoản của bạn đã bị khóa.' });
      return;
    }
    if (row.status === 'PENDING') {
      res.status(403).json({ error: 'Tài khoản đang chờ Admin phê duyệt.' });
      return;
    }

    const token = signJwt(row.id, row.role);
    writeAuditLog(db, {
      userId: row.id,
      action: 'LOGIN',
      entityType: 'USER',
      entityId: row.id,
      ipAddress: req.ip,
    });

    const { password_hash: _ph, ...safeUser } = row;
    res.json({ token, user: safeUser });
  });

  router.get('/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  router.patch('/me', requireAuth, (req: AuthedRequest, res) => {
    const { fullName, phone, areaId } = req.body ?? {};
    const current = req.user!;
    const nextName =
      typeof fullName === 'string' && fullName.trim().length >= 2 ? fullName.trim() : current.full_name;
    const nextPhone = typeof phone === 'string' ? phone.trim() : current.phone;
    const nextArea = typeof areaId === 'number' ? areaId : current.area_id;

    db.prepare(
      `UPDATE users SET full_name = ?, phone = ?, area_id = ?, updated_at = ? WHERE id = ?`,
    ).run(nextName, nextPhone, nextArea, new Date().toISOString(), current.id);

    const updated = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
                u.is_super_admin, u.status, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         WHERE u.id = ?`,
      )
      .get(current.id);
    res.json({ user: updated });
  });

  router.post('/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { oldPassword, newPassword } = req.body ?? {};
    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      return;
    }
    const row = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string };

    if (!verifyPassword(oldPassword, row.password_hash)) {
      res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      new Date().toISOString(),
      req.user!.id,
    );
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'CHANGE_PASSWORD',
      entityType: 'USER',
      entityId: req.user!.id,
      ipAddress: req.ip,
    });
    res.json({ message: 'Đổi mật khẩu thành công.' });
  });

  return router;
}
