import { useEffect, useMemo, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { apiRequest, getStoredToken, setStoredToken } from './api/client';
import {
  MOCK_AREAS,
  MOCK_CATEGORIES,
  MOCK_NOTIFICATIONS,
  MOCK_REPORTS,
  MOCK_ROLE_PROFILES,
} from './config/mockRoles';
import type { Area, Category, Report, Role, User } from './types';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PublicMapPage } from './pages/PublicMapPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AdminPage } from './pages/AdminPage';
import { ProfilePage } from './pages/ProfilePage';
import { AppLayout } from './components/AppLayout';
import { SubmitReportModal } from './components/SubmitReportModal';
import { ReportDetailModal } from './components/ReportDetailModal';
import { ChatbotWidget } from './components/ChatbotWidget';

const MOCK_ROLE_STORAGE_KEY = 'cityeye_mock_role';

function homePathForRole(role: Role): string {
  switch (role) {
    case 'CITIZEN':
      return '/citizen/reports';
    case 'LEADER':
      return '/leader/queue';
    case 'OFFICER':
      return '/officer/tasks';
    case 'SUPERVISOR':
      return '/supervisor/monitor';
    case 'ADMIN':
      return '/admin/users';
  }
}

function BlankShellPage() {
  return (
    <div className="card" style={{ textAlign: 'center', padding: 48 }}>
      <h2 style={{ marginTop: 0 }}>CityEye — Khung giao diện khởi tạo</h2>
      <p style={{ color: 'var(--text-muted)' }}>
        Layout 3 vùng (Thanh trên, Menu bên, Vùng nội dung) responsive cho điện thoại và khung menu 5 vai trò đã sẵn sàng.
      </p>
    </div>
  );
}

function CitizenSubmitRoutePage({
  user,
  categories,
  areas,
  refreshKey,
  isMockMode,
  mockReports,
  onSelectReport,
  onOpenSubmit,
}: {
  user: User;
  categories: Category[];
  areas: Area[];
  refreshKey: number;
  isMockMode: boolean;
  mockReports: Report[];
  onSelectReport: (id: number) => void;
  onOpenSubmit: () => void;
}) {
  useEffect(() => {
    onOpenSubmit();
  }, []);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          background: '#f0fdfa',
          borderColor: '#99f6e4',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Gửi phản ánh hiện trường mới</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Chụp hoặc chọn ảnh, hệ thống AI gợi ý lĩnh vực, ghim tọa độ GPS và kiểm tra trùng lặp tự động.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenSubmit}>
          <FilePlus2 size={16} /> Mở biểu mẫu gửi phản ánh
        </button>
      </div>

      <DashboardPage
        user={user}
        categories={categories}
        areas={areas}
        refreshKey={refreshKey}
        presetTitle="Phản ánh đã gửi gần đây"
        presetOnlyMine={true}
        isMockMode={isMockMode}
        mockReports={mockReports}
        onSelectReport={onSelectReport}
        onOpenSubmit={onOpenSubmit}
      />
    </div>
  );
}

function ReportRouteWrapper({
  user,
  categories,
  allReports,
  isMockMode,
  onUpdated,
}: {
  user: User | null;
  categories: Category[];
  allReports: Report[];
  isMockMode: boolean;
  onUpdated: () => void;
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const reportId = Number(id);
  if (!Number.isFinite(reportId)) {
    return <Navigate to="/" replace />;
  }
  return (
    <ReportDetailModal
      reportId={reportId}
      user={user}
      categories={categories}
      allReports={allReports}
      isMockMode={isMockMode}
      onClose={() => navigate(-1)}
      onUpdated={onUpdated}
    />
  );
}

export function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<User | null>(null);
  const [isMockMode, setIsMockMode] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [categories, setCategories] = useState<Category[]>(MOCK_CATEGORIES);
  const [areas, setAreas] = useState<Area[]>(MOCK_AREAS);
  const [allReports, setAllReports] = useState<Report[]>(MOCK_REPORTS);

  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitDraft, setSubmitDraft] = useState<{
    title: string;
    description: string;
    categoryId: number;
  } | null>(null);

  const loadMeta = async () => {
    try {
      const [cRes, aRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/meta/categories'),
        apiRequest<{ areas: Area[] }>('/meta/areas'),
      ]);
      if (cRes.categories.length > 0) setCategories(cRes.categories);
      if (aRes.areas.length > 0) setAreas(aRes.areas);
    } catch {
      // Fall back to MOCK_CATEGORIES / MOCK_AREAS when backend is offline
    }
  };

  useEffect(() => {
    loadMeta();
    const token = getStoredToken();
    if (token) {
      apiRequest<{ user: User }>('/auth/me')
        .then((res) => {
          setUser(res.user);
          setIsMockMode(false);
        })
        .catch(() => setStoredToken(null))
        .finally(() => setAuthChecked(true));
      return;
    }

    const savedMockRole = sessionStorage.getItem(MOCK_ROLE_STORAGE_KEY) as Role | null;
    if (savedMockRole && MOCK_ROLE_PROFILES[savedMockRole]) {
      setUser(MOCK_ROLE_PROFILES[savedMockRole].user);
      setIsMockMode(true);
    }
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (isMockMode) {
      setAllReports(MOCK_REPORTS);
      return;
    }
    apiRequest<{ reports: Report[] }>('/reports')
      .then((res) => setAllReports(res.reports))
      .catch(() => {});
  }, [user, refreshKey, isMockMode]);

  const triggerRefresh = () => {
    setRefreshKey((k) => k + 1);
    if (!isMockMode) {
      loadMeta();
    }
  };

  const enterMockRole = (role: Role) => {
    const profile = MOCK_ROLE_PROFILES[role];
    setStoredToken(null);
    sessionStorage.setItem(MOCK_ROLE_STORAGE_KEY, role);
    setIsMockMode(true);
    setUser(profile.user);
    setCategories(MOCK_CATEGORIES);
    setAreas(MOCK_AREAS);
    setAllReports(MOCK_REPORTS);
    navigate(homePathForRole(role));
  };

  const logout = () => {
    setStoredToken(null);
    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
    setIsMockMode(false);
    setUser(null);
    navigate('/login');
  };

  const menuBadges = useMemo(() => {
    if (!user) return {};
    const aiFlagged = allReports.filter((r) => r.aiFlagged && r.status !== 'DA_DONG').length;
    const overdue = allReports.filter((r) => r.isOverdue).length;
    let pendingTasks = 0;
    if (user.role === 'LEADER') {
      pendingTasks = allReports.filter(
        (r) => r.status === 'MOI_GUI' && (!user.area_id || r.areaId === user.area_id),
      ).length;
    } else if (user.role === 'OFFICER') {
      pendingTasks = allReports.filter(
        (r) =>
          r.assignedOfficerId === user.id &&
          ['DA_TIEP_NHAN', 'DANG_XU_LY', 'MO_LAI'].includes(r.status),
      ).length;
    }
    return { aiFlagged, overdue, pendingTasks };
  }, [allReports, user]);

  if (!authChecked) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Đang khởi tạo CityEye...</div>;
  }

  return (
    <>
      <AppLayout
        user={user}
        isMockMode={isMockMode}
        currentPath={location.pathname}
        onNavigate={(path) => navigate(path)}
        onOpenSubmit={() => {
          setSubmitDraft(null);
          setShowSubmitModal(true);
        }}
        onSelectReport={(id) => setSelectedReportId(id)}
        onSwitchMockRole={enterMockRole}
        onLogout={logout}
        refreshKey={refreshKey}
        menuBadges={menuBadges}
        mockNotifications={user ? MOCK_NOTIFICATIONS[user.role] : []}
      >
        <Routes>
          <Route
            path="/"
            element={
              <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
            }
          />
          <Route path="/blank" element={<BlankShellPage />} />
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to={homePathForRole(user.role)} replace />
              ) : (
                <LoginPage
                  areas={areas}
                  initialTab="login"
                  onLoggedIn={(u) => {
                    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
                    setIsMockMode(false);
                    setUser(u);
                    triggerRefresh();
                    navigate(homePathForRole(u.role));
                  }}
                  onEnterMockRole={enterMockRole}
                  onViewPublicMap={() => navigate('/map')}
                />
              )
            }
          />
          <Route
            path="/register"
            element={
              user ? (
                <Navigate to={homePathForRole(user.role)} replace />
              ) : (
                <LoginPage
                  areas={areas}
                  initialTab="register"
                  onLoggedIn={(u) => {
                    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
                    setIsMockMode(false);
                    setUser(u);
                    triggerRefresh();
                    navigate(homePathForRole(u.role));
                  }}
                  onEnterMockRole={enterMockRole}
                  onViewPublicMap={() => navigate('/map')}
                />
              )
            }
          />
          <Route
            path="/map"
            element={
              <PublicMapPage
                categories={categories}
                areas={areas}
                refreshKey={refreshKey}
                isMockMode={isMockMode}
                mockReports={allReports}
                onSelectReport={(id) => {
                  if (!user) {
                    navigate('/login');
                    return;
                  }
                  setSelectedReportId(id);
                }}
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              user ? (
                <Navigate to={homePathForRole(user.role)} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          {/* Citizen Routes */}
          <Route
            path="/citizen/reports"
            element={
              user ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Phản ánh của tôi"
                  presetOnlyMine={true}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/citizen/submit"
            element={
              user ? (
                <CitizenSubmitRoutePage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => {
                    setSubmitDraft(null);
                    setShowSubmitModal(true);
                  }}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          {/* Leader Routes */}
          <Route
            path="/leader/queue"
            element={
              user && (user.role === 'LEADER' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Hàng chờ Tổ trưởng khu phố"
                  presetOnlyMine={false}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/leader/flagged"
            element={
              user && (user.role === 'LEADER' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Phản ánh bị AI gắn cờ spam / trùng ảnh"
                  presetOnlyMine={false}
                  presetAiFlagged={true}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/leader/analytics"
            element={
              user && ['LEADER', 'SUPERVISOR', 'ADMIN'].includes(user.role) ? (
                <AnalyticsPage
                  user={user}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />

          {/* Officer Routes */}
          <Route
            path="/officer/tasks"
            element={
              user && (user.role === 'OFFICER' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Việc được giao (Cán bộ xử lý)"
                  presetOnlyMine={true}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/officer/history"
            element={
              user && (user.role === 'OFFICER' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Lịch sử việc đã hoàn thành"
                  presetOnlyMine={true}
                  presetStatus="HOAN_THANH,DA_DONG"
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />

          {/* Supervisor Routes */}
          <Route
            path="/supervisor/monitor"
            element={
              user && (user.role === 'SUPERVISOR' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Giám sát tiến độ toàn hệ thống"
                  presetOnlyMine={false}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/supervisor/sla-overdue"
            element={
              user && (user.role === 'SUPERVISOR' || user.role === 'ADMIN') ? (
                <DashboardPage
                  user={user}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  presetTitle="Cảnh báo phản ánh quá hạn SLA"
                  presetOnlyMine={false}
                  presetOverdue={true}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                  onOpenSubmit={() => setShowSubmitModal(true)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/supervisor/analytics"
            element={
              user && ['SUPERVISOR', 'ADMIN'].includes(user.role) ? (
                <AnalyticsPage
                  user={user}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/analytics"
            element={
              user?.role === 'ADMIN' ? (
                <AnalyticsPage
                  user={user}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route
            path="/admin/:tab"
            element={
              user?.role === 'ADMIN' ? (
                <AdminRouteWrapper isMockMode={isMockMode} onChanged={triggerRefresh} />
              ) : (
                <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />
              )
            }
          />
          <Route path="/admin" element={<Navigate to="/admin/users" replace />} />

          {/* Shared Detail & Profile */}
          <Route
            path="/reports/:id"
            element={
              user ? (
                <ReportRouteWrapper
                  user={user}
                  categories={categories}
                  allReports={allReports}
                  isMockMode={isMockMode}
                  onUpdated={triggerRefresh}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/profile"
            element={
              user ? (
                <ProfilePage
                  user={user}
                  areas={areas}
                  isMockMode={isMockMode}
                  onUserUpdated={(u) => setUser(u)}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>

      {showSubmitModal && user && (
        <SubmitReportModal
          categories={categories}
          areas={areas}
          initialDraft={submitDraft}
          isMockMode={isMockMode}
          onClose={() => setShowSubmitModal(false)}
          onSubmitted={triggerRefresh}
        />
      )}

      {selectedReportId != null && (
        <ReportDetailModal
          reportId={selectedReportId}
          user={user}
          categories={categories}
          allReports={allReports}
          isMockMode={isMockMode}
          onClose={() => setSelectedReportId(null)}
          onUpdated={triggerRefresh}
        />
      )}

      <ChatbotWidget
        isMockMode={isMockMode}
        onUseDraft={(draft) => {
          if (!user) {
            navigate('/login');
            return;
          }
          setSubmitDraft(draft);
          setShowSubmitModal(true);
        }}
      />
    </>
  );
}

function AdminRouteWrapper({
  onChanged,
  isMockMode,
}: {
  onChanged: () => void;
  isMockMode: boolean;
}) {
  const { tab } = useParams();
  const navigate = useNavigate();
  const mappedTab =
    tab === 'audit-logs'
      ? 'logs'
      : tab === 'users' ||
          tab === 'categories' ||
          tab === 'areas' ||
          tab === 'configs' ||
          tab === 'chatbot'
        ? tab
        : 'users';

  return (
    <AdminPage
      initialTab={mappedTab}
      isMockMode={isMockMode}
      onTabChange={(nextTab) =>
        navigate(`/admin/${nextTab === 'logs' ? 'audit-logs' : nextTab}`)
      }
      onChanged={onChanged}
    />
  );
}
