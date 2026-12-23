import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, ShieldCheck, Star } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { PublicAnalytics, Report, ReportStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';

function buildMockPublicAnalytics(reports: Report[]): PublicAnalytics {
  const pub = reports.filter((r) => !r.isSensitive);
  const byStatus: Record<ReportStatus, number> = {
    MOI_GUI: 0,
    DA_TIEP_NHAN: 0,
    DANG_XU_LY: 0,
    HOAN_THANH: 0,
    DA_DONG: 0,
    MO_LAI: 0,
  };
  const catMap = new Map<string, { name: string; color: string; count: number }>();
  const areaMap = new Map<
    string,
    { name: string; count: number; resolved: number; rSum: number; rCnt: number }
  >();
  const monthMap = new Map<string, number>();
  let totalResolved = 0;
  let totalHours = 0;
  let resolvedTimeCnt = 0;
  let ratingSum = 0;
  let ratingCnt = 0;

  for (const r of pub) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const isResolved = r.status === 'HOAN_THANH' || r.status === 'DA_DONG';
    if (isResolved) totalResolved += 1;

    const c = catMap.get(r.categoryName) ?? {
      name: r.categoryName,
      color: r.categoryColor,
      count: 0,
    };
    c.count += 1;
    catMap.set(r.categoryName, c);

    const a = areaMap.get(r.areaName) ?? {
      name: r.areaName,
      count: 0,
      resolved: 0,
      rSum: 0,
      rCnt: 0,
    };
    a.count += 1;
    if (isResolved) a.resolved += 1;
    if (typeof r.rating === 'number') {
      a.rSum += r.rating;
      a.rCnt += 1;
      ratingSum += r.rating;
      ratingCnt += 1;
    }
    areaMap.set(r.areaName, a);

    const month = r.createdAt.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) ?? 0) + 1);

    if (r.acceptedAt && r.completedAt) {
      const hrs =
        (new Date(r.completedAt).getTime() - new Date(r.acceptedAt).getTime()) / 3600000;
      if (hrs >= 0) {
        totalHours += hrs;
        resolvedTimeCnt += 1;
      }
    }
  }

  return {
    totalPublicReports: pub.length,
    totalResolved,
    resolutionRate: pub.length > 0 ? Math.round((totalResolved / pub.length) * 100) : 0,
    avgResolutionHours:
      resolvedTimeCnt > 0 ? Number((totalHours / resolvedTimeCnt).toFixed(1)) : 0,
    avgRating: ratingCnt > 0 ? Number((ratingSum / ratingCnt).toFixed(2)) : 0,
    ratingCount: ratingCnt,
    byStatus,
    byCategory: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
    byArea: Array.from(areaMap.values()).map((a) => ({
      name: a.name,
      count: a.count,
      resolved: a.resolved,
      resolutionRate: a.count > 0 ? Math.round((a.resolved / a.count) * 100) : 0,
      avgRating: a.rCnt > 0 ? Number((a.rSum / a.rCnt).toFixed(2)) : null,
    })),
    byMonth: Array.from(monthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, count]) => ({ month, count })),
    privacyNote:
      'Dữ liệu thống kê công khai đã tự động loại trừ toàn bộ phản ánh nhóm nhạy cảm và thông tin định danh người gửi.',
  };
}

export function PublicStatsPage({
  isMockMode = false,
  mockReports = [],
}: {
  isMockMode?: boolean;
  mockReports?: Report[];
}) {
  const [data, setData] = useState<PublicAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (isMockMode) {
      setData(buildMockPublicAnalytics(mockReports));
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<PublicAnalytics>('/analytics/public')
      .then(setData)
      .catch((e) =>
        setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu thống kê công khai.'),
      )
      .finally(() => setLoading(false));
  }, [isMockMode, mockReports]);

  if (loading) {
    return <div className="card">Đang tải bảng thống kê công khai...</div>;
  }
  if (error && !data) {
    return <div className="alert alert-danger">{error}</div>;
  }
  if (!data) {
    return <div className="card">Chưa có dữ liệu thống kê công khai.</div>;
  }

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count));
  const maxMonth = Math.max(1, ...data.byMonth.map((m) => m.count));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #f0fdfa, #eff6ff)',
          borderColor: '#99f6e4',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={22} color="#0d9488" /> Bảng thống kê công khai CityEye
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Cổng minh bạch chất lượng xử lý phản ánh đô thị — không cần đăng nhập để tra cứu.
            </p>
          </div>
          <div
            className="badge"
            style={{
              background: '#dcfce7',
              color: '#166534',
              padding: '8px 12px',
              alignSelf: 'flex-start',
            }}
          >
            <ShieldCheck size={15} /> Bảo vệ quyền riêng tư
          </div>
        </div>
        <div style={{ marginTop: 10, fontSize: '0.82rem', color: '#0f766e' }}>
          {data.privacyNote}
        </div>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <span className="stat-label">Phản ánh công khai</span>
          <span className="stat-value">{data.totalPublicReports}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">
            <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Đã xử lý xong
          </span>
          <span className="stat-value" style={{ color: '#15803d' }}>
            {data.totalResolved} ({data.resolutionRate}%)
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">
            <Clock size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Thời gian xử lý TB
          </span>
          <span className="stat-value" style={{ color: '#0284c7' }}>
            {data.avgResolutionHours} giờ
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">
            <Star size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Mức độ hài lòng TB
          </span>
          <span className="stat-value" style={{ color: '#d97706' }}>
            {data.avgRating || '—'} ★ ({data.ratingCount})
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Phân bố theo trạng thái</h3>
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
          <h3 style={{ marginTop: 0 }}>Số phản ánh theo tháng</h3>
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

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Phân bố theo lĩnh vực (ẩn nhạy cảm)</h3>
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
          <h3 style={{ marginTop: 0 }}>Đánh giá & Tỷ lệ giải quyết theo khu phố</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khu phố</th>
                  <th>Tổng số</th>
                  <th>Đã giải quyết</th>
                  <th>Tỷ lệ</th>
                  <th>Đánh giá TB</th>
                </tr>
              </thead>
              <tbody>
                {data.byArea.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td>{a.count}</td>
                    <td>{a.resolved}</td>
                    <td>{a.resolutionRate}%</td>
                    <td>
                      {a.avgRating != null ? (
                        <span style={{ color: '#b45309', fontWeight: 600 }}>
                          {a.avgRating} ★
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
