import { useEffect, useState } from 'react';
import { Filter, Plus, RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { Area, Category, Report, User } from '../types';
import { ReportCard } from '../components/ReportCard';
import { roleLabel } from '../components/StatusBadge';

export function DashboardPage({
  user,
  categories,
  areas,
  refreshKey,
  onSelectReport,
  onOpenSubmit,
  presetTitle,
  presetOnlyMine,
  presetOverdue,
  presetAiFlagged,
  presetStatus,
  isMockMode = false,
  mockReports = [],
}: {
  user: User;
  categories: Category[];
  areas: Area[];
  refreshKey: number;
  onSelectReport: (id: number) => void;
  onOpenSubmit: () => void;
  presetTitle?: string;
  presetOnlyMine?: boolean;
  presetOverdue?: boolean;
  presetAiFlagged?: boolean;
  presetStatus?: string;
  isMockMode?: boolean;
  mockReports?: Report[];
}) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(presetStatus ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [onlyMine, setOnlyMine] = useState(
    presetOnlyMine ?? (user.role === 'CITIZEN' || user.role === 'OFFICER'),
  );
  const [overdueOnly, setOverdueOnly] = useState(presetOverdue ?? false);
  const [aiFlaggedOnly, setAiFlaggedOnly] = useState(presetAiFlagged ?? false);
  const [sortByPriority, setSortByPriority] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const urgencyWeight = (u: string) =>
    u === 'CRITICAL' ? 4 : u === 'HIGH' ? 3 : u === 'MEDIUM' ? 2 : 1;

  const displayedReports = sortByPriority
    ? [...reports].sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        const diffU = urgencyWeight(b.urgency) - urgencyWeight(a.urgency);
        if (diffU !== 0) return diffU;
        if (b.meTooCount !== a.meTooCount) return b.meTooCount - a.meTooCount;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
    : reports;

  useEffect(() => {
    setStatus(presetStatus ?? '');
    setOnlyMine(presetOnlyMine ?? (user.role === 'CITIZEN' || user.role === 'OFFICER'));
    setOverdueOnly(presetOverdue ?? false);
    setAiFlaggedOnly(presetAiFlagged ?? false);
  }, [presetStatus, presetOnlyMine, presetOverdue, presetAiFlagged, user.role]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isMockMode) {
        let filtered = [...mockReports];
        // Apply role visibility scope in mock mode
        if (user.role === 'LEADER') {
          filtered = filtered.filter((r) => !user.area_id || r.areaId === user.area_id);
        } else if (user.role === 'OFFICER') {
          filtered = filtered.filter(
            (r) =>
              r.assignedOfficerId === user.id ||
              (!r.isSensitive && r.categoryId === user.category_id),
          );
        } else if (user.role === 'CITIZEN') {
          filtered = filtered.filter((r) => !r.isSensitive || r.reporterId === user.id);
        }

        if (onlyMine) {
          filtered =
            user.role === 'OFFICER'
              ? filtered.filter((r) => r.assignedOfficerId === user.id || r.reporterId === user.id)
              : filtered.filter((r) => r.reporterId === user.id);
        }
        if (status) {
          const allowed = status
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          filtered = filtered.filter((r) => allowed.includes(r.status));
        }
        if (categoryId) {
          filtered = filtered.filter((r) => r.categoryId === Number(categoryId));
        }
        if (areaId) {
          filtered = filtered.filter((r) => r.areaId === Number(areaId));
        }
        if (fromDate) {
          const fromMs = new Date(fromDate).getTime();
          if (Number.isFinite(fromMs)) {
            filtered = filtered.filter((r) => new Date(r.createdAt).getTime() >= fromMs);
          }
        }
        if (toDate) {
          const toMs = new Date(toDate).getTime() + 86400000;
          if (Number.isFinite(toMs)) {
            filtered = filtered.filter((r) => new Date(r.createdAt).getTime() <= toMs);
          }
        }
        if (overdueOnly) {
          filtered = filtered.filter((r) => r.isOverdue);
        }
        if (aiFlaggedOnly) {
          filtered = filtered.filter((r) => r.aiFlagged);
        }
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          filtered = filtered.filter(
            (r) =>
              r.code.toLowerCase().includes(q) ||
              r.title.toLowerCase().includes(q) ||
              r.description.toLowerCase().includes(q) ||
              r.address.toLowerCase().includes(q),
          );
        }
        setReports(filtered);
        return;
      }

      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('status', status);
      if (categoryId) qs.set('categoryId', categoryId);
      if (areaId) qs.set('areaId', areaId);
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      if (onlyMine) qs.set('onlyMine', '1');
      if (overdueOnly) qs.set('overdueOnly', '1');
      if (aiFlaggedOnly) qs.set('aiFlaggedOnly', '1');
      const res = await apiRequest<{ reports: Report[] }>(`/reports?${qs.toString()}`);
      setReports(res.reports);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải danh sách phản ánh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [
    refreshKey,
    status,
    categoryId,
    areaId,
    fromDate,
    toDate,
    onlyMine,
    overdueOnly,
    aiFlaggedOnly,
    isMockMode,
    user.role,
    mockReports,
  ]);

  const resetFilters = () => {
    setSearch('');
    setStatus(presetStatus ?? '');
    setCategoryId('');
    setAreaId('');
    setFromDate('');
    setToDate('');
    setOnlyMine(presetOnlyMine ?? (user.role === 'CITIZEN' || user.role === 'OFFICER'));
    setOverdueOnly(presetOverdue ?? false);
    setAiFlaggedOnly(presetAiFlagged ?? false);
  };

  const counts = {
    total: reports.length,
    pending: reports.filter((r) => r.status === 'MOI_GUI' || r.status === 'DA_TIEP_NHAN').length,
    working: reports.filter((r) => r.status === 'DANG_XU_LY' || r.status === 'MO_LAI').length,
    overdue: reports.filter((r) => r.isOverdue).length,
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>{presetTitle ?? `Không gian làm việc: ${roleLabel(user.role)}`}</h2>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Xin chào <strong>{user.full_name}</strong> · Theo dõi và xử lý phản ánh theo vòng đời
          </div>
        </div>
        <button className="btn btn-primary" onClick={onOpenSubmit}>
          <Plus size={16} /> Gửi phản ánh mới
        </button>
      </div>

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <span className="stat-label">Tổng phản ánh hiển thị</span>
          <span className="stat-value">{counts.total}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Chờ xác minh / tiếp nhận</span>
          <span className="stat-value" style={{ color: '#0284c7' }}>
            {counts.pending}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Đang xử lý / Mở lại</span>
          <span className="stat-value" style={{ color: '#d97706' }}>
            {counts.working}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Cảnh báo quá hạn SLA</span>
          <span className="stat-value" style={{ color: '#dc2626' }}>
            {counts.overdue}
          </span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
          }}
        >
          <div style={{ flex: '1 1 220px', display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Tìm mã CE-..., tiêu đề, địa chỉ..."
            />
            <button className="btn btn-primary" onClick={load}>
              <Search size={16} />
            </button>
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 150, flex: '1 1 150px', maxWidth: 210 }}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="MOI_GUI">1. Mới gửi</option>
            <option value="DA_TIEP_NHAN">2. Đã tiếp nhận</option>
            <option value="DANG_XU_LY">3. Đang xử lý</option>
            <option value="HOAN_THANH">4. Hoàn thành</option>
            <option value="DA_DONG">5. Đã đóng</option>
            <option value="MO_LAI">6. Mở lại</option>
            <option value="HOAN_THANH,DA_DONG">Đã xong (Hoàn thành + Đóng)</option>
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 150, flex: '1 1 150px', maxWidth: 210 }}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Tất cả lĩnh vực</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 140, flex: '1 1 140px', maxWidth: 190 }}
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

          <input
            type="date"
            className="input"
            style={{ width: 'auto', flex: '1 1 135px', maxWidth: 165 }}
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="Từ ngày"
            aria-label="Từ ngày"
          />
          <input
            type="date"
            className="input"
            style={{ width: 'auto', flex: '1 1 135px', maxWidth: 165 }}
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            title="Đến ngày"
            aria-label="Đến ngày"
          />

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
            />
            {user.role === 'OFFICER' ? 'Việc được giao' : 'Của tôi'}
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
            />
            Quá hạn SLA
          </label>

          {(user.role === 'LEADER' || user.role === 'ADMIN') && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={aiFlaggedOnly}
                onChange={(e) => setAiFlaggedOnly(e.target.checked)}
              />
              AI gắn cờ
            </label>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={sortByPriority}
              onChange={(e) => setSortByPriority(e.target.checked)}
            />
            Ưu tiên việc gấp
          </label>

          <button type="button" className="btn btn-sm" onClick={resetFilters} title="Đặt lại bộ lọc">
            <RotateCcw size={14} /> Đặt lại
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card">Đang tải danh sách phản ánh...</div>
      ) : displayedReports.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
          <Filter size={28} />
          <p>Không có phản ánh nào khớp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <div className="report-grid">
          {displayedReports.map((r) => (
            <ReportCard key={r.id} report={r} onClick={() => onSelectReport(r.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
