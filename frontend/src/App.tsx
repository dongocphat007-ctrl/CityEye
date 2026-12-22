import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { FilePlus2 } from 'lucide-react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  apiRequest,
  getStoredToken,
  getTokenExpirationMs,
  getTokenRole,
  isTokenExpired,
  setStoredToken,
  UNAUTHORIZED_EVENT,
} from './api/client';
import {
  applyMockReportAction,
  getMockHistoriesForReport,
  MOCK_AREAS,
  MOCK_CATEGORIES,
  MOCK_NOTIFICATIONS,
  MOCK_REPORTS,
  MOCK_ROLE_PROFILES,
} from './config/mockRoles';
import type { Area, Category, Report, ReportHistory, Role, User } from './types';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PublicMapPage } from './pages/PublicMapPage';
import { PublicStatsPage } from './pages/PublicStatsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AdminPage } from './pages/AdminPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForbiddenPage } from './pages/ForbiddenPage';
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
  mockHistoriesMap,
  onMockAction,
  onUpdated,
}: {
  user: User | null;
  categories: Category[];
  allReports: Report[];
  isMockMode: boolean;
  mockHistoriesMap: Record<number, ReportHistory[]>;
  onMockAction: (reportId: number, endpoint: string, body: Record<string, unknown>) => void;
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
      mockHistoriesMap={mockHistoriesMap}
      onMockAction={onMockAction}
      onClose={() => {
        if (window.history.length > 1) {
          navigate(-1);
        } else {
          navigate(user ? homePathForRole(user.role) : '/login');
        }
      }}
      onUpdated={onUpdated}
    />
  );
}

function RequireRole({
  user,
  effectiveRole,
  allowedRoles,
  children,
}: {
  user: User | null;
  effectiveRole: Role | null;
  allowedRoles: Role[];
  children: ReactElement;
}) {
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!effectiveRole || !allowedRoles.includes(effectiveRole)) {
    return (
      <Navigate
        to="/forbidden"
        replace
        state={{ from: location.pathname, requiredRoles: allowedRoles }}
      />
    );
  }
  return children;
}

export function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<User | null>(null);
  const [isMockMode, setIsMockMode] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>(MOCK_CATEGORIES);
  const [areas, setAreas] = useState<Area[]>(MOCK_AREAS);
  const [allReports, setAllReports] = useState<Report[]>(MOCK_REPORTS);
  const [mockHistoriesMap, setMockHistoriesMap] = useState<Record<number, ReportHistory[]>>({});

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
      if (isTokenExpired(token)) {
        setStoredToken(null);
        setAuthNotice('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        setAuthChecked(true);
        return;
      }
      apiRequest<{ user: User }>('/auth/me')
        .then((res) => {
          setUser(res.user);
          setIsMockMode(false);
        })
        .catch(() => {
          setStoredToken(null);
        })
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

  // Auto-logout on 401 Unauthorized or when JWT reaches its exp timestamp
  useEffect(() => {
    const handleUnauthorized = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string }>).detail;
      setStoredToken(null);
      sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
      setIsMockMode(false);
      setUser(null);
      setShowSubmitModal(false);
      setSelectedReportId(null);
      setAuthNotice(detail?.reason || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
      navigate('/login', { replace: true });
    };

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [navigate]);

  useEffect(() => {
    if (!user || isMockMode) return;
    const token = getStoredToken();
    if (!token) return;
    const expMs = getTokenExpirationMs(token);
    if (!expMs) return;

    const remainingMs = expMs - Date.now();
    if (remainingMs <= 0) {
      setStoredToken(null);
      setUser(null);
      setAuthNotice('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
      navigate('/login', { replace: true });
      return;
    }

    // Clamp to max 24h per timer tick to avoid 32-bit setTimeout overflow
    const delayMs = Math.min(remainingMs, 24 * 60 * 60 * 1000);
    const timer = window.setTimeout(() => {
      const latestToken = getStoredToken();
      if (latestToken && isTokenExpired(latestToken)) {
        setStoredToken(null);
        setUser(null);
        setShowSubmitModal(false);
        setSelectedReportId(null);
        setAuthNotice('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        navigate('/login', { replace: true });
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [user, isMockMode, navigate]);

  useEffect(() => {
    if (!user || isMockMode) return;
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
    setAllReports((prev) => (prev.length > 0 ? prev : MOCK_REPORTS));
    navigate(homePathForRole(role));
  };

  const handleMockCreated = (newReport: Report) => {
    setAllReports((prev) => [newReport, ...prev]);
    setMockHistoriesMap((prev) => ({
      ...prev,
      [newReport.id]: getMockHistoriesForReport(newReport),
    }));
  };

  const handleMockAction = (
    reportId: number,
    endpoint: string,
    body: Record<string, unknown>,
  ) => {
    if (!user) return;
    const result = applyMockReportAction({
      reports: allReports,
      historiesMap: mockHistoriesMap,
      reportId,
      user,
      categories,
      endpoint,
      body,
    });
    setAllReports(result.reports);
    setMockHistoriesMap(result.historiesMap);
  };

  const logout = () => {
    setStoredToken(null);
    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
    setIsMockMode(false);
    setUser(null);
    navigate('/login');
  };

  const effectiveRole: Role | null = useMemo(() => {
    if (!user) return null;
    if (isMockMode) return user.role;
    return getTokenRole(getStoredToken()) ?? user.role;
  }, [user, isMockMode]);

  const menuBadges = useMemo(() => {
    if (!user || !effectiveRole) return {};
    const aiFlagged = allReports.filter((r) => r.aiFlagged && r.status !== 'DA_DONG').length;
    const overdue = allReports.filter((r) => r.isOverdue).length;
    let pendingTasks = 0;
    if (effectiveRole === 'LEADER') {
      pendingTasks = allReports.filter(
        (r) => r.status === 'MOI_GUI' && (!user.area_id || r.areaId === user.area_id),
      ).length;
    } else if (effectiveRole === 'OFFICER') {
      pendingTasks = allReports.filter(
        (r) =>
          r.assignedOfficerId === user.id &&
          ['DA_TIEP_NHAN', 'DANG_XU_LY', 'MO_LAI'].includes(r.status),
      ).length;
    }
    return { aiFlagged, overdue, pendingTasks };
  }, [allReports, user, effectiveRole]);

  if (!authChecked) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Đang khởi tạo CityEye...</div>;
  }

  return (
    <>
      <AppLayout
        user={user}
        menuRole={effectiveRole}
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
                  authNotice={authNotice}
                  onClearNotice={() => setAuthNotice(null)}
                  onLoggedIn={(u) => {
                    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
                    setAuthNotice(null);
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
                  authNotice={authNotice}
                  onClearNotice={() => setAuthNotice(null)}
                  onLoggedIn={(u) => {
                    sessionStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
                    setAuthNotice(null);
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
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['CITIZEN']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/citizen/submit"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['CITIZEN']}>
                <CitizenSubmitRoutePage
                  user={user!}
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
              </RequireRole>
            }
          />

          {/* Leader Routes */}
          <Route
            path="/leader/queue"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['LEADER']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/leader/flagged"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['LEADER']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/leader/analytics"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['LEADER']}>
                <AnalyticsPage
                  user={user!}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              </RequireRole>
            }
          />

          {/* Officer Routes */}
          <Route
            path="/officer/tasks"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['OFFICER']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/officer/history"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['OFFICER']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />

          {/* Supervisor Routes */}
          <Route
            path="/supervisor/monitor"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['SUPERVISOR']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/supervisor/sla-overdue"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['SUPERVISOR']}>
                <DashboardPage
                  user={user!}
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
              </RequireRole>
            }
          />
          <Route
            path="/supervisor/analytics"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['SUPERVISOR']}>
                <AnalyticsPage
                  user={user!}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              </RequireRole>
            }
          />

          {/* Public Stats (No login required) */}
          <Route
            path="/public-stats"
            element={<PublicStatsPage isMockMode={isMockMode} mockReports={allReports} />}
          />

          {/* Admin Routes */}
          <Route
            path="/admin/analytics"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['ADMIN']}>
                <AnalyticsPage
                  user={user!}
                  categories={categories}
                  areas={areas}
                  refreshKey={refreshKey}
                  isMockMode={isMockMode}
                  mockReports={allReports}
                  onSelectReport={(id) => setSelectedReportId(id)}
                />
              </RequireRole>
            }
          />
          <Route
            path="/admin/:tab"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['ADMIN']}>
                <AdminRouteWrapper
                  isMockMode={isMockMode}
                  currentUserId={user?.id}
                  onChanged={triggerRefresh}
                />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireRole user={user} effectiveRole={effectiveRole} allowedRoles={['ADMIN']}>
                <Navigate to="/admin/users" replace />
              </RequireRole>
            }
          />

          <Route
            path="/forbidden"
            element={
              <ForbiddenPage
                currentRole={effectiveRole}
                homePath={effectiveRole ? homePathForRole(effectiveRole) : '/login'}
              />
            }
          />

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
                  mockHistoriesMap={mockHistoriesMap}
                  onMockAction={handleMockAction}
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
          currentUser={user}
          mockReports={allReports}
          onMockCreated={handleMockCreated}
          onMockMeToo={(id) => handleMockAction(id, `/reports/${id}/me-too`, {})}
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
          mockHistoriesMap={mockHistoriesMap}
          onMockAction={handleMockAction}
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
  currentUserId,
}: {
  onChanged: () => void;
  isMockMode: boolean;
  currentUserId?: number;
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
      currentUserId={currentUserId}
      onTabChange={(nextTab) =>
        navigate(`/admin/${nextTab === 'logs' ? 'audit-logs' : nextTab}`)
      }
      onChanged={onChanged}
    />
  );
}
