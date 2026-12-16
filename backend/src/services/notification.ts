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
  db.prepare(
    `INSERT INTO notifications (user_id, report_id, title, message, type, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    params.userId,
    params.reportId ?? null,
    params.title,
    params.message,
    params.type ?? 'INFO',
    new Date().toISOString(),
  );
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
