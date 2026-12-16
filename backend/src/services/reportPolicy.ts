import type { DatabaseSync } from 'node:sqlite';
import type { AuthUser, ReportStatus } from '../types.js';
import { createNotification } from './notification.js';

export function getConfigNumber(db: DatabaseSync, key: string, fallback: number): number {
  const row = db.prepare('SELECT value FROM system_configs WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return fallback;
  const parsed = Number(row.value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getConfigBoolean(db: DatabaseSync, key: string, fallback: boolean): boolean {
  const row = db.prepare('SELECT value FROM system_configs WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return fallback;
  return row.value === '1' || row.value.toLowerCase() === 'true';
}

export function addHistory(
  db: DatabaseSync,
  params: {
    reportId: number;
    actorId: number | null;
    actorRole: string;
    action: string;
    fromStatus: ReportStatus | null;
    toStatus: ReportStatus;
    note?: string | null;
    metadata?: Record<string, unknown>;
  },
): void {
  db.prepare(
    `INSERT INTO report_histories (report_id, actor_id, actor_role, action, from_status, to_status, note, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.reportId,
    params.actorId,
    params.actorRole,
    params.action,
    params.fromStatus,
    params.toStatus,
    params.note ?? null,
    params.metadata ? JSON.stringify(params.metadata) : null,
    new Date().toISOString(),
  );
}

export interface JoinedReportRow {
  id: number;
  code: string;
  title: string;
  description: string;
  category_id: number;
  category_name: string;
  category_code: string;
  category_color: string;
  sla_days: number;
  area_id: number;
  area_name: string;
  reporter_id: number;
  reporter_name: string;
  reporter_phone: string | null;
  is_anonymous: number;
  is_sensitive: number;
  status: ReportStatus;
  needs_supplement: number;
  close_reason_type: string | null;
  close_reason: string | null;
  merged_into_id: number | null;
  urgency: string;
  latitude: number;
  longitude: number;
  address: string;
  before_images_json: string;
  after_images_json: string;
  after_latitude: number | null;
  after_longitude: number | null;
  gps_distance_meters: number | null;
  ai_suggested_category_id: number | null;
  ai_suggested_category_name: string | null;
  ai_confidence: number | null;
  ai_flagged: number;
  ai_flag_reason: string | null;
  assigned_officer_id: number | null;
  assigned_officer_name: string | null;
  accepted_at: string | null;
  sla_deadline_at: string | null;
  completed_at: string | null;
  supervisor_approved: number;
  closed_at: string | null;
  reopen_count: number;
  rating: number | null;
  rating_comment: string | null;
  me_too_count: number;
  created_at: string;
  updated_at: string;
}

export function canViewReport(user: AuthUser | undefined, row: JoinedReportRow): boolean {
  if (!user) {
    return row.is_sensitive === 0;
  }
  if (user.role === 'ADMIN' || user.role === 'SUPERVISOR') {
    return true;
  }
  if (row.reporter_id === user.id) {
    return true;
  }
  if (user.role === 'LEADER') {
    return row.area_id === user.area_id;
  }
  if (user.role === 'OFFICER') {
    if (row.assigned_officer_id === user.id) return true;
    return row.is_sensitive === 0 && row.category_id === user.category_id;
  }
  // CITIZEN
  return row.is_sensitive === 0;
}

export function sanitizeReportForViewer(
  row: JoinedReportRow,
  viewer?: AuthUser,
  votedReportIds?: Set<number>,
) {
  const isSuperAdmin = Boolean(viewer && viewer.role === 'ADMIN' && viewer.is_super_admin === 1);
  const isOwn = Boolean(viewer && viewer.id === row.reporter_id);
  const hideIdentity = row.is_anonymous === 1 && !isSuperAdmin && !isOwn;

  const nowMs = Date.now();
  const isOverdue = Boolean(
    row.sla_deadline_at &&
      ['DA_TIEP_NHAN', 'DANG_XU_LY', 'MO_LAI'].includes(row.status) &&
      new Date(row.sla_deadline_at).getTime() < nowMs,
  );

  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryCode: row.category_code,
    categoryColor: row.category_color,
    slaDays: row.sla_days,
    areaId: row.area_id,
    areaName: row.area_name,
    reporterId: hideIdentity ? null : row.reporter_id,
    reporterName: hideIdentity ? 'Người dân ẩn danh' : row.reporter_name,
    reporterPhone: hideIdentity ? null : row.reporter_phone,
    isAnonymous: row.is_anonymous === 1,
    isSensitive: row.is_sensitive === 1,
    isOwn,
    status: row.status,
    needsSupplement: row.needs_supplement === 1,
    closeReasonType: row.close_reason_type,
    closeReason: row.close_reason,
    mergedIntoId: row.merged_into_id,
    urgency: row.urgency,
    latitude: row.latitude,
    longitude: row.longitude,
    address: row.address,
    beforeImages: JSON.parse(row.before_images_json || '[]') as string[],
    afterImages: JSON.parse(row.after_images_json || '[]') as string[],
    afterLatitude: row.after_latitude,
    afterLongitude: row.after_longitude,
    gpsDistanceMeters: row.gps_distance_meters,
    aiSuggestedCategoryId: row.ai_suggested_category_id,
    aiSuggestedCategoryName: row.ai_suggested_category_name,
    aiConfidence: row.ai_confidence,
    aiFlagged: row.ai_flagged === 1,
    aiFlagReason: row.ai_flag_reason,
    assignedOfficerId: row.assigned_officer_id,
    assignedOfficerName: row.assigned_officer_name,
    acceptedAt: row.accepted_at,
    slaDeadlineAt: row.sla_deadline_at,
    isOverdue,
    completedAt: row.completed_at,
    supervisorApproved: row.supervisor_approved === 1,
    closedAt: row.closed_at,
    reopenCount: row.reopen_count,
    rating: row.rating,
    ratingComment: row.rating_comment,
    meTooCount: row.me_too_count,
    hasVotedMeToo: votedReportIds ? votedReportIds.has(row.id) : false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const REPORT_SELECT_SQL = `
  SELECT
    r.*,
    c.name AS category_name,
    c.code AS category_code,
    c.color AS category_color,
    c.sla_days AS sla_days,
    a.name AS area_name,
    u.full_name AS reporter_name,
    u.phone AS reporter_phone,
    ac.name AS ai_suggested_category_name,
    off.full_name AS assigned_officer_name
  FROM reports r
  JOIN categories c ON c.id = r.category_id
  JOIN areas a ON a.id = r.area_id
  JOIN users u ON u.id = r.reporter_id
  LEFT JOIN categories ac ON ac.id = r.ai_suggested_category_id
  LEFT JOIN users off ON off.id = r.assigned_officer_id
`;

export function runAutoCloseJob(db: DatabaseSync): number {
  const autoCloseDays = getConfigNumber(db, 'auto_close_days', 7);
  if (autoCloseDays <= 0) return 0;
  const cutoffIso = new Date(Date.now() - autoCloseDays * 24 * 60 * 60 * 1000).toISOString();

  const candidates = db
    .prepare(
      `SELECT id, code, reporter_id, completed_at
       FROM reports
       WHERE status = 'HOAN_THANH' AND completed_at IS NOT NULL AND completed_at <= ?`,
    )
    .all(cutoffIso) as { id: number; code: string; reporter_id: number; completed_at: string }[];

  const now = new Date().toISOString();
  const updateStmt = db.prepare(
    `UPDATE reports
     SET status = 'DA_DONG', close_reason_type = 'AUTO_TIMEOUT',
         close_reason = ?, closed_at = ?, updated_at = ?
     WHERE id = ?`,
  );

  for (const item of candidates) {
    const reason = `Hệ thống tự động đóng sau ${autoCloseDays} ngày không có phản hồi từ người dân.`;
    updateStmt.run(reason, now, now, item.id);
    addHistory(db, {
      reportId: item.id,
      actorId: null,
      actorRole: 'SYSTEM',
      action: 'AUTO_CLOSE',
      fromStatus: 'HOAN_THANH',
      toStatus: 'DA_DONG',
      note: reason,
    });
    createNotification(db, {
      userId: item.reporter_id,
      reportId: item.id,
      title: `Phản ánh ${item.code} đã tự động đóng`,
      message: reason,
      type: 'AUTO_CLOSE',
    });
  }

  return candidates.length;
}
