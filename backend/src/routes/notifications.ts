import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, type AuthedRequest } from '../utils/auth.js';

export function createNotificationsRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware(db);

  router.get('/', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, report_id, title, message, type, is_read, created_at
         FROM notifications
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 50`,
      )
      .all(req.user!.id);
    const unreadRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user!.id) as { cnt: number };
    res.json({ notifications: rows, unreadCount: unreadRow.cnt });
  });

  router.patch('/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      id,
      req.user!.id,
    );
    res.json({ ok: true });
  });

  router.post('/read-all', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  return router;
}
