import { useEffect, useState } from 'react';
import { Flame, MapPin } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { Area, Category, Report } from '../types';
import { MapView } from '../components/MapView';
import { ReportCard } from '../components/ReportCard';

export function PublicMapPage({
  categories,
  areas,
  refreshKey,
  onSelectReport,
  isMockMode = false,
  mockReports = [],
}: {
  categories: Category[];
  areas: Area[];
  refreshKey: number;
  onSelectReport: (id: number) => void;
  isMockMode?: boolean;
  mockReports?: Report[];
}) {
  const [reports, setReports] = useState<Report[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [areaId, setAreaId] = useState('');
  const [showHeatmap, setShowHeatmap] = useState(false);

  useEffect(() => {
    if (isMockMode) {
      let list = mockReports.filter((r) => !r.isSensitive);
      if (categoryId) list = list.filter((r) => r.categoryId === Number(categoryId));
      if (status) list = list.filter((r) => r.status === status);
      if (areaId) list = list.filter((r) => r.areaId === Number(areaId));
      setReports(list);
      return;
    }
    const qs = new URLSearchParams();
    if (categoryId) qs.set('categoryId', categoryId);
    if (status) qs.set('status', status);
    if (areaId) qs.set('areaId', areaId);
    apiRequest<{ reports: Report[] }>(`/reports/public-map?${qs.toString()}`)
      .then((res) => setReports(res.reports))
      .catch(() => {});
  }, [categoryId, status, areaId, refreshKey, isMockMode, mockReports]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={20} color="#0d9488" /> Bản đồ phản ánh công khai
            </h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Hiển thị phản ánh khu vực Phường Bến Nghé (tự động ẩn nhóm nhạy cảm và danh tính báo ẩn danh)
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Tất cả lĩnh vực</option>
              {categories
                .filter((c) => c.is_sensitive === 0)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>

            <select
              className="select"
              style={{ width: 'auto' }}
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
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
              style={{ width: 'auto' }}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Mọi trạng thái</option>
              <option value="MOI_GUI">Mới gửi</option>
              <option value="DA_TIEP_NHAN">Đã tiếp nhận</option>
              <option value="DANG_XU_LY">Đang xử lý</option>
              <option value="HOAN_THANH">Hoàn thành</option>
              <option value="DA_DONG">Đã đóng</option>
              <option value="MO_LAI">Mở lại</option>
            </select>

            <button
              className={`btn ${showHeatmap ? 'btn-danger' : ''}`}
              onClick={() => setShowHeatmap((v) => !v)}
            >
              <Flame size={16} /> {showHeatmap ? 'Tắt Heatmap' : 'Heatmap điểm nóng'}
            </button>
          </div>
        </div>

        <MapView
          reports={reports}
          showHeatmap={showHeatmap}
          onSelectReport={(r) => onSelectReport(r.id)}
          height={440}
        />
      </div>

      <div className="report-grid">
        {reports.map((r) => (
          <ReportCard key={r.id} report={r} onClick={() => onSelectReport(r.id)} />
        ))}
      </div>
    </div>
  );
}
