import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, type AuthedRequest } from '../utils/auth.js';
import {
  REPORT_SELECT_SQL,
  canViewReport,
  sanitizeReportForViewer,
  type JoinedReportRow,
} from '../services/reportPolicy.js';

export function createAnalyticsRouter(db: DatabaseSync): Router {
  const router = Router();
  const { requireAuth, requireRole } = createAuthMiddleware(db);

  router.get(
    '/summary',
    requireAuth,
    requireRole('LEADER', 'SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const user = req.user!;
      const rows = (
        db.prepare(`${REPORT_SELECT_SQL} ORDER BY r.created_at DESC`).all() as unknown as JoinedReportRow[]
      ).filter((r) => canViewReport(user, r));

      const reports = rows.map((r) => sanitizeReportForViewer(r, user));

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

        const month = r.createdAt.slice(0, 7);
        byMonthMap.set(month, (byMonthMap.get(month) ?? 0) + 1);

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
        { officerName: string; handled: number; ratingSum: number; ratingCount: number }
      >();
      for (const r of reports) {
        if (!r.assignedOfficerName) continue;
        const entry = officerRatingsMap.get(r.assignedOfficerName) ?? {
          officerName: r.assignedOfficerName,
          handled: 0,
          ratingSum: 0,
          ratingCount: 0,
        };
        entry.handled += 1;
        if (typeof r.rating === 'number') {
          entry.ratingSum += r.rating;
          entry.ratingCount += 1;
        }
        officerRatingsMap.set(r.assignedOfficerName, entry);
      }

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
        officerStats: Array.from(officerRatingsMap.values()).map((o) => ({
          officerName: o.officerName,
          handled: o.handled,
          avgRating: o.ratingCount > 0 ? Number((o.ratingSum / o.ratingCount).toFixed(2)) : null,
        })),
        overdueReports: reports.filter((r) => r.isOverdue),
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

  router.get(
    '/export',
    requireAuth,
    requireRole('SUPERVISOR', 'ADMIN'),
    (req: AuthedRequest, res) => {
      const user = req.user!;
      const rows = (
        db.prepare(`${REPORT_SELECT_SQL} ORDER BY r.created_at DESC`).all() as unknown as JoinedReportRow[]
      ).map((r) => sanitizeReportForViewer(r, user));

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
