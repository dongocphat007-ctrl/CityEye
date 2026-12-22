import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, type AuthedRequest } from '../utils/auth.js';
import {
  REPORT_SELECT_SQL,
  canViewReport,
  sanitizeReportForViewer,
  type JoinedReportRow,
} from '../services/reportPolicy.js';

function getSeasonFromMonth(monthIndexZeroBased: number): string {
  if (monthIndexZeroBased >= 1 && monthIndexZeroBased <= 3) return 'Mùa Xuân (T2-T4)';
  if (monthIndexZeroBased >= 4 && monthIndexZeroBased <= 6) return 'Mùa Hạ (T5-T7)';
  if (monthIndexZeroBased >= 7 && monthIndexZeroBased <= 9) return 'Mùa Thu (T8-T10)';
  return 'Mùa Đông (T11-T1)';
}

function resolvePeriodStartIso(period?: string): string | null {
  const now = Date.now();
  if (period === 'week') return new Date(now - 7 * 24 * 3600 * 1000).toISOString();
  if (period === 'month') return new Date(now - 30 * 24 * 3600 * 1000).toISOString();
  if (period === 'quarter') return new Date(now - 90 * 24 * 3600 * 1000).toISOString();
  return null;
}

function urgencyRank(u: string): number {
  switch (u) {
    case 'CRITICAL':
      return 4;
    case 'HIGH':
      return 3;
    case 'MEDIUM':
      return 2;
    default:
      return 1;
  }
}

export function createAnalyticsRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth, requireRole } = createAuthMiddleware(db);

  // [T10.4] Public statistics endpoint (no login required, strictly excludes sensitive reports & identities)
  router.get('/public', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT r.id, r.status, r.accepted_at, r.completed_at, r.rating, r.created_at,
                c.name AS category_name, c.color AS category_color,
                a.name AS area_name
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN areas a ON a.id = r.area_id
         WHERE r.is_sensitive = 0 AND c.is_sensitive = 0
         ORDER BY r.created_at DESC`,
      )
      .all() as {
      id: number;
      status: string;
      accepted_at: string | null;
      completed_at: string | null;
      rating: number | null;
      created_at: string;
      category_name: string;
      category_color: string;
      area_name: string;
    }[];

    const byStatus: Record<string, number> = {
      MOI_GUI: 0,
      DA_TIEP_NHAN: 0,
      DANG_XU_LY: 0,
      HOAN_THANH: 0,
      DA_DONG: 0,
      MO_LAI: 0,
    };
    const byCategoryMap = new Map<string, { name: string; color: string; count: number }>();
    const byAreaMap = new Map<
      string,
      { name: string; count: number; resolved: number; ratingSum: number; ratingCount: number }
    >();
    const byMonthMap = new Map<string, number>();

    let totalResolved = 0;
    let totalResolutionHours = 0;
    let resolvedWithTime = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const r of rows) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      const isResolved = r.status === 'HOAN_THANH' || r.status === 'DA_DONG';
      if (isResolved) totalResolved += 1;

      const catEntry = byCategoryMap.get(r.category_name) ?? {
        name: r.category_name,
        color: r.category_color,
        count: 0,
      };
      catEntry.count += 1;
      byCategoryMap.set(r.category_name, catEntry);

      const areaEntry = byAreaMap.get(r.area_name) ?? {
        name: r.area_name,
        count: 0,
        resolved: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      areaEntry.count += 1;
      if (isResolved) areaEntry.resolved += 1;
      if (typeof r.rating === 'number') {
        areaEntry.ratingSum += r.rating;
        areaEntry.ratingCount += 1;
        ratingSum += r.rating;
        ratingCount += 1;
      }
      byAreaMap.set(r.area_name, areaEntry);

      const month = r.created_at.slice(0, 7);
      byMonthMap.set(month, (byMonthMap.get(month) ?? 0) + 1);

      if (r.accepted_at && r.completed_at) {
        const hrs =
          (new Date(r.completed_at).getTime() - new Date(r.accepted_at).getTime()) / (1000 * 60 * 60);
        if (hrs >= 0) {
          totalResolutionHours += hrs;
          resolvedWithTime += 1;
        }
      }
    }

    res.json({
      totalPublicReports: rows.length,
      totalResolved,
      resolutionRate: rows.length > 0 ? Math.round((totalResolved / rows.length) * 100) : 0,
      avgResolutionHours:
        resolvedWithTime > 0 ? Number((totalResolutionHours / resolvedWithTime).toFixed(1)) : 0,
      avgRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
      ratingCount,
      byStatus,
      byCategory: Array.from(byCategoryMap.values()).sort((a, b) => b.count - a.count),
      byArea: Array.from(byAreaMap.values()).map((a) => ({
        name: a.name,
        count: a.count,
        resolved: a.resolved,
        resolutionRate: a.count > 0 ? Math.round((a.resolved / a.count) * 100) : 0,
        avgRating: a.ratingCount > 0 ? Number((a.ratingSum / a.ratingCount).toFixed(2)) : null,
      })),
      byMonth: Array.from(byMonthMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, count]) => ({ month, count })),
      privacyNote:
        'Dữ liệu thống kê công khai đã tự động loại trừ toàn bộ phản ánh nhóm nhạy cảm và thông tin định danh người gửi.',
    });
  });

  router.get(
    '/summary',
    requireAuth,
    requireRole('LEADER', 'SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const user = req.user!;
      const areaIdFilter = req.query.areaId ? Number(req.query.areaId) : null;
      const categoryIdFilter = req.query.categoryId ? Number(req.query.categoryId) : null;
      const fromDateFilter = typeof req.query.fromDate === 'string' && req.query.fromDate ? req.query.fromDate : null;
      const toDateFilter = typeof req.query.toDate === 'string' && req.query.toDate ? req.query.toDate : null;
      const periodFilter = typeof req.query.period === 'string' ? req.query.period : undefined;
      const periodStartIso = resolvePeriodStartIso(periodFilter);

      const rows = (
        db.prepare(`${REPORT_SELECT_SQL} ORDER BY r.created_at DESC`).all() as unknown as JoinedReportRow[]
      ).filter((r) => canViewReport(user, r));

      let reports = rows.map((r) => sanitizeReportForViewer(r, user));

      if (areaIdFilter) reports = reports.filter((r) => r.areaId === areaIdFilter);
      if (categoryIdFilter) reports = reports.filter((r) => r.categoryId === categoryIdFilter);
      if (periodStartIso) {
        const minMs = new Date(periodStartIso).getTime();
        reports = reports.filter((r) => new Date(r.createdAt).getTime() >= minMs);
      }
      if (fromDateFilter) {
        const fromMs = new Date(fromDateFilter).getTime();
        if (Number.isFinite(fromMs)) {
          reports = reports.filter((r) => new Date(r.createdAt).getTime() >= fromMs);
        }
      }
      if (toDateFilter) {
        const toMs = new Date(toDateFilter).getTime() + 86400000;
        if (Number.isFinite(toMs)) {
          reports = reports.filter((r) => new Date(r.createdAt).getTime() <= toMs);
        }
      }

      const byStatus: Record<string, number> = {
        MOI_GUI: 0,
        DA_TIEP_NHAN: 0,
        DANG_XU_LY: 0,
        HOAN_THANH: 0,
        DA_DONG: 0,
        MO_LAI: 0,
      };
      const byCategoryMap = new Map<string, { name: string; color: string; count: number }>();
      const byAreaMap = new Map<string, { name: string; count: number; completed: number }>();
      const byMonthMap = new Map<string, number>();
      const byHourCounts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
      const bySeasonMap = new Map<string, number>([
        ['Mùa Xuân (T2-T4)', 0],
        ['Mùa Hạ (T5-T7)', 0],
        ['Mùa Thu (T8-T10)', 0],
        ['Mùa Đông (T11-T1)', 0],
      ]);

      let overdueCount = 0;
      let aiFlaggedCount = 0;
      let totalResolutionHours = 0;
      let resolvedCount = 0;
      let ratingSum = 0;
      let ratingCount = 0;

      for (const r of reports) {
        byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
        if (r.isOverdue) overdueCount += 1;
        if (r.aiFlagged) aiFlaggedCount += 1;

        const catEntry = byCategoryMap.get(r.categoryName) ?? {
          name: r.categoryName,
          color: r.categoryColor,
          count: 0,
        };
        catEntry.count += 1;
        byCategoryMap.set(r.categoryName, catEntry);

        const areaEntry = byAreaMap.get(r.areaName) ?? {
          name: r.areaName,
          count: 0,
          completed: 0,
        };
        areaEntry.count += 1;
        if (r.status === 'HOAN_THANH' || r.status === 'DA_DONG') {
          areaEntry.completed += 1;
        }
        byAreaMap.set(r.areaName, areaEntry);

        const createdDate = new Date(r.createdAt);
        const month = r.createdAt.slice(0, 7);
        byMonthMap.set(month, (byMonthMap.get(month) ?? 0) + 1);
        if (!Number.isNaN(createdDate.getTime())) {
          byHourCounts[createdDate.getHours()].count += 1;
          const season = getSeasonFromMonth(createdDate.getMonth());
          bySeasonMap.set(season, (bySeasonMap.get(season) ?? 0) + 1);
        }

        if (r.acceptedAt && r.completedAt) {
          const hrs =
            (new Date(r.completedAt).getTime() - new Date(r.acceptedAt).getTime()) /
            (1000 * 60 * 60);
          if (hrs >= 0) {
            totalResolutionHours += hrs;
            resolvedCount += 1;
          }
        }

        if (typeof r.rating === 'number') {
          ratingSum += r.rating;
          ratingCount += 1;
        }
      }

      const officerRatingsMap = new Map<
        string,
        {
          officerName: string;
          handled: number;
          completed: number;
          onTime: number;
          ratingSum: number;
          ratingCount: number;
        }
      >();
      for (const r of reports) {
        if (!r.assignedOfficerName) continue;
        const entry = officerRatingsMap.get(r.assignedOfficerName) ?? {
          officerName: r.assignedOfficerName,
          handled: 0,
          completed: 0,
          onTime: 0,
          ratingSum: 0,
          ratingCount: 0,
        };
        entry.handled += 1;
        if (r.status === 'HOAN_THANH' || r.status === 'DA_DONG') {
          entry.completed += 1;
          const finishedAt = r.completedAt ?? r.closedAt;
          if (!r.slaDeadlineAt || !finishedAt || new Date(finishedAt).getTime() <= new Date(r.slaDeadlineAt).getTime()) {
            entry.onTime += 1;
          }
        }
        if (typeof r.rating === 'number') {
          entry.ratingSum += r.rating;
          entry.ratingCount += 1;
        }
        officerRatingsMap.set(r.assignedOfficerName, entry);
      }

      const overdueReports = reports
        .filter((r) => r.isOverdue)
        .sort((a, b) => urgencyRank(b.urgency) - urgencyRank(a.urgency));

      res.json({
        totalReports: reports.length,
        overdueCount,
        aiFlaggedCount,
        avgResolutionHours:
          resolvedCount > 0 ? Number((totalResolutionHours / resolvedCount).toFixed(1)) : 0,
        avgRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
        ratingCount,
        byStatus,
        byCategory: Array.from(byCategoryMap.values()),
        byArea: Array.from(byAreaMap.values()),
        byMonth: Array.from(byMonthMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([month, count]) => ({ month, count })),
        byHour: byHourCounts,
        bySeason: Array.from(bySeasonMap.entries()).map(([season, count]) => ({ season, count })),
        officerStats: Array.from(officerRatingsMap.values()).map((o) => ({
          officerName: o.officerName,
          handled: o.handled,
          completed: o.completed,
          onTime: o.onTime,
          onTimeRate: o.completed > 0 ? Math.round((o.onTime / o.completed) * 100) : null,
          avgRating: o.ratingCount > 0 ? Number((o.ratingSum / o.ratingCount).toFixed(2)) : null,
        })),
        overdueReports,
        heatmapPoints: reports.map((r) => ({
          id: r.id,
          code: r.code,
          latitude: r.latitude,
          longitude: r.longitude,
          weight: 1 + r.meTooCount,
          categoryColor: r.categoryColor,
        })),
      });
    },
  );

  // [T11.3] AI weekly summary for a neighborhood / area
  router.post(
    '/ai-weekly-summary',
    requireAuth,
    requireRole('LEADER', 'SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const user = req.user!;
      const areaId = req.body?.areaId ? Number(req.body.areaId) : null;
      const days = Math.min(30, Math.max(1, Number(req.body?.days) || 7));
      const sinceMs = Date.now() - days * 24 * 3600 * 1000;

      const rows = (
        db.prepare(`${REPORT_SELECT_SQL} ORDER BY r.created_at DESC`).all() as unknown as JoinedReportRow[]
      ).filter((r) => canViewReport(user, r));

      let reports = rows.map((r) => sanitizeReportForViewer(r, user));
      if (areaId) reports = reports.filter((r) => r.areaId === areaId);

      // Focus on reports within requested window; if none, summarize all available reports for demo clarity
      const inWindow = reports.filter((r) => new Date(r.createdAt).getTime() >= sinceMs);
      const targetReports = inWindow.length > 0 ? inWindow : reports;
      const usedFallbackWindow = inWindow.length === 0 && reports.length > 0;

      const areaName = areaId
        ? (db.prepare('SELECT name FROM areas WHERE id = ?').get(areaId) as { name: string } | undefined)?.name ?? `Khu vực #${areaId}`
        : 'Toàn Phường Bến Nghé';

      const total = targetReports.length;
      const completed = targetReports.filter((r) => r.status === 'HOAN_THANH' || r.status === 'DA_DONG').length;
      const overdue = targetReports.filter((r) => r.isOverdue).length;
      const pending = targetReports.filter((r) => r.status === 'MOI_GUI' || r.status === 'DA_TIEP_NHAN').length;
      const flagged = targetReports.filter((r) => r.aiFlagged).length;

      const catCount = new Map<string, number>();
      for (const r of targetReports) {
        catCount.set(r.categoryName, (catCount.get(r.categoryName) ?? 0) + 1);
      }
      const topCategories = Array.from(catCount.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, count]) => ({ name, count }));

      const topIssue = targetReports
        .slice()
        .sort((a, b) => urgencyRank(b.urgency) + b.meTooCount - (urgencyRank(a.urgency) + a.meTooCount))[0];

      const recommendations: string[] = [];
      if (overdue > 0) {
        recommendations.push(`Ưu tiên xử lý ngay ${overdue} phản ánh quá hạn SLA để tránh kéo dài bức xúc.`);
      }
      if (flagged > 0) {
        recommendations.push(`Rà soát ${flagged} phản ánh bị AI gắn cờ nghi trùng lặp hoặc nội dung bất thường.`);
      }
      if (topCategories[0]) {
        recommendations.push(`Tăng cường kiểm tra định kỳ lĩnh vực "${topCategories[0].name}" (${topCategories[0].count} ca nổi bật).`);
      }
      if (recommendations.length === 0) {
        recommendations.push('Tiếp tục duy trì tốc độ tiếp nhận và xác minh phản ánh đúng hạn.');
      }

      const summaryText =
        total === 0
          ? `Trong ${days} ngày gần đây tại ${areaName}, hệ thống chưa ghi nhận phản ánh mới nào.`
          : `${usedFallbackWindow ? `Tổng hợp trên toàn bộ ${total} phản ánh hiện có` : `Trong ${days} ngày qua, ghi nhận ${total} phản ánh`} tại ${areaName}: đã hoàn thành/đóng ${completed} ca (${Math.round((completed / total) * 100)}%), còn ${pending} ca chờ xử lý${overdue > 0 ? ` và ${overdue} ca quá hạn SLA` : ''}. Nhóm nổi bật nhất là ${topCategories.map((c) => `${c.name} (${c.count})`).join(', ')}.${topIssue ? ` Sự cố cần lưu ý hàng đầu: "${topIssue.title}" (${topIssue.code}).` : ''}`;

      res.json({
        areaName,
        periodDays: days,
        generatedAt: new Date().toISOString(),
        metrics: { total, completed, pending, overdue, flagged },
        topCategories,
        summaryText,
        recommendations,
      });
    },
  );

  router.get(
    '/export',
    requireAuth,
    requireRole('SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const user = req.user!;
      const areaIdFilter = req.query.areaId ? Number(req.query.areaId) : null;
      const categoryIdFilter = req.query.categoryId ? Number(req.query.categoryId) : null;
      const fromDateFilter = typeof req.query.fromDate === 'string' && req.query.fromDate ? req.query.fromDate : null;
      const toDateFilter = typeof req.query.toDate === 'string' && req.query.toDate ? req.query.toDate : null;
      const periodStartIso = resolvePeriodStartIso(typeof req.query.period === 'string' ? req.query.period : undefined);

      let rows = (
        db.prepare(`${REPORT_SELECT_SQL} ORDER BY r.created_at DESC`).all() as unknown as JoinedReportRow[]
      ).map((r) => sanitizeReportForViewer(r, user));

      if (areaIdFilter) rows = rows.filter((r) => r.areaId === areaIdFilter);
      if (categoryIdFilter) rows = rows.filter((r) => r.categoryId === categoryIdFilter);
      if (periodStartIso) {
        const minMs = new Date(periodStartIso).getTime();
        rows = rows.filter((r) => new Date(r.createdAt).getTime() >= minMs);
      }
      if (fromDateFilter) {
        const fromMs = new Date(fromDateFilter).getTime();
        if (Number.isFinite(fromMs)) rows = rows.filter((r) => new Date(r.createdAt).getTime() >= fromMs);
      }
      if (toDateFilter) {
        const toMs = new Date(toDateFilter).getTime() + 86400000;
        if (Number.isFinite(toMs)) rows = rows.filter((r) => new Date(r.createdAt).getTime() <= toMs);
      }

      const escapeCsv = (val: unknown) => {
        const s = String(val ?? '').replace(/"/g, '""');
        return `"${s}"`;
      };

      const header = [
        'Mã phản ánh',
        'Tiêu đề',
        'Lĩnh vực',
        'Khu vực',
        'Trạng thái',
        'Mức độ',
        'Người gửi',
        'Cán bộ xử lý',
        'Quá hạn SLA',
        'Đánh giá',
        'Ngày tạo',
      ].join(',');

      const lines = rows.map((r) =>
        [
          r.code,
          r.title,
          r.categoryName,
          r.areaName,
          r.status,
          r.urgency,
          r.reporterName,
          r.assignedOfficerName ?? '',
          r.isOverdue ? 'Có' : 'Không',
          r.rating ?? '',
          r.createdAt,
        ]
          .map(escapeCsv)
          .join(','),
      );

      const csv = `\uFEFF${header}\n${lines.join('\n')}`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="cityeye-reports.csv"');
      res.send(csv);
    },
  );

  return router;
}
