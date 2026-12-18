import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, hashPassword, type AuthedRequest } from '../utils/auth.js';
import { writeAuditLog } from '../services/audit.js';
import { runAutoCloseJob } from '../services/reportPolicy.js';

export function createAdminRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth, requireRole } = createAuthMiddleware(db);

  router.use(requireAuth, requireRole('ADMIN'));

  // Users CRUD
  router.get('/users', (_req, res) => {
    const users = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
                u.is_super_admin, u.status, u.created_at, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         ORDER BY u.id ASC`,
      )
      .all();
    res.json({ users });
  });

  router.post('/users', (req: AuthedRequest, res) => {
    const { username, email, password, fullName, phone, role, areaId, categoryId, isSuperAdmin } =
      req.body ?? {};
    if (
      typeof username !== 'string' ||
      username.trim().length < 3 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6 ||
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      !['CITIZEN', 'LEADER', 'OFFICER', 'SUPERVISOR', 'ADMIN'].includes(role)
    ) {
      res.status(400).json({ error: 'Thông tin tạo tài khoản không hợp lệ.' });
      return;
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE lower(username) = ? OR lower(email) = ?')
      .get(username.trim().toLowerCase(), email.trim().toLowerCase());
    if (dup) {
      res.status(409).json({ error: 'Tên đăng nhập hoặc email đã tồn tại.' });
      return;
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, full_name, phone, role, area_id, category_id, is_super_admin, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      )
      .run(
        username.trim().toLowerCase(),
        email.trim().toLowerCase(),
        hashPassword(password),
        fullName.trim(),
        typeof phone === 'string' && phone.trim() ? phone.trim() : null,
        role,
        areaId ? Number(areaId) : null,
        role === 'OFFICER' && categoryId ? Number(categoryId) : null,
        isSuperAdmin ? 1 : 0,
        now,
        now,
      );

    const newId = Number(result.lastInsertRowid);
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'ADMIN_CREATE_USER',
      entityType: 'USER',
      entityId: newId,
      details: { username: username.trim().toLowerCase(), role },
      ipAddress: req.ip,
    });

    const user = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
                u.is_super_admin, u.status, u.created_at, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         WHERE u.id = ?`,
      )
      .get(newId);
    res.status(201).json({ user });
  });

  router.patch('/users/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { fullName, phone, role, areaId, categoryId, status, resetPassword, isSuperAdmin } =
      req.body ?? {};
    const existing = db.prepare('SELECT id, role, status FROM users WHERE id = ?').get(id) as
      | { id: number; role: string; status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy người dùng.' });
      return;
    }

    if (id === req.user!.id) {
      if (status === 'LOCKED') {
        res.status(400).json({ error: 'Không thể tự khóa tài khoản Admin đang đăng nhập.' });
        return;
      }
      if (role && role !== 'ADMIN') {
        res.status(400).json({ error: 'Không thể tự hạ quyền tài khoản Admin đang đăng nhập.' });
        return;
      }
    }

    const now = new Date().toISOString();
    if (typeof fullName === 'string' && fullName.trim()) {
      db.prepare('UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?').run(
        fullName.trim(),
        now,
        id,
      );
    }
    if (phone !== undefined) {
      db.prepare('UPDATE users SET phone = ?, updated_at = ? WHERE id = ?').run(
        typeof phone === 'string' && phone.trim() ? phone.trim() : null,
        now,
        id,
      );
    }
    if (role && ['CITIZEN', 'LEADER', 'OFFICER', 'SUPERVISOR', 'ADMIN'].includes(role)) {
      db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, now, id);
      if (role !== 'OFFICER' && categoryId === undefined) {
        db.prepare('UPDATE users SET category_id = NULL, updated_at = ? WHERE id = ?').run(now, id);
      }
    }
    if (areaId !== undefined) {
      db.prepare('UPDATE users SET area_id = ?, updated_at = ? WHERE id = ?').run(
        areaId ? Number(areaId) : null,
        now,
        id,
      );
    }
    if (categoryId !== undefined) {
      db.prepare('UPDATE users SET category_id = ?, updated_at = ? WHERE id = ?').run(
        categoryId ? Number(categoryId) : null,
        now,
        id,
      );
    }
    if (status && ['ACTIVE', 'LOCKED', 'PENDING'].includes(status)) {
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
    }
    if (typeof isSuperAdmin === 'boolean') {
      db.prepare('UPDATE users SET is_super_admin = ?, updated_at = ? WHERE id = ?').run(
        isSuperAdmin ? 1 : 0,
        now,
        id,
      );
    }
    if (typeof resetPassword === 'string' && resetPassword.length >= 6) {
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(resetPassword),
        now,
        id,
      );
    }

    const sanitizedDetails = {
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
      ...(typeof resetPassword === 'string' ? { resetPassword: '[REDACTED]' } : {}),
    };
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'ADMIN_UPDATE_USER',
      entityType: 'USER',
      entityId: id,
      details: sanitizedDetails,
      ipAddress: req.ip,
    });

    const updated = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.area_id, u.category_id,
                u.is_super_admin, u.status, a.name AS area_name, c.name AS category_name
         FROM users u
         LEFT JOIN areas a ON a.id = u.area_id
         LEFT JOIN categories c ON c.id = u.category_id
         WHERE u.id = ?`,
      )
      .get(id);
    res.json({ user: updated });
  });

  // Categories CRUD
  router.get('/categories', (_req, res) => {
    const categories = db.prepare('SELECT * FROM categories ORDER BY id ASC').all();
    res.json({ categories });
  });

  router.post('/categories', (req: AuthedRequest, res) => {
    const { code, name, description, slaDays, isSensitive, color } = req.body ?? {};
    if (typeof code !== 'string' || typeof name !== 'string' || !code.trim() || !name.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập mã và tên lĩnh vực.' });
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const dup = db.prepare('SELECT id FROM categories WHERE code = ?').get(cleanCode);
    if (dup) {
      res.status(409).json({ error: `Mã lĩnh vực "${cleanCode}" đã tồn tại.` });
      return;
    }
    const now = new Date().toISOString();
    const resInsert = db
      .prepare(
        `INSERT INTO categories (code, name, description, sla_days, is_sensitive, is_active, color, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(
        cleanCode,
        name.trim(),
        typeof description === 'string' ? description.trim() : null,
        Number(slaDays) > 0 ? Number(slaDays) : 2,
        isSensitive ? 1 : 0,
        typeof color === 'string' ? color : '#0ea5e9',
        now,
      );
    const cat = db
      .prepare('SELECT * FROM categories WHERE id = ?')
      .get(Number(resInsert.lastInsertRowid));
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'ADMIN_CREATE_CATEGORY',
      entityType: 'CATEGORY',
      entityId: Number(resInsert.lastInsertRowid),
      ipAddress: req.ip,
    });
    res.status(201).json({ category: cat });
  });

  router.patch('/categories/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { name, description, slaDays, isSensitive, isActive, color } = req.body ?? {};
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!cat) {
      res.status(404).json({ error: 'Không tìm thấy lĩnh vực.' });
      return;
    }
    if (typeof name === 'string' && name.trim()) {
      db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name.trim(), id);
    }
    if (description !== undefined) {
      db.prepare('UPDATE categories SET description = ? WHERE id = ?').run(description, id);
    }
    if (Number(slaDays) > 0) {
      db.prepare('UPDATE categories SET sla_days = ? WHERE id = ?').run(Number(slaDays), id);
    }
    if (typeof isSensitive === 'boolean') {
      db.prepare('UPDATE categories SET is_sensitive = ? WHERE id = ?').run(isSensitive ? 1 : 0, id);
    }
    if (typeof isActive === 'boolean') {
      db.prepare('UPDATE categories SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
    }
    if (typeof color === 'string' && color.trim()) {
      db.prepare('UPDATE categories SET color = ? WHERE id = ?').run(color.trim(), id);
    }
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'ADMIN_UPDATE_CATEGORY',
      entityType: 'CATEGORY',
      entityId: id,
      details: req.body,
      ipAddress: req.ip,
    });
    const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    res.json({ category: updated });
  });

  // Areas CRUD
  router.get('/areas', (_req, res) => {
    const areas = db.prepare('SELECT * FROM areas ORDER BY id ASC').all();
    res.json({ areas });
  });

  router.post('/areas', (req: AuthedRequest, res) => {
    const { code, name, type, parentId, centerLat, centerLng } = req.body ?? {};
    if (
      typeof code !== 'string' ||
      typeof name !== 'string' ||
      !code.trim() ||
      !name.trim() ||
      !['WARD', 'QUARTER', 'GROUP'].includes(type)
    ) {
      res.status(400).json({ error: 'Thông tin khu vực không hợp lệ.' });
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const dup = db.prepare('SELECT id FROM areas WHERE code = ?').get(cleanCode);
    if (dup) {
      res.status(409).json({ error: `Mã khu vực "${cleanCode}" đã tồn tại.` });
      return;
    }
    const now = new Date().toISOString();
    const resInsert = db
      .prepare(
        `INSERT INTO areas (code, name, type, parent_id, center_lat, center_lng, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        cleanCode,
        name.trim(),
        type,
        parentId ? Number(parentId) : null,
        Number(centerLat) || 10.7769,
        Number(centerLng) || 106.7009,
        now,
      );
    const area = db
      .prepare('SELECT * FROM areas WHERE id = ?')
      .get(Number(resInsert.lastInsertRowid));
    res.status(201).json({ area });
  });

  // System configs
  router.get('/configs', (_req, res) => {
    const items = db.prepare('SELECT * FROM system_configs ORDER BY key ASC').all();
    res.json({ items });
  });

  router.patch('/configs', (req: AuthedRequest, res) => {
    const { updates } = req.body ?? {};
    if (!updates || typeof updates !== 'object') {
      res.status(400).json({ error: 'Dữ liệu cấu hình không hợp lệ.' });
      return;
    }
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE system_configs SET value = ?, updated_at = ? WHERE key = ?');
    for (const [k, v] of Object.entries(updates)) {
      stmt.run(String(v), now, k);
    }
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'ADMIN_UPDATE_CONFIGS',
      entityType: 'CONFIG',
      details: updates as Record<string, unknown>,
      ipAddress: req.ip,
    });
    const items = db.prepare('SELECT * FROM system_configs ORDER BY key ASC').all();
    res.json({ items });
  });

  // Trigger auto-close manually
  router.post('/run-auto-close', (req: AuthedRequest, res) => {
    const closedCount = runAutoCloseJob(db);
    writeAuditLog(db, {
      userId: req.user!.id,
      action: 'RUN_AUTO_CLOSE',
      entityType: 'SYSTEM',
      details: { closedCount },
      ipAddress: req.ip,
    });
    res.json({ closedCount });
  });

  // Audit logs
  router.get('/audit-logs', (_req, res) => {
    const logs = db
      .prepare(
        `SELECT l.*, u.username, u.full_name
         FROM audit_logs l
         LEFT JOIN users u ON u.id = l.user_id
         ORDER BY l.id DESC
         LIMIT 100`,
      )
      .all();
    res.json({ logs });
  });

  // Chatbot FAQ management
  router.get('/chatbot-faqs', (_req, res) => {
    const faqs = db.prepare('SELECT * FROM chatbot_faqs ORDER BY id DESC').all();
    res.json({ faqs });
  });

  router.post('/chatbot-faqs', (req: AuthedRequest, res) => {
    const { keywords, question, answer, categoryHint } = req.body ?? {};
    if (
      typeof keywords !== 'string' ||
      typeof question !== 'string' ||
      typeof answer !== 'string'
    ) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ từ khóa, câu hỏi và câu trả lời.' });
      return;
    }
    const now = new Date().toISOString();
    const r = db
      .prepare(
        `INSERT INTO chatbot_faqs (keywords, question, answer, category_hint, is_active, created_at)
         VALUES (?, ?, ?, ?, 1, ?)`,
      )
      .run(keywords.trim(), question.trim(), answer.trim(), categoryHint ?? null, now);
    const faq = db
      .prepare('SELECT * FROM chatbot_faqs WHERE id = ?')
      .get(Number(r.lastInsertRowid));
    res.status(201).json({ faq });
  });

  router.delete('/chatbot-faqs/:id', (req, res) => {
    db.prepare('DELETE FROM chatbot_faqs WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  return router;
}
