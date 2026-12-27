import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  Printer,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { apiClient, apiRequest } from '../api/client';
import type {
  AiWeeklySummary,
  AnalyticsSummary,
  Area,
  Category,
  Report,
  ReportStatus,
  User,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';

function getSeasonFromMonth(monthIndexZeroBased: number): string {
  if (monthIndexZeroBased >= 1 && monthIndexZeroBased <= 3) return 'Mùa Xuân (T2-T4)';
  if (monthIndexZeroBased >= 4 && monthIndexZeroBased <= 6) return 'Mùa Hạ (T5-T7)';
  if (monthIndexZeroBased >= 7 && monthIndexZeroBased <= 9) return 'Mùa Thu (T8-T10)';
  return 'Mùa Đông (T11-T1)';
}

function buildMockAnalytics(reports: Report[]): AnalyticsSummary {
  const byStatus: Record<ReportStatus, number> = {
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
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
  const bySeasonMap = new Map<string, number>([
    ['Mùa Xuân (T2-T4)', 0],
    ['Mùa Hạ (T5-T7)', 0],
    ['Mùa Thu (T8-T10)', 0],
    ['Mùa Đông (T11-T1)', 0],
  ]);
  const officerMap = new Map<
    string,
    { officerName: string; handled: number; completed: number; onTime: number; sum: number; cnt: number }
  >();

  let overdueCount = 0;
  let aiFlaggedCount = 0;
  let totalHours = 0;
  let resolvedCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  for (const r of reports) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    if (r.isOverdue) overdueCount += 1;
    if (r.aiFlagged) aiFlaggedCount += 1;

    const cat = byCategoryMap.get(r.categoryName) ?? {
      name: r.categoryName,
      color: r.categoryColor,
      count: 0,
    };
    cat.count += 1;
    byCategoryMap.set(r.categoryName, cat);

    const area = byAreaMap.get(r.areaName) ?? { name: r.areaName, count: 0, completed: 0 };
    area.count += 1;
    if (r.status === 'HOAN_THANH' || r.status === 'DA_DONG') area.completed += 1;
    byAreaMap.set(r.areaName, area);

    const month = r.createdAt.slice(0, 7);
    byMonthMap.set(month, (byMonthMap.get(month) ?? 0) + 1);
    const d = new Date(r.createdAt);
    if (!Number.isNaN(d.getTime())) {
      byHour[d.getHours()].count += 1;
      const season = getSeasonFromMonth(d.getMonth());
      bySeasonMap.set(season, (bySeasonMap.get(season) ?? 0) + 1);
    }

    if (r.acceptedAt && r.completedAt) {
      const hrs = (new Date(r.completedAt).getTime() - new Date(r.acceptedAt).getTime()) / 3600000;
      if (hrs >= 0) {
        totalHours += hrs;
        resolvedCount += 1;
      }
    }
    if (typeof r.rating === 'number') {
      ratingSum += r.rating;
      ratingCount += 1;
    }
    if (r.assignedOfficerName) {
      const off = officerMap.get(r.assignedOfficerName) ?? {
        officerName: r.assignedOfficerName,
        handled: 0,
        completed: 0,
        onTime: 0,
        sum: 0,
        cnt: 0,
      };
      off.handled += 1;
      if (r.status === 'HOAN_THANH' || r.status === 'DA_DONG') {
        off.completed += 1;
        const doneAt = r.completedAt ?? r.closedAt;
        if (!r.slaDeadlineAt || !doneAt || new Date(doneAt).getTime() <= new Date(r.slaDeadlineAt).getTime()) {
          off.onTime += 1;
        }
      }
      if (typeof r.rating === 'number') {
        off.sum += r.rating;
        off.cnt += 1;
      }
      officerMap.set(r.assignedOfficerName, off);
    }
  }

  return {
    totalReports: reports.length,
    overdueCount,
    aiFlaggedCount,
    avgResolutionHours: resolvedCount > 0 ? Number((totalHours / resolvedCount).toFixed(1)) : 0,
    avgRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
    ratingCount,
    byStatus,
    byCategory: Array.from(byCategoryMap.values()),
    byArea: Array.from(byAreaMap.values()),
    byMonth: Array.from(byMonthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, count]) => ({ month, count })),
    byHour,
    bySeason: Array.from(bySeasonMap.entries()).map(([season, count]) => ({ season, count })),
    officerStats: Array.from(officerMap.values()).map((o) => ({
      officerName: o.officerName,
      handled: o.handled,
      completed: o.completed,
      onTime: o.onTime,
      onTimeRate: o.completed > 0 ? Math.round((o.onTime / o.completed) * 100) : null,
      avgRating: o.cnt > 0 ? Number((o.sum / o.cnt).toFixed(2)) : null,
    })),
    overdueReports: reports.filter((r) => r.isOverdue),
    heatmapPoints: reports
      .filter((r) => !r.isSensitive)
      .map((r) => ({
        id: r.id,
        code: r.code,
        latitude: r.latitude,
        longitude: r.longitude,
        weight: r.meTooCount + 1,
        categoryColor: r.categoryColor,
      })),
  };
}

export function AnalyticsPage({
  user,
  categories = [],
  areas = [],
  refreshKey,
  onSelectReport,
  isMockMode = false,
  mockReports = [],
}: {
  user: User;
  categories?: Category[];
  areas?: Area[];
  refreshKey: number;
  onSelectReport: (id: number) => void;
  isMockMode?: boolean;
  mockReports?: Report[];
}) {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // [T9.4] & [T9.5] Multi-dimensional filters & reporting period
  const [period, setPeriod] = useState<'all' | 'week' | 'month' | 'quarter'>('all');
  const [areaId, setAreaId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // [T11.3] AI weekly summary
  const [aiSummary, setAiSummary] = useState<AiWeeklySummary | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const buildFilterQuery = () => {
    const qs = new URLSearchParams();
    if (period !== 'all') qs.set('period', period);
    if (areaId) qs.set('areaId', areaId);
    if (categoryId) qs.set('categoryId', categoryId);
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    return qs.toString();
  };

  useEffect(() => {
    setError(null);
    if (isMockMode) {
      let visible =
        user.role === 'LEADER' && user.area_id
          ? mockReports.filter((r) => r.areaId === user.area_id)
          : [...mockReports];
      if (areaId) visible = visible.filter((r) => r.areaId === Number(areaId));
      if (categoryId) visible = visible.filter((r) => r.categoryId === Number(categoryId));
      if (fromDate) {
        const ms = new Date(fromDate).getTime();
        if (Number.isFinite(ms)) visible = visible.filter((r) => new Date(r.createdAt).getTime() >= ms);
      }
      if (toDate) {
        const ms = new Date(toDate).getTime() + 86400000;
        if (Number.isFinite(ms)) visible = visible.filter((r) => new Date(r.createdAt).getTime() <= ms);
      }
      if (period !== 'all') {
        const days = period === 'week' ? 7 : period === 'month' ? 30 : 90;
        const minMs = Date.now() - days * 86400000;
        visible = visible.filter((r) => new Date(r.createdAt).getTime() >= minMs);
      }
      setData(buildMockAnalytics(visible));
      setLoading(false);
      return;
    }
    setLoading(true);
    const qs = buildFilterQuery();
    apiRequest<AnalyticsSummary>(`/analytics/summary${qs ? `?${qs}` : ''}`)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu thống kê.'))
      .finally(() => setLoading(false));
  }, [refreshKey, isMockMode, user.role, user.area_id, mockReports, period, areaId, categoryId, fromDate, toDate]);

  const exportCsv = async () => {
    setError(null);
    if (isMockMode) {
      const header = 'Ma,TieuDe,LinhVuc,KhuVuc,TrangThai,QuaHan\n';
      const rows = mockReports
        .map(
          (r) =>
            `"${r.code}","${r.title.replace(/"/g, '""')}","${r.categoryName}","${r.areaName}","${r.status}","${r.isOverdue ? 'Co' : 'Khong'}"`,
        )
        .join('\n');
      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cityeye-reports-${period}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const qs = buildFilterQuery();
      const res = await apiClient.get<Blob>(`/analytics/export${qs ? `?${qs}` : ''}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cityeye-reports-${period}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xuất báo cáo CSV thất bại.');
    }
  };

  const generateAiSummary = async () => {
    setAiLoading(true);
    setError(null);
    if (isMockMode) {
      setAiSummary({
        areaName: areaId
          ? areas.find((a) => a.id === Number(areaId))?.name ?? 'Khu vực đã chọn'
          : 'Toàn Phường Bến Nghé',
        periodDays: 7,
        generatedAt: new Date().toISOString(),
        metrics: {
          total: data?.totalReports ?? 0,
          completed: (data?.byStatus.HOAN_THANH ?? 0) + (data?.byStatus.DA_DONG ?? 0),
          pending: (data?.byStatus.MOI_GUI ?? 0) + (data?.byStatus.DA_TIEP_NHAN ?? 0),
          overdue: data?.overdueCount ?? 0,
          flagged: data?.aiFlaggedCount ?? 0,
        },
        topCategories: (data?.byCategory ?? []).slice(0, 3).map((c) => ({ name: c.name, count: c.count })),
        summaryText:
          'Bản tóm tắt AI mô phỏng: tình hình xử lý phản ánh trong tuần cơ bản ổn định, cần tập trung xử lý các ca quá hạn SLA và rà soát phản ánh AI gắn cờ.',
        recommendations: [
          'Ưu tiên hoàn tất các phản ánh quá hạn SLA.',
          'Kiểm tra nhanh các phản ánh bị AI gắn cờ nghi trùng lặp.',
        ],
      });
      setAiLoading(false);
      return;
    }
    try {
      const res = await apiRequest<AiWeeklySummary>('/analytics/ai-weekly-summary', {
        method: 'POST',
        body: JSON.stringify({
          areaId: areaId ? Number(areaId) : undefined,
          days: period === 'month' ? 30 : period === 'quarter' ? 90 : 7,
        }),
      });
      setAiSummary(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tạo tóm tắt AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const resetFilters = () => {
    setPeriod('all');
    setAreaId('');
    setCategoryId('');
    setFromDate('');
    setToDate('');
  };

  if (loading && !data) {
    return <div className="card">Đang tải thống kê...</div>;
  }
  if (error && !data) {
    return <div className="alert alert-danger">{error}</div>;
  }
  if (!data) {
    return <div className="card">Chưa có dữ liệu thống kê.</div>;
  }

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count));
  const maxMonth = Math.max(1, ...data.byMonth.map((m) => m.count));
  const maxHour = Math.max(1, ...(data.byHour ?? []).map((h) => h.count));
  const maxSeason = Math.max(1, ...(data.bySeason ?? []).map((s) => s.count));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Dashboard Thống kê & Giám sát SLA</h2>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Phân tích xu hướng theo mùa/giờ cao điểm, tỷ lệ đúng hạn cán bộ, AI tóm tắt tuần & xuất báo cáo
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn"
            onClick={generateAiSummary}
            disabled={aiLoading}
            style={{ borderColor: '#0d9488', color: '#0f766e' }}
          >
            <Sparkles size={16} /> {aiLoading ? 'Đang tóm tắt...' : 'AI Tóm tắt tuần'}
          </button>
          {(user.role === 'SUPERVISOR' || user.role === 'ADMIN') && (
            <>
              <button className="btn" onClick={() => window.print()}>
                <Printer size={16} /> Xuất PDF (In)
              </button>
              <button className="btn btn-primary" onClick={exportCsv}>
                <Download size={16} /> Xuất Excel (CSV)
              </button>
            </>
          )}
        </div>
      </div>

      {/* [T9.4] & [T9.5] Filter bar */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <select
          className="select"
          style={{ width: 'auto', minWidth: 145 }}
          value={period}
          onChange={(e) => setPeriod(e.target.value as 'all' | 'week' | 'month' | 'quarter')}
          aria-label="Kỳ báo cáo"
        >
          <option value="all">Toàn thời gian</option>
          <option value="week">Kỳ báo cáo: Tuần (7 ngày)</option>
          <option value="month">Kỳ báo cáo: Tháng (30 ngày)</option>
          <option value="quarter">Kỳ báo cáo: Quý (90 ngày)</option>
        </select>

        <select
          className="select"
          style={{ width: 'auto', minWidth: 150 }}
          value={areaId}
          onChange={(e) => setAreaId(e.target.value)}
          aria-label="Lọc khu phố"
        >
          <option value="">Tất cả khu phố</option>
          {areas
            .filter((a) => a.type === 'QUARTER')
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>

        <select
          className="select"
          style={{ width: 'auto', minWidth: 160 }}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          aria-label="Lọc lĩnh vực"
        >
          <option value="">Tất cả lĩnh vực</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          className="input"
          style={{ width: 'auto' }}
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="Từ ngày"
        />
        <input
          type="date"
          className="input"
          style={{ width: 'auto' }}
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="Đến ngày"
        />

        <button className="btn btn-sm" onClick={resetFilters}>
          <RotateCcw size={14} /> Đặt lại
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* [T11.3] AI Weekly Summary Card */}
      {aiSummary && (
        <div
          className="card"
          style={{ background: 'linear-gradient(135deg, #f0fdfa, #f8fafc)', borderColor: '#5eead4' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#0f766e' }}>
              <Sparkles size={18} /> Tóm tắt AI: {aiSummary.areaName} ({aiSummary.periodDays} ngày)
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Cập nhật: {new Date(aiSummary.generatedAt).toLocaleString('vi-VN')}
            </span>
          </div>
          <p style={{ margin: '10px 0', lineHeight: 1.55 }}>{aiSummary.summaryText}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1' }}>
              Tổng: {aiSummary.metrics.total}
            </span>
            <span className="badge" style={{ background: '#dcfce7', color: '#15803d' }}>
              Hoàn thành/Đóng: {aiSummary.metrics.completed}
            </span>
            <span className="badge" style={{ background: '#fef3c7', color: '#b45309' }}>
              Chờ xử lý: {aiSummary.metrics.pending}
            </span>
            <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c' }}>
              Quá hạn SLA: {aiSummary.metrics.overdue}
            </span>
          </div>
          <div style={{ fontSize: '0.86rem' }}>
            <strong>Đề xuất hành động:</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
              {aiSummary.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid-4">
        <div className="stat-card">
          <span className="stat-label">Tổng phản ánh</span>
          <span className="stat-value">{data.totalReports}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Quá hạn SLA</span>
          <span className="stat-value" style={{ color: '#dc2626' }}>
            {data.overdueCount}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Thời gian xử lý TB</span>
          <span className="stat-value" style={{ color: '#0284c7' }}>
            {data.avgResolutionHours} giờ
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Đánh giá hài lòng TB</span>
          <span className="stat-value" style={{ color: '#d97706' }}>
            {data.avgRating || '—'} ★ ({data.ratingCount})
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Phân bố theo 6 trạng thái vòng đời</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {(Object.entries(data.byStatus) as [ReportStatus, number][]).map(([st, cnt]) => (
              <div
                key={st}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                }}
              >
                <StatusBadge status={st} />
                <strong>{cnt}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} color="#0d9488" /> Số lượng phản ánh theo Tháng
          </h3>
          {data.byMonth.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Chưa có dữ liệu theo tháng.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {data.byMonth.map((m) => (
                <div
                  key={m.month}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '76px 1fr 36px',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{m.month}</span>
                  <div
                    style={{
                      height: 12,
                      background: '#f1f5f9',
                      borderRadius: 999,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round((m.count / maxMonth) * 100)}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #0d9488, #0284c7)',
                      }}
                    />
                  </div>
                  <strong style={{ textAlign: 'right', fontSize: '0.86rem' }}>{m.count}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* [T9.3] Seasonal & Peak Hour Analysis */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} color="#d97706" /> Xu hướng theo mùa trong năm
          </h3>
          <div style={{ display: 'grid', gap: 10 }}>
            {(data.bySeason ?? []).map((s) => (
              <div key={s.season}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span>{s.season}</span>
                  <strong>{s.count} ca</strong>
                </div>
                <div
                  style={{
                    height: 10,
                    background: '#f1f5f9',
                    borderRadius: 999,
                    overflow: 'hidden',
                    marginTop: 4,
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round((s.count / maxSeason) * 100)}%`,
                      height: '100%',
                      background: '#f59e0b',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={18} color="#0284c7" /> Phân bố giờ cao điểm gửi phản ánh (0h–23h)
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(12, 1fr)',
              gap: 4,
              alignItems: 'end',
              height: 110,
              paddingTop: 10,
            }}
          >
            {(data.byHour ?? []).slice(0, 24).map((h) => (
              <div
                key={h.hour}
                title={`${h.hour}h: ${h.count} phản ánh`}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}
              >
                <div
                  style={{
                    width: '100%',
                    height: `${Math.max(4, Math.round((h.count / maxHour) * 72))}px`,
                    background: h.count > 0 ? '#0284c7' : '#e2e8f0',
                    borderRadius: 4,
                  }}
                />
                {h.hour % 2 === 0 && (
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{h.hour}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Phân bố theo Lĩnh vực</h3>
          {data.byCategory.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Không có dữ liệu lĩnh vực khớp bộ lọc hiện tại.
            </div>
          ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {data.byCategory.map((c) => (
              <div key={c.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                  <span>{c.name}</span>
                  <strong>{c.count}</strong>
                </div>
                <div
                  style={{
                    height: 10,
                    background: '#f1f5f9',
                    borderRadius: 999,
                    overflow: 'hidden',
                    marginTop: 4,
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round((c.count / maxCat) * 100)}%`,
                      height: '100%',
                      background: c.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Thống kê theo Khu phố</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khu phố</th>
                  <th>Tổng số</th>
                  <th>Hoàn thành / Đóng</th>
                  <th>Tỷ lệ</th>
                </tr>
              </thead>
              <tbody>
                {data.byArea.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      Không có phản ánh nào theo bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                data.byArea.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td>{a.count}</td>
                    <td>{a.completed}</td>
                    <td>{a.count > 0 ? Math.round((a.completed / a.count) * 100) : 0}%</td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Hiệu suất & Tỷ lệ đúng hạn Cán bộ</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cán bộ xử lý</th>
                  <th>Số việc</th>
                  <th>Hoàn thành</th>
                  <th>Đúng hạn SLA</th>
                  <th>Điểm sao TB</th>
                </tr>
              </thead>
              <tbody>
                {data.officerStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      Chưa có dữ liệu hiệu suất cán bộ cho bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                data.officerStats.map((o) => (
                  <tr key={o.officerName}>
                    <td>{o.officerName}</td>
                    <td>{o.handled}</td>
                    <td>{o.completed ?? '—'}</td>
                    <td>
                      {o.onTimeRate != null ? (
                        <span
                          style={{
                            fontWeight: 600,
                            color: o.onTimeRate >= 80 ? '#15803d' : '#dc2626',
                          }}
                        >
                          {o.onTimeRate}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      {o.avgRating != null ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#b45309' }}>
                          <Star size={14} /> {o.avgRating}
                        </span>
                      ) : (
                        'Chưa có'
                      )}
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 6, color: '#dc2626' }}>
            <AlertTriangle size={18} /> Danh sách quá hạn SLA ({data.overdueReports.length})
          </h3>
          {data.overdueReports.length === 0 ? (
            <div className="alert alert-success">Hiện không có phản ánh nào quá hạn SLA.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {data.overdueReports.map((r) => (
                <div
                  key={r.id}
                  onClick={() => onSelectReport(r.id)}
                  style={{
                    padding: 10,
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    borderRadius: 8,
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {r.code}: {r.title}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#991b1b' }}>
                      Cán bộ: {r.assignedOfficerName ?? 'Chưa giao'} · Hạn:{' '}
                      {r.slaDeadlineAt ? new Date(r.slaDeadlineAt).toLocaleString('vi-VN') : '—'}
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
