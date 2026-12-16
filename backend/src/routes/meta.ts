import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware } from '../utils/auth.js';

export function createMetaRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware(db);

  router.get('/categories', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY id ASC')
      .all();
    res.json({ categories: rows });
  });

  router.get('/areas', (_req, res) => {
    const rows = db.prepare('SELECT * FROM areas ORDER BY id ASC').all();
    res.json({ areas: rows });
  });

  router.get('/officers', requireAuth, (req, res) => {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const rows = categoryId
      ? db
          .prepare(
            `SELECT u.id, u.full_name, u.phone, u.area_id, u.category_id, c.name AS category_name
             FROM users u
             LEFT JOIN categories c ON c.id = u.category_id
             WHERE u.role = 'OFFICER' AND u.status = 'ACTIVE' AND u.category_id = ?
             ORDER BY u.full_name ASC`,
          )
          .all(categoryId)
      : db
          .prepare(
            `SELECT u.id, u.full_name, u.phone, u.area_id, u.category_id, c.name AS category_name
             FROM users u
             LEFT JOIN categories c ON c.id = u.category_id
             WHERE u.role = 'OFFICER' AND u.status = 'ACTIVE'
             ORDER BY u.full_name ASC`,
          )
          .all();
    res.json({ officers: rows });
  });

  router.get('/configs', (_req, res) => {
    const rows = db.prepare('SELECT key, value, description FROM system_configs').all() as {
      key: string;
      value: string;
      description: string;
    }[];
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    res.json({ configs: map, items: rows });
  });

  return router;
}
