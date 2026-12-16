import { useEffect, useState } from 'react';
import { AlertTriangle, Download, Star } from 'lucide-react';
import { apiClient, apiRequest } from '../api/client';
import { MOCK_ANALYTICS_SUMMARY } from '../config/mockRoles';
import type { AnalyticsSummary, ReportStatus, User } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export function AnalyticsPage({
  user,
  refreshKey,
  onSelectReport,
  isMockMode = false,
}: {
  user: User;
  refreshKey: number;
  onSelectReport: (id: number) => void;
  isMockMode?: boolean;
}) {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isMockMode) {
      setData(MOCK_ANALYTICS_SUMMARY);
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<AnalyticsSummary>('/analytics/summary')
      .then(setData)
      .finally(() => setLoading(false));
  }, [refreshKey, isMockMode]);

  const exportCsv = async () => {
    if (isMockMode) {
      const header = 'Ma,TrangThai,Tong\n';
      const rows = Object.entries(MOCK_ANALYTICS_SUMMARY.byStatus)
        .map(([k, v]) => `MOCK,${k},${v}`)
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
    const res = await apiClient.get<Blob>('/analytics/export', {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cityeye-reports.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return <div className="card">Đang tải thống kê...</div>;
  }

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count));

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
