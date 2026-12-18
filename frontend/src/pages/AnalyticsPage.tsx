import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Download, Star } from 'lucide-react';
import { apiClient, apiRequest } from '../api/client';
import { MOCK_ANALYTICS_SUMMARY } from '../config/mockRoles';
import type { AnalyticsSummary, Report, ReportStatus, User } from '../types';
import { StatusBadge } from '../components/StatusBadge';

function buildMockAnalytics(reports: Report[]): AnalyticsSummary {
  if (reports.length === 0) return MOCK_ANALYTICS_SUMMARY;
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
  const officerMap = new Map<string, { officerName: string; handled: number; sum: number; cnt: number }>();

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

    const cat = byCategoryMap.get(r.categoryName) ?? { name: r.categoryName, color: r.categoryColor, count: 0 };
    cat.count += 1;
    byCategoryMap.set(r.categoryName, cat);

    const area = byAreaMap.get(r.areaName) ?? { name: r.areaName, count: 0, completed: 0 };
    area.count += 1;
    if (r.status === 'HOAN_THANH' || r.status === 'DA_DONG') area.completed += 1;
    byAreaMap.set(r.areaName, area);

    const month = r.createdAt.slice(0, 7);
    byMonthMap.set(month, (byMonthMap.get(month) ?? 0) + 1);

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
      const off = officerMap.get(r.assignedOfficerName) ?? { officerName: r.assignedOfficerName, handled: 0, sum: 0, cnt: 0 };
      off.handled += 1;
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
    officerStats: Array.from(officerMap.values()).map((o) => ({
      officerName: o.officerName,
      handled: o.handled,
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
  refreshKey,
  onSelectReport,
  isMockMode = false,
  mockReports = [],
}: {
  user: User;
  refreshKey: number;
  onSelectReport: (id: number) => void;
  isMockMode?: boolean;
  mockReports?: Report[];
}) {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (isMockMode) {
      const visible =
        user.role === 'LEADER' && user.area_id
          ? mockReports.filter((r) => r.areaId === user.area_id)
          : mockReports;
      setData(buildMockAnalytics(visible));
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<AnalyticsSummary>('/analytics/summary')
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu thống kê.'))
      .finally(() => setLoading(false));
  }, [refreshKey, isMockMode, user.role, user.area_id, mockReports]);

  const exportCsv = async () => {
    setError(null);
    if (isMockMode) {
      const header = 'Ma,TieuDe,LinhVuc,KhuVuc,TrangThai,QuaHan\n';
      const rows = mockReports
        .map((r) => `"${r.code}","${r.title.replace(/"/g, '""')}","${r.categoryName}","${r.areaName}","${r.status}","${r.isOverdue ? 'Co' : 'Khong'}"`)
        .join('\n');
      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cityeye-mock-reports.csv';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const res = await apiClient.get<Blob>('/analytics/export', {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cityeye-reports.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xuất báo cáo CSV thất bại.');
    }
  };

  if (loading) {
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
            Tổng hợp tiến độ xử lý, điểm nóng khu vực, chất lượng cán bộ và cảnh báo quá hạn
          </div>
        </div>
        {(user.role === 'SUPERVISOR' || user.role === 'ADMIN') && (
          <button className="btn btn-primary" onClick={exportCsv}>
            <Download size={16} /> Xuất báo cáo Excel (CSV)
          </button>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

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
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>Chưa có dữ liệu theo tháng.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {data.byMonth.map((m) => (
                <div key={m.month} style={{ display: 'grid', gridTemplateColumns: '76px 1fr 36px', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{m.month}</span>
                  <div style={{ height: 12, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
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

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Phân bố theo Lĩnh vực</h3>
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
                {data.byArea.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td>{a.count}</td>
                    <td>{a.completed}</td>
                    <td>{a.count > 0 ? Math.round((a.completed / a.count) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Hiệu suất & Đánh giá Cán bộ</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cán bộ xử lý</th>
                  <th>Số việc phụ trách</th>
                  <th>Điểm sao TB</th>
                </tr>
              </thead>
              <tbody>
                {data.officerStats.map((o) => (
                  <tr key={o.officerName}>
                    <td>{o.officerName}</td>
                    <td>{o.handled}</td>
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
                ))}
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
                      {r.slaDeadlineAt
                        ? new Date(r.slaDeadlineAt).toLocaleString('vi-VN')
                        : '—'}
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
