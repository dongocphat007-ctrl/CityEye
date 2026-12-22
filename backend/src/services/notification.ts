import type { DatabaseSync } from 'node:sqlite';

export function createNotification(
  db: DatabaseSync,
  params: {
    userId: number;
    reportId?: number | null;
    title: string;
    message: string;
    type?: string;
  },
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notifications (user_id, report_id, title, message, type, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    params.userId,
    params.reportId ?? null,
    params.title,
    params.message,
    params.type ?? 'INFO',
    now,
  );

  // [T10.3] Mirror notification to Telegram delivery log when user linked Telegram chat ID
  try {
    const user = db
      .prepare('SELECT telegram_chat_id FROM users WHERE id = ?')
      .get(params.userId) as { telegram_chat_id: string | null } | undefined;
    if (user?.telegram_chat_id) {
      db.prepare(
        `INSERT INTO telegram_logs (user_id, report_id, chat_id, message, status, created_at)
         VALUES (?, ?, ?, ?, 'SENT', ?)`,
      ).run(
        params.userId,
        params.reportId ?? null,
        user.telegram_chat_id,
        `[CityEye] ${params.title}\n${params.message}`,
        now,
      );
    }
  } catch {
    // Graceful fallback if table not yet migrated
  }
}

export function notifyRoleUsers(
  db: DatabaseSync,
  params: {
    role: string;
    areaId?: number | null;
    reportId?: number | null;
    title: string;
    message: string;
    type?: string;
  },
): void {
  let users: { id: number }[];
  if (params.areaId != null) {
    users = db
      .prepare(`SELECT id FROM users WHERE role = ? AND area_id = ? AND status = 'ACTIVE'`)
      .all(params.role, params.areaId) as { id: number }[];
  } else {
    users = db
      .prepare(`SELECT id FROM users WHERE role = ? AND status = 'ACTIVE'`)
      .all(params.role) as { id: number }[];
  }
  for (const u of users) {
    createNotification(db, {
      userId: u.id,
      reportId: params.reportId,
      title: params.title,
      message: params.message,
      type: params.type,
    });
  }
}
