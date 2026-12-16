import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, type AuthedRequest } from '../utils/auth.js';
import { haversineMeters, isValidCoordinates } from '../utils/geo.js';
import { analyzeReportContent } from '../utils/ai.js';
import type { CategoryRow, ReportStatus } from '../types.js';
import {
  REPORT_SELECT_SQL,
  addHistory,
  canViewReport,
  getConfigNumber,
  sanitizeReportForViewer,
  type JoinedReportRow,
} from '../services/reportPolicy.js';
import { createNotification, notifyRoleUsers } from '../services/notification.js';
import { writeAuditLog } from '../services/audit.js';

function getExistingImageHashes(db: DatabaseSync): Set<string> {
  const rows = db.prepare('SELECT before_image_hashes_json FROM reports').all() as {
    before_image_hashes_json: string;
  }[];
  const set = new Set<string>();
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.before_image_hashes_json) as string[];
      for (const h of parsed) set.add(h);
    } catch {
      // ignore malformed
    }
  }
  return set;
}

function getVotedIds(db: DatabaseSync, userId?: number): Set<number> {
  if (!userId) return new Set();
  const rows = db
    .prepare('SELECT report_id FROM report_votes WHERE user_id = ?')
    .all(userId) as { report_id: number }[];
  return new Set(rows.map((r) => r.report_id));
}

function generateReportCode(db: DatabaseSync): string {
  const year = new Date().getFullYear();
  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM reports')
    .get() as { cnt: number };
  let seq = row.cnt + 1;
  while (true) {
    const code = `CE-${year}-${String(seq).padStart(4, '0')}`;
    const exists = db.prepare('SELECT id FROM reports WHERE code = ?').get(code);
    if (!exists) return code;
    seq += 1;
  }
}

export function createReportsRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth, optionalAuth, requireRole } = createAuthMiddleware(db);

  // Public map: NEVER exposes sensitive reports or reporter identity when anonymous
  router.get('/public-map', optionalAuth, (req: AuthedRequest, res) => {
    const { categoryId, status, areaId } = req.query;
    const conditions = ['r.is_sensitive = 0'];
    const params: (string | number)[] = [];

    if (categoryId) {
      conditions.push('r.category_id = ?');
      params.push(Number(categoryId));
    }
    if (status) {
      conditions.push('r.status = ?');
      params.push(String(status));
    }
    if (areaId) {
      conditions.push('r.area_id = ?');
      params.push(Number(areaId));
    }

    const rows = db
      .prepare(`${REPORT_SELECT_SQL} WHERE ${conditions.join(' AND ')} ORDER BY r.created_at DESC`)
      .all(...params) as unknown as JoinedReportRow[];

    const votedIds = getVotedIds(db, req.user?.id);
    const reports = rows.map((r) => sanitizeReportForViewer(r, req.user, votedIds));
    res.json({ reports });
  });

  // AI pre-scan for photo/text before submission
  router.post('/ai-analyze', requireAuth, (req: AuthedRequest, res) => {
    const { title = '', description = '', images = [] } = req.body ?? {};
    const categories = db
      .prepare('SELECT * FROM categories WHERE is_active = 1')
      .all() as unknown as CategoryRow[];
    const existingHashes = getExistingImageHashes(db);
    const analysis = analyzeReportContent({
      title: String(title),
      description: String(description),
      images: Array.isArray(images) ? images.map(String) : [],
      categories,
      existingHashes,
    });
    res.json({ analysis });
  });

  // Nearby open reports for duplicate detection ("Tôi cũng gặp")
  router.get('/nearby-duplicates', requireAuth, (req: AuthedRequest, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    if (!isValidCoordinates(lat, lng)) {
      res.status(400).json({ error: 'Tọa độ GPS không hợp lệ.' });
      return;
    }

    const radius = getConfigNumber(db, 'duplicate_radius_meters', 150);
    const rows = db
      .prepare(
        `${REPORT_SELECT_SQL}
         WHERE r.status IN ('MOI_GUI', 'DA_TIEP_NHAN', 'DANG_XU_LY')
           AND r.is_sensitive = 0`,
      )
      .all() as unknown as JoinedReportRow[];

    const votedIds = getVotedIds(db, req.user?.id);
    const nearby = rows
      .filter((r) => (categoryId ? r.category_id === categoryId : true))
      .map((r) => ({
        ...sanitizeReportForViewer(r, req.user, votedIds),
        distanceMeters: haversineMeters(lat, lng, r.latitude, r.longitude),
      }))
      .filter((r) => r.distanceMeters <= radius)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);

    res.json({ duplicates: nearby, radiusMeters: radius });
  });

  // List & filter reports based on role scope
  router.get('/', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const {
      status,
      categoryId,
      areaId,
      search,
      onlyMine,
      overdueOnly,
      aiFlaggedOnly,
      fromDate,
      toDate,
    } = req.query;

    const rows = db
      .prepare(`${REPORT_SELECT_SQL} ORDER BY r.updated_at DESC, r.id DESC`)
      .all() as unknown as JoinedReportRow[];

    const votedIds = getVotedIds(db, user.id);
    let visible = rows.filter((r) => canViewReport(user, r));

    if (onlyMine === '1' || onlyMine === 'true') {
      if (user.role === 'OFFICER') {
        visible = visible.filter(
          (r) => r.assigned_officer_id === user.id || r.reporter_id === user.id,
        );
      } else {
        visible = visible.filter((r) => r.reporter_id === user.id);
      }
    }
    if (status) {
      const allowedStatuses = String(status)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      visible = visible.filter((r) => allowedStatuses.includes(r.status));
    }
    if (categoryId) {
      visible = visible.filter((r) => r.category_id === Number(categoryId));
    }
    if (areaId) {
      visible = visible.filter((r) => r.area_id === Number(areaId));
    }
    if (aiFlaggedOnly === '1' || aiFlaggedOnly === 'true') {
      visible = visible.filter((r) => r.ai_flagged === 1);
    }
    if (fromDate) {
      const fromMs = new Date(String(fromDate)).getTime();
      if (Number.isFinite(fromMs)) {
        visible = visible.filter((r) => new Date(r.created_at).getTime() >= fromMs);
      }
    }
    if (toDate) {
      const toMs = new Date(String(toDate)).getTime() + 86400000;
      if (Number.isFinite(toMs)) {
        visible = visible.filter((r) => new Date(r.created_at).getTime() <= toMs);
      }
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      visible = visible.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.address.toLowerCase().includes(q),
      );
    }

    let sanitized = visible.map((r) => sanitizeReportForViewer(r, user, votedIds));
    if (overdueOnly === '1' || overdueOnly === 'true') {
      sanitized = sanitized.filter((r) => r.isOverdue);
    }

    res.json({ reports: sanitized });
  });

  // Get single report + timeline history
  router.get('/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const row = db
      .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
      .get(id) as unknown as JoinedReportRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
      return;
    }
    if (!canViewReport(req.user, row)) {
      res.status(403).json({ error: 'Bạn không có quyền xem phản ánh nhạy cảm này.' });
      return;
    }

    const votedIds = getVotedIds(db, req.user!.id);
    const report = sanitizeReportForViewer(row, req.user, votedIds);

    const isSuperAdmin = req.user!.role === 'ADMIN' && req.user!.is_super_admin === 1;
    const isOwn = req.user!.id === row.reporter_id;

    const histories = db
      .prepare(
        `SELECT h.id, h.actor_id, h.actor_role, h.action, h.from_status, h.to_status, h.note, h.metadata_json, h.created_at,
                u.full_name AS actor_name
         FROM report_histories h
         LEFT JOIN users u ON u.id = h.actor_id
         WHERE h.report_id = ?
         ORDER BY h.created_at ASC, h.id ASC`,
      )
      .all(id) as {
      id: number;
      actor_id: number | null;
      actor_role: string;
      action: string;
      from_status: string | null;
      to_status: string;
      note: string | null;
      metadata_json: string | null;
      created_at: string;
      actor_name: string | null;
    }[];

    const sanitizedHistories = histories.map((h) => {
      const hideActor =
        row.is_anonymous === 1 &&
        h.actor_id === row.reporter_id &&
        !isSuperAdmin &&
        !isOwn;
      return {
        id: h.id,
        actorId: hideActor ? null : h.actor_id,
        actorName: hideActor ? 'Người dân ẩn danh' : h.actor_name ?? 'Hệ thống',
        actorRole: h.actor_role,
        action: h.action,
        fromStatus: h.from_status,
        toStatus: h.to_status,
        note: h.note,
        metadata: h.metadata_json ? JSON.parse(h.metadata_json) : null,
        createdAt: h.created_at,
      };
    });

    res.json({ report, histories: sanitizedHistories });
  });

  // Create new report (Citizen or any authenticated user acting as reporter)
  router.post('/', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const {
      title,
      description,
      categoryId,
      areaId,
      latitude,
      longitude,
      address,
      beforeImages,
      isAnonymous,
    } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      title.trim().length < 5 ||
      typeof description !== 'string' ||
      description.trim().length < 5 ||
      typeof address !== 'string' ||
      address.trim().length < 3 ||
      !isValidCoordinates(latitude, longitude) ||
      !Array.isArray(beforeImages) ||
      beforeImages.length === 0
    ) {
      res.status(400).json({
        error:
          'Vui lòng cung cấp đầy đủ tiêu đề (>=5 ký tự), mô tả, địa chỉ, tọa độ GPS hợp lệ và ít nhất 1 ảnh hiện trường.',
      });
      return;
    }

    const category = db
      .prepare('SELECT * FROM categories WHERE id = ? AND is_active = 1')
      .get(Number(categoryId)) as unknown as CategoryRow | undefined;
    if (!category) {
      res.status(400).json({ error: 'Lĩnh vực phản ánh không hợp lệ.' });
      return;
    }

    const area = db.prepare('SELECT id FROM areas WHERE id = ?').get(Number(areaId)) as
      | { id: number }
      | undefined;
    if (!area) {
      res.status(400).json({ error: 'Khu vực không hợp lệ.' });
      return;
    }

    // System-level anti-spam: daily limit for Citizens
    if (user.role === 'CITIZEN') {
      const dailyLimit = getConfigNumber(db, 'daily_report_limit', 5);
      const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const countRow = db
        .prepare('SELECT COUNT(*) AS cnt FROM reports WHERE reporter_id = ? AND created_at >= ?')
        .get(user.id, dayAgoIso) as { cnt: number };
      if (countRow.cnt >= dailyLimit) {
        res.status(429).json({
          error: `Bạn đã đạt giới hạn gửi tối đa ${dailyLimit} phản ánh trong 24 giờ qua.`,
        });
        return;
      }

      // Block exact duplicate content by same user in last 24h
      const dupText = db
        .prepare(
          `SELECT id FROM reports
           WHERE reporter_id = ? AND lower(trim(title)) = ? AND created_at >= ?`,
        )
        .get(user.id, title.trim().toLowerCase(), dayAgoIso);
      if (dupText) {
        res.status(409).json({
          error: 'Nội dung phản ánh này trùng lặp với phản ánh bạn vừa gửi trong 24 giờ qua.',
        });
        return;
      }
    }

    const cleanImages = beforeImages.map(String).slice(0, 5);
    const categories = db
      .prepare('SELECT * FROM categories WHERE is_active = 1')
      .all() as unknown as CategoryRow[];
    const ai = analyzeReportContent({
      title: title.trim(),
      description: description.trim(),
      images: cleanImages,
      categories,
      existingHashes: getExistingImageHashes(db),
    });

    const now = new Date().toISOString();
    const code = generateReportCode(db);
    const anonFlag = isAnonymous ? 1 : 0;

    const result = db
      .prepare(
        `INSERT INTO reports (
          code, title, description, category_id, area_id, reporter_id, is_anonymous, is_sensitive,
          status, needs_supplement, urgency, latitude, longitude, address,
          before_images_json, before_image_hashes_json, after_images_json,
          ai_suggested_category_id, ai_confidence, ai_flagged, ai_flag_reason,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'MOI_GUI', 0, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        code,
        title.trim(),
        description.trim(),
        category.id,
        area.id,
        user.id,
        anonFlag,
        category.is_sensitive,
        ai.urgency,
        latitude,
        longitude,
        address.trim(),
        JSON.stringify(cleanImages),
        JSON.stringify(ai.imageHashes),
        ai.suggestedCategoryId,
        ai.confidence,
        ai.flagged ? 1 : 0,
        ai.flagReason,
        now,
        now,
      );

    const reportId = Number(result.lastInsertRowid);
    addHistory(db, {
      reportId,
      actorId: user.id,
      actorRole: user.role,
      action: 'SUBMIT',
      fromStatus: null,
      toStatus: 'MOI_GUI',
      note: ai.flagged
        ? `Người dân gửi phản ánh (AI gắn cờ: ${ai.flagReason})`
        : 'Người dân gửi phản ánh hiện trường.',
    });

    notifyRoleUsers(db, {
      role: 'LEADER',
      areaId: area.id,
      reportId,
      title: ai.flagged
        ? `[AI gắn cờ] Phản ánh mới ${code}`
        : `Phản ánh mới ${code} chờ xác minh`,
      message: `${title.trim()} (${address.trim()})`,
      type: ai.flagged ? 'AI_FLAGGED' : 'NEW_REPORT',
    });

    const created = db
      .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
      .get(reportId) as unknown as JoinedReportRow;
    res.status(201).json({
      report: sanitizeReportForViewer(created, user, new Set()),
      aiAnalysis: ai,
    });
  });

  // Citizen votes "Tôi cũng gặp vấn đề này"
  router.post('/:id/me-too', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const report = db.prepare('SELECT id, is_sensitive, me_too_count FROM reports WHERE id = ?').get(id) as
      | { id: number; is_sensitive: number; me_too_count: number }
      | undefined;
    if (!report) {
      res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
      return;
    }
    if (report.is_sensitive === 1) {
      res.status(403).json({ error: 'Không hỗ trợ xác nhận trùng công khai cho nhóm nhạy cảm.' });
      return;
    }

    const exists = db
      .prepare('SELECT id FROM report_votes WHERE report_id = ? AND user_id = ?')
      .get(id, req.user!.id);
    if (exists) {
      res.status(409).json({ error: 'Bạn đã xác nhận phản ánh này rồi.' });
      return;
    }

    db.prepare('INSERT INTO report_votes (report_id, user_id, created_at) VALUES (?, ?, ?)').run(
      id,
      req.user!.id,
      new Date().toISOString(),
    );
    db.prepare('UPDATE reports SET me_too_count = me_too_count + 1 WHERE id = ?').run(id);
    res.json({ meTooCount: report.me_too_count + 1 });
  });

  // Citizen submits supplement info requested by Leader
  router.post('/:id/supplement', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { description, additionalImages } = req.body ?? {};
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
      | {
          id: number;
          code: string;
          area_id: number;
          reporter_id: number;
          status: ReportStatus;
          needs_supplement: number;
          description: string;
          before_images_json: string;
        }
      | undefined;

    if (!report) {
      res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
      return;
    }
    if (report.reporter_id !== req.user!.id) {
      res.status(403).json({ error: 'Chỉ người gửi phản ánh mới được bổ sung thông tin.' });
      return;
    }
    if (report.status !== 'MOI_GUI' || report.needs_supplement !== 1) {
      res.status(400).json({ error: 'Phản ánh hiện không ở trạng thái yêu cầu bổ sung.' });
      return;
    }
    if (typeof description !== 'string' || description.trim().length < 5) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung bổ sung rõ ràng (>=5 ký tự).' });
      return;
    }

    const oldImages = JSON.parse(report.before_images_json || '[]') as string[];
    const extraImages = Array.isArray(additionalImages) ? additionalImages.map(String) : [];
    const mergedImages = [...oldImages, ...extraImages].slice(0, 8);
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE reports
       SET description = ?, before_images_json = ?, needs_supplement = 0, updated_at = ?
       WHERE id = ?`,
    ).run(
      `${report.description}\n\n[Bổ sung]: ${description.trim()}`,
      JSON.stringify(mergedImages),
      now,
      id,
    );

    addHistory(db, {
      reportId: id,
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'SUPPLEMENT_SUBMIT',
      fromStatus: 'MOI_GUI',
      toStatus: 'MOI_GUI',
      note: description.trim(),
    });

    notifyRoleUsers(db, {
      role: 'LEADER',
      areaId: report.area_id,
      reportId: id,
      title: `Người dân đã bổ sung ${report.code}`,
      message: 'Phản ánh đã được bổ sung thông tin, sẵn sàng xác minh lại.',
      type: 'SUPPLEMENT',
    });

    const updated = db
      .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
      .get(id) as unknown as JoinedReportRow;
    res.json({ report: sanitizeReportForViewer(updated, req.user, getVotedIds(db, req.user!.id)) });
  });

  // Leader actions: KEEP_FLAGGED | REQUEST_SUPPLEMENT | VERIFY_ASSIGN | REJECT | MERGE
  router.post(
    '/:id/leader-action',
    requireAuth,
    requireRole('LEADER', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const user = req.user!;
      const { action, note, reason, assignedOfficerId, categoryId, mergedIntoId, isSpam } =
        req.body ?? {};

      const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
        | {
            id: number;
            code: string;
            area_id: number;
            category_id: number;
            reporter_id: number;
            status: ReportStatus;
            ai_flagged: number;
          }
        | undefined;

      if (!report) {
        res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
        return;
      }
      if (user.role === 'LEADER' && report.area_id !== user.area_id) {
        res.status(403).json({ error: 'Tổ trưởng chỉ xử lý phản ánh thuộc khu vực mình quản lý.' });
        return;
      }

      const now = new Date().toISOString();

      if (action === 'KEEP_FLAGGED') {
        if (report.status !== 'MOI_GUI') {
          res.status(400).json({ error: 'Chỉ duyệt ảnh AI gắn cờ ở trạng thái Mới gửi.' });
          return;
        }
        db.prepare('UPDATE reports SET ai_flagged = 0, updated_at = ? WHERE id = ?').run(now, id);
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'AI_KEEP',
          fromStatus: 'MOI_GUI',
          toStatus: 'MOI_GUI',
          note: typeof note === 'string' && note.trim() ? note.trim() : 'Tổ trưởng xác nhận nội dung/ảnh hợp lệ, giữ lại xử lý.',
        });
      } else if (action === 'REQUEST_SUPPLEMENT') {
        if (report.status !== 'MOI_GUI') {
          res.status(400).json({ error: 'Chỉ yêu cầu bổ sung khi phản ánh đang ở Mới gửi.' });
          return;
        }
        const msg = typeof note === 'string' ? note.trim() : '';
        if (!msg) {
          res.status(400).json({ error: 'Bắt buộc ghi rõ thông tin cần người dân bổ sung.' });
          return;
        }
        db.prepare('UPDATE reports SET needs_supplement = 1, updated_at = ? WHERE id = ?').run(now, id);
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'SUPPLEMENT_REQUEST',
          fromStatus: 'MOI_GUI',
          toStatus: 'MOI_GUI',
          note: msg,
        });
        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Yêu cầu bổ sung phản ánh ${report.code}`,
          message: msg,
          type: 'SUPPLEMENT_REQUEST',
        });
      } else if (action === 'VERIFY_ASSIGN') {
        if (report.status !== 'MOI_GUI' && report.status !== 'DA_TIEP_NHAN') {
          res.status(400).json({ error: 'Chỉ xác minh và giao việc từ Mới gửi hoặc Đã tiếp nhận.' });
          return;
        }
        const officer = db
          .prepare(`SELECT id, full_name, role, status FROM users WHERE id = ? AND role = 'OFFICER' AND status = 'ACTIVE'`)
          .get(Number(assignedOfficerId)) as { id: number; full_name: string } | undefined;
        if (!officer) {
          res.status(400).json({ error: 'Vui lòng chọn cán bộ xử lý hợp lệ.' });
          return;
        }

        const nextCatId = categoryId ? Number(categoryId) : report.category_id;
        const cat = db
          .prepare('SELECT id, sla_days, is_sensitive FROM categories WHERE id = ?')
          .get(nextCatId) as { id: number; sla_days: number; is_sensitive: number } | undefined;
        if (!cat) {
          res.status(400).json({ error: 'Lĩnh vực không hợp lệ.' });
          return;
        }

        const slaDeadline = new Date(Date.now() + cat.sla_days * 24 * 60 * 60 * 1000).toISOString();
        db.prepare(
          `UPDATE reports
           SET status = 'DA_TIEP_NHAN',
               category_id = ?,
               is_sensitive = ?,
               assigned_officer_id = ?,
               needs_supplement = 0,
               ai_flagged = 0,
               accepted_at = COALESCE(accepted_at, ?),
               sla_deadline_at = COALESCE(sla_deadline_at, ?),
               updated_at = ?
           WHERE id = ?`,
        ).run(cat.id, cat.is_sensitive, officer.id, now, slaDeadline, now, id);

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'VERIFY_ASSIGN',
          fromStatus: report.status,
          toStatus: 'DA_TIEP_NHAN',
          note:
            typeof note === 'string' && note.trim()
              ? note.trim()
              : `Xác minh đúng, giao cho ${officer.full_name} (SLA ${cat.sla_days} ngày).`,
        });

        createNotification(db, {
          userId: officer.id,
          reportId: id,
          title: `Bạn được giao phản ánh ${report.code}`,
          message: `Hạn xử lý SLA: ${new Date(slaDeadline).toLocaleString('vi-VN')}`,
          type: 'ASSIGN',
        });
        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Phản ánh ${report.code} đã được tiếp nhận`,
          message: `Tổ trưởng đã xác minh và chuyển cán bộ ${officer.full_name} xử lý.`,
          type: 'STATUS_CHANGE',
        });
      } else if (action === 'REJECT') {
        if (report.status !== 'MOI_GUI') {
          res.status(400).json({ error: 'Chỉ từ chối phản ánh ở trạng thái Mới gửi.' });
          return;
        }
        const reasonText = typeof reason === 'string' ? reason.trim() : '';
        if (!reasonText) {
          res.status(400).json({ error: 'Bắt buộc nhập lý do từ chối.' });
          return;
        }
        const reasonType = isSpam ? 'SPAM' : 'REJECTED';
        db.prepare(
          `UPDATE reports
           SET status = 'DA_DONG', close_reason_type = ?, close_reason = ?, closed_at = ?, updated_at = ?
           WHERE id = ?`,
        ).run(reasonType, reasonText, now, now, id);

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: isSpam ? 'DISMISS_SPAM' : 'REJECT',
          fromStatus: 'MOI_GUI',
          toStatus: 'DA_DONG',
          note: reasonText,
        });
        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Phản ánh ${report.code} đã đóng (${isSpam ? 'Spam' : 'Từ chối'})`,
          message: `Lý do: ${reasonText}`,
          type: 'REJECTED',
        });
      } else if (action === 'MERGE') {
        if (report.status !== 'MOI_GUI') {
          res.status(400).json({ error: 'Chỉ gộp phản ánh trùng ở trạng thái Mới gửi.' });
          return;
        }
        const targetId = Number(mergedIntoId);
        const reasonText = typeof reason === 'string' ? reason.trim() : '';
        if (!targetId || targetId === id || !reasonText) {
          res.status(400).json({ error: 'Vui lòng chọn phản ánh gốc và nhập lý do gộp trùng.' });
          return;
        }
        const target = db.prepare('SELECT id, code FROM reports WHERE id = ?').get(targetId) as
          | { id: number; code: string }
          | undefined;
        if (!target) {
          res.status(404).json({ error: 'Không tìm thấy phản ánh gốc để gộp.' });
          return;
        }

        db.prepare(
          `UPDATE reports
           SET status = 'DA_DONG', close_reason_type = 'DUPLICATE', close_reason = ?,
               merged_into_id = ?, closed_at = ?, updated_at = ?
           WHERE id = ?`,
        ).run(`Gộp trùng vào ${target.code}: ${reasonText}`, target.id, now, now, id);
        db.prepare('UPDATE reports SET me_too_count = me_too_count + 1 WHERE id = ?').run(target.id);

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'MERGE',
          fromStatus: 'MOI_GUI',
          toStatus: 'DA_DONG',
          note: `Gộp trùng vào ${target.code}: ${reasonText}`,
        });
        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Phản ánh ${report.code} được gộp vào ${target.code}`,
          message: reasonText,
          type: 'MERGED',
        });
      } else {
        res.status(400).json({ error: 'Hành động Tổ trưởng không hợp lệ.' });
        return;
      }

      writeAuditLog(db, {
        userId: user.id,
        action: `LEADER_${action}`,
        entityType: 'REPORT',
        entityId: id,
        ipAddress: req.ip,
      });

      const updated = db
        .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
        .get(id) as unknown as JoinedReportRow;
      res.json({ report: sanitizeReportForViewer(updated, user, getVotedIds(db, user.id)) });
    },
  );

  // Officer actions: ACCEPT | REJECT | UPDATE_PROGRESS | COMPLETE
  router.post(
    '/:id/officer-action',
    requireAuth,
    requireRole('OFFICER', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const user = req.user!;
      const { action, note, reason, afterImages, afterLatitude, afterLongitude } = req.body ?? {};

      const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
        | {
            id: number;
            code: string;
            area_id: number;
            reporter_id: number;
            status: ReportStatus;
            assigned_officer_id: number | null;
            latitude: number;
            longitude: number;
          }
        | undefined;

      if (!report) {
        res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
        return;
      }
      if (user.role === 'OFFICER' && report.assigned_officer_id !== user.id) {
        res.status(403).json({ error: 'Bạn không phải cán bộ được giao xử lý phản ánh này.' });
        return;
      }

      const now = new Date().toISOString();

      if (action === 'ACCEPT') {
        if (report.status !== 'DA_TIEP_NHAN') {
          res.status(400).json({ error: 'Chỉ nhận việc khi phản ánh ở trạng thái Đã tiếp nhận.' });
          return;
        }
        db.prepare(`UPDATE reports SET status = 'DANG_XU_LY', updated_at = ? WHERE id = ?`).run(
          now,
          id,
        );
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'OFFICER_ACCEPT',
          fromStatus: 'DA_TIEP_NHAN',
          toStatus: 'DANG_XU_LY',
          note: typeof note === 'string' && note.trim() ? note.trim() : 'Cán bộ đã nhận việc và đang tiến hành xử lý.',
        });
        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Phản ánh ${report.code} đang được xử lý`,
          message: 'Cán bộ phụ trách đã tiếp nhận hiện trường.',
          type: 'STATUS_CHANGE',
        });
      } else if (action === 'REJECT') {
        if (report.status !== 'DA_TIEP_NHAN') {
          res.status(400).json({ error: 'Chỉ từ chối nhận việc khi chưa bắt đầu Đang xử lý.' });
          return;
        }
        const reasonText = typeof reason === 'string' ? reason.trim() : '';
        if (!reasonText) {
          res.status(400).json({ error: 'Bắt buộc ghi lý do từ chối nhận việc.' });
          return;
        }
        db.prepare(
          `UPDATE reports SET assigned_officer_id = NULL, updated_at = ? WHERE id = ?`,
        ).run(now, id);
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'OFFICER_REJECT',
          fromStatus: 'DA_TIEP_NHAN',
          toStatus: 'DA_TIEP_NHAN',
          note: reasonText,
        });
        notifyRoleUsers(db, {
          role: 'LEADER',
          areaId: report.area_id,
          reportId: id,
          title: `Cán bộ trả lại việc ${report.code}`,
          message: `Lý do: ${reasonText}. Vui lòng phân công lại.`,
          type: 'OFFICER_REJECT',
        });
      } else if (action === 'UPDATE_PROGRESS') {
        if (report.status !== 'DANG_XU_LY') {
          res.status(400).json({ error: 'Chỉ cập nhật tiến độ khi đang ở trạng thái Đang xử lý.' });
          return;
        }
        const msg = typeof note === 'string' ? note.trim() : '';
        if (!msg) {
          res.status(400).json({ error: 'Vui lòng nhập nội dung cập nhật tiến độ.' });
          return;
        }
        db.prepare('UPDATE reports SET updated_at = ? WHERE id = ?').run(now, id);
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'PROGRESS_UPDATE',
          fromStatus: 'DANG_XU_LY',
          toStatus: 'DANG_XU_LY',
          note: msg,
        });
      } else if (action === 'COMPLETE') {
        if (report.status !== 'DANG_XU_LY') {
          res.status(400).json({ error: 'Chỉ đánh dấu hoàn thành từ trạng thái Đang xử lý.' });
          return;
        }
        if (!Array.isArray(afterImages) || afterImages.length === 0) {
          res.status(400).json({ error: 'Bắt buộc đính kèm ít nhất 1 ảnh sau xử lý.' });
          return;
        }
        if (!isValidCoordinates(afterLatitude, afterLongitude)) {
          res.status(400).json({ error: 'Vui lòng cung cấp tọa độ GPS hợp lệ của ảnh sau xử lý.' });
          return;
        }

        const distance = haversineMeters(
          report.latitude,
          report.longitude,
          afterLatitude,
          afterLongitude,
        );
        const maxDist = getConfigNumber(db, 'gps_max_distance_meters', 200);
        if (distance > maxDist) {
          res.status(400).json({
            error: `Vị trí ảnh sau xử lý cách hiện trường ban đầu ${distance}m, vượt quá giới hạn cho phép (${maxDist}m). Vui lòng chụp lại đúng hiện trường.`,
            distanceMeters: distance,
            maxDistanceMeters: maxDist,
          });
          return;
        }

        const cleanAfterImages = afterImages.map(String).slice(0, 5);
        db.prepare(
          `UPDATE reports
           SET status = 'HOAN_THANH',
               after_images_json = ?,
               after_latitude = ?,
               after_longitude = ?,
               gps_distance_meters = ?,
               completed_at = ?,
               supervisor_approved = 0,
               updated_at = ?
           WHERE id = ?`,
        ).run(
          JSON.stringify(cleanAfterImages),
          afterLatitude,
          afterLongitude,
          distance,
          now,
          now,
          id,
        );

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'COMPLETE',
          fromStatus: 'DANG_XU_LY',
          toStatus: 'HOAN_THANH',
          note:
            typeof note === 'string' && note.trim()
              ? `${note.trim()} (GPS khớp cách ${distance}m)`
              : `Đã hoàn thành xử lý kèm ảnh nghiệm thu (cách vị trí gốc ${distance}m).`,
          metadata: { gpsDistanceMeters: distance },
        });

        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `Phản ánh ${report.code} đã hoàn thành`,
          message: 'Đã có ảnh sau xử lý, mời bạn kiểm tra và đánh giá kết quả.',
          type: 'COMPLETED',
        });
        notifyRoleUsers(db, {
          role: 'SUPERVISOR',
          reportId: id,
          title: `Phản ánh ${report.code} chờ GSV kiểm tra`,
          message: `Cán bộ đã hoàn thành (khoảng cách GPS: ${distance}m).`,
          type: 'COMPLETED',
        });
      } else {
        res.status(400).json({ error: 'Hành động cán bộ không hợp lệ.' });
        return;
      }

      const updated = db
        .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
        .get(id) as unknown as JoinedReportRow;
      res.json({ report: sanitizeReportForViewer(updated, user, getVotedIds(db, user.id)) });
    },
  );

  // Supervisor actions: APPROVE | REJECT | REMIND_SLA | REASSIGN
  router.post(
    '/:id/supervisor-action',
    requireAuth,
    requireRole('SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const id = Number(req.params.id);
      const user = req.user!;
      const { action, reason, note, assignedOfficerId, closeIfApproved } = req.body ?? {};

      const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
        | {
            id: number;
            code: string;
            area_id: number;
            category_id: number;
            reporter_id: number;
            assigned_officer_id: number | null;
            status: ReportStatus;
            rating: number | null;
          }
        | undefined;

      if (!report) {
        res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
        return;
      }

      const now = new Date().toISOString();

      if (action === 'APPROVE') {
        if (report.status !== 'HOAN_THANH') {
          res.status(400).json({ error: 'Chỉ duyệt kết quả khi phản ánh ở trạng thái Hoàn thành.' });
          return;
        }
        const shouldClose = Boolean(closeIfApproved) || report.rating != null;
        if (shouldClose) {
          db.prepare(
            `UPDATE reports
             SET supervisor_approved = 1, status = 'DA_DONG', close_reason_type = 'NORMAL',
                 close_reason = 'Giám sát viên đã kiểm tra đạt chuẩn.', closed_at = ?, updated_at = ?
             WHERE id = ?`,
          ).run(now, now, id);
        } else {
          db.prepare(
            `UPDATE reports SET supervisor_approved = 1, updated_at = ? WHERE id = ?`,
          ).run(now, id);
        }

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'SUPERVISOR_APPROVE',
          fromStatus: 'HOAN_THANH',
          toStatus: shouldClose ? 'DA_DONG' : 'HOAN_THANH',
          note:
            typeof note === 'string' && note.trim()
              ? note.trim()
              : 'Giám sát viên kiểm tra kết quả đạt yêu cầu.',
        });

        createNotification(db, {
          userId: report.reporter_id,
          reportId: id,
          title: `GSV đã duyệt kết quả ${report.code}`,
          message: shouldClose
            ? 'Phản ánh đã hoàn tất và đóng.'
            : 'Mời bạn xác nhận và đánh giá mức độ hài lòng.',
          type: 'APPROVED',
        });
      } else if (action === 'REJECT') {
        if (report.status !== 'HOAN_THANH') {
          res.status(400).json({ error: 'Chỉ yêu cầu làm lại khi phản ánh ở trạng thái Hoàn thành.' });
          return;
        }
        const reasonText = typeof reason === 'string' ? reason.trim() : '';
        if (!reasonText) {
          res.status(400).json({ error: 'Bắt buộc ghi lý do kiểm tra không đạt.' });
          return;
        }
        db.prepare(
          `UPDATE reports
           SET status = 'DANG_XU_LY', supervisor_approved = 0, updated_at = ?
           WHERE id = ?`,
        ).run(now, id);

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'SUPERVISOR_REJECT',
          fromStatus: 'HOAN_THANH',
          toStatus: 'DANG_XU_LY',
          note: reasonText,
        });

        if (report.assigned_officer_id) {
          createNotification(db, {
            userId: report.assigned_officer_id,
            reportId: id,
            title: `GSV yêu cầu xử lý lại ${report.code}`,
            message: `Lý do không đạt: ${reasonText}`,
            type: 'SUPERVISOR_REJECT',
          });
        }
      } else if (action === 'REMIND_SLA') {
        if (!['DA_TIEP_NHAN', 'DANG_XU_LY', 'MO_LAI'].includes(report.status)) {
          res.status(400).json({ error: 'Chỉ nhắc hạn SLA khi phản ánh đang trong quá trình xử lý.' });
          return;
        }
        const msg =
          typeof note === 'string' && note.trim()
            ? note.trim()
            : `GSV nhắc nhở khẩn trương xử lý phản ánh ${report.code} do quá hạn SLA.`;
        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'SLA_REMIND',
          fromStatus: report.status,
          toStatus: report.status,
          note: msg,
        });
        if (report.assigned_officer_id) {
          createNotification(db, {
            userId: report.assigned_officer_id,
            reportId: id,
            title: `Nhắc quá hạn SLA: ${report.code}`,
            message: msg,
            type: 'SLA_WARNING',
          });
        }
        notifyRoleUsers(db, {
          role: 'LEADER',
          areaId: report.area_id,
          reportId: id,
          title: `Cảnh báo quá hạn SLA: ${report.code}`,
          message: msg,
          type: 'SLA_WARNING',
        });
      } else if (action === 'REASSIGN') {
        if (!['MO_LAI', 'DA_TIEP_NHAN', 'DANG_XU_LY'].includes(report.status)) {
          res.status(400).json({ error: 'Không thể phân công lại ở trạng thái hiện tại.' });
          return;
        }
        const officer = db
          .prepare(`SELECT id, full_name FROM users WHERE id = ? AND role = 'OFFICER' AND status = 'ACTIVE'`)
          .get(Number(assignedOfficerId)) as { id: number; full_name: string } | undefined;
        if (!officer) {
          res.status(400).json({ error: 'Vui lòng chọn cán bộ xử lý hợp lệ.' });
          return;
        }
        const cat = db
          .prepare('SELECT sla_days FROM categories WHERE id = ?')
          .get(report.category_id) as { sla_days: number };
        const newDeadline = new Date(Date.now() + cat.sla_days * 24 * 60 * 60 * 1000).toISOString();

        db.prepare(
          `UPDATE reports
           SET status = 'DANG_XU_LY', assigned_officer_id = ?, sla_deadline_at = ?,
               supervisor_approved = 0, closed_at = NULL, updated_at = ?
           WHERE id = ?`,
        ).run(officer.id, newDeadline, now, id);

        addHistory(db, {
          reportId: id,
          actorId: user.id,
          actorRole: user.role,
          action: 'SUPERVISOR_REASSIGN',
          fromStatus: report.status,
          toStatus: 'DANG_XU_LY',
          note:
            typeof note === 'string' && note.trim()
              ? note.trim()
              : `GSV phân công lại cho ${officer.full_name}.`,
        });

        createNotification(db, {
          userId: officer.id,
          reportId: id,
          title: `GSV phân công lại ${report.code}`,
          message: `Bạn được GSV giao xử lý phản ánh ${report.code}.`,
          type: 'ASSIGN',
        });
      } else {
        res.status(400).json({ error: 'Hành động Giám sát viên không hợp lệ.' });
        return;
      }

      const updated = db
        .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
        .get(id) as unknown as JoinedReportRow;
      res.json({ report: sanitizeReportForViewer(updated, user, getVotedIds(db, user.id)) });
    },
  );

  // Citizen confirms completion and rates 1..5 stars -> DA_DONG
  router.post('/:id/rate', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { rating, comment } = req.body ?? {};
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
      | {
          id: number;
          code: string;
          reporter_id: number;
          status: ReportStatus;
        }
      | undefined;

    if (!report) {
      res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
      return;
    }
    if (report.reporter_id !== req.user!.id) {
      res.status(403).json({ error: 'Chỉ người gửi phản ánh mới được đánh giá kết quả.' });
      return;
    }
    if (report.status !== 'HOAN_THANH') {
      res.status(400).json({ error: 'Chỉ đánh giá khi phản ánh ở trạng thái Hoàn thành.' });
      return;
    }

    const score = Number(rating);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      res.status(400).json({ error: 'Số sao đánh giá phải từ 1 đến 5.' });
      return;
    }

    const now = new Date().toISOString();
    const commentText = typeof comment === 'string' ? comment.trim() : '';

    db.prepare(
      `UPDATE reports
       SET status = 'DA_DONG', close_reason_type = 'NORMAL',
           close_reason = 'Người dân xác nhận và đánh giá kết quả.',
           rating = ?, rating_comment = ?, closed_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(score, commentText || null, now, now, id);

    addHistory(db, {
      reportId: id,
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CITIZEN_RATE',
      fromStatus: 'HOAN_THANH',
      toStatus: 'DA_DONG',
      note: `Đánh giá ${score}/5 sao${commentText ? `: ${commentText}` : ''}`,
    });

    const updated = db
      .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
      .get(id) as unknown as JoinedReportRow;
    res.json({ report: sanitizeReportForViewer(updated, req.user, getVotedIds(db, req.user!.id)) });
  });

  // Citizen reopens closed report -> MO_LAI (enforces max_reopen_count)
  router.post('/:id/reopen', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { reason } = req.body ?? {};
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
      | {
          id: number;
          code: string;
          reporter_id: number;
          status: ReportStatus;
          close_reason_type: string | null;
          reopen_count: number;
        }
      | undefined;

    if (!report) {
      res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
      return;
    }
    if (report.reporter_id !== req.user!.id) {
      res.status(403).json({ error: 'Chỉ người gửi phản ánh mới được mở lại.' });
      return;
    }
    if (report.status !== 'DA_DONG') {
      res.status(400).json({ error: 'Chỉ có thể mở lại phản ánh đang ở trạng thái Đã đóng.' });
      return;
    }
    if (report.close_reason_type && !['NORMAL', 'AUTO_TIMEOUT'].includes(report.close_reason_type)) {
      res.status(400).json({
        error: 'Không thể mở lại phản ánh đã đóng do bị từ chối, spam hoặc gộp trùng.',
      });
      return;
    }

    const maxReopen = getConfigNumber(db, 'max_reopen_count', 2);
    if (report.reopen_count >= maxReopen) {
      res.status(400).json({
        error: `Phản ánh đã đạt giới hạn mở lại tối đa (${maxReopen} lần).`,
      });
      return;
    }

    const reasonText = typeof reason === 'string' ? reason.trim() : '';
    if (!reasonText) {
      res.status(400).json({ error: 'Bắt buộc nhập lý do mở lại phản ánh.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE reports
       SET status = 'MO_LAI', reopen_count = reopen_count + 1, supervisor_approved = 0,
           closed_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(now, id);

    addHistory(db, {
      reportId: id,
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'REOPEN',
      fromStatus: 'DA_DONG',
      toStatus: 'MO_LAI',
      note: reasonText,
    });

    notifyRoleUsers(db, {
      role: 'SUPERVISOR',
      reportId: id,
      title: `Phản ánh ${report.code} bị mở lại`,
      message: `Lý do: ${reasonText}`,
      type: 'REOPEN',
    });

    const updated = db
      .prepare(`${REPORT_SELECT_SQL} WHERE r.id = ?`)
      .get(id) as unknown as JoinedReportRow;
    res.json({ report: sanitizeReportForViewer(updated, req.user, getVotedIds(db, req.user!.id)) });
  });

  return router;
}
