import type { DatabaseSync } from 'node:sqlite';

export function writeAuditLog(
  db: DatabaseSync,
  params: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    details?: Record<string, unknown>;
    ipAddress?: string | null;
  },
): void {
  db.prepare(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details_json, ip_address, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.userId ?? null,
    params.action,
    params.entityType,
    params.entityId != null ? String(params.entityId) : null,
    params.details ? JSON.stringify(params.details) : null,
    params.ipAddress ?? null,
    new Date().toISOString(),
  );
}
