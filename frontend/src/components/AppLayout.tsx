import { useEffect, useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MOCK_ROLE_LIST,
  MOCK_ROLE_PROFILES,
} from '../config/mockRoles';
import {
  getMenuGroupsForRole,
  getMobilePrimaryItems,
  type RoleMenuItem,
} from '../config/roleMenus';
import type { NotificationItem, Role, User } from '../types';
import { NotificationBell } from './NotificationBell';
import { roleLabel } from './StatusBadge';

export function AppLayout({
  user,
  menuRole,
  isMockMode,
  currentPath,
  onNavigate,
  onOpenSubmit,
  onSelectReport,
  onSwitchMockRole,
  onLogout,
  refreshKey,
  menuBadges = {},
  mockNotifications,
  children,
}: {
  user: User | null;
  menuRole?: Role | null;
  isMockMode: boolean;
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenSubmit: () => void;
  onSelectReport: (reportId: number) => void;
  onSwitchMockRole: (role: Role) => void;
  onLogout: () => void;
  refreshKey: number;
  menuBadges?: {
    aiFlagged?: number;
    overdue?: number;
    pendingTasks?: number;
  };
  mockNotifications?: NotificationItem[];
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const effectiveRole = menuRole !== undefined ? menuRole : (user?.role ?? null);
  const menuGroups = getMenuGroupsForRole(effectiveRole);
  const mobileItems = getMobilePrimaryItems(effectiveRole);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentPath, user?.role]);

  // Close drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isItemActive = (item: RoleMenuItem) => {
    if (item.path === currentPath) return true;
    if (item.path !== '/' && item.path !== '/map' && currentPath.startsWith(`${item.path}/`)) {
      return true;
    }
    return false;
  };

  const getBadgeCount = (item: RoleMenuItem): number => {
    if (!item.badgeKey) return 0;
    return menuBadges[item.badgeKey] ?? 0;
  };

  const handleItemClick = (item: RoleMenuItem) => {
    setMobileMenuOpen(false);
    if (item.path === '/citizen/submit' && currentPath === '/citizen/submit') {
      onOpenSubmit();
      return;
    }
    onNavigate(item.path);
  };

  const activeProfile = user ? MOCK_ROLE_PROFILES[user.role] : null;
  const initials = user
    ? user.full_name
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : 'CE';

  const activeMenuLabel =
    menuGroups.flatMap((g) => g.items).find((i) => isItemActive(i))?.label ??
    'CityEye';

  return (
    <div className="app-shell">
      {/* Thanh trên (Topbar) */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <button
              type="button"
              className="icon-btn desktop-only-btn"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? 'Mở rộng menu bên' : 'Thu gọn menu bên'}
              title={sidebarCollapsed ? 'Mở rộng menu bên' : 'Thu gọn menu bên'}
            >
              {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>

            <div
              className="brand"
              onClick={() => {
                if (user) {
                  const first = menuGroups[0]?.items[0]?.path ?? '/map';
                  onNavigate(first);
                } else {
                  onNavigate('/login');
                }
              }}
            >
              <img src="/logo.svg" alt="CityEye" />
            </div>

            <span className="topbar-page-title">{activeMenuLabel}</span>
          </div>

          <div className="topbar-actions">
            {isMockMode && (
              <div className="role-switcher-pill" title="Chuyển nhanh 5 vai trò dữ liệu giả">
                <Sparkles size={14} className="role-switcher-icon" />
                <select
                  className="role-switcher-select"
                  aria-label="Chọn vai trò giả"
                  value={user?.role ?? 'CITIZEN'}
                  onChange={(e) => onSwitchMockRole(e.target.value as Role)}
                >
                  {MOCK_ROLE_LIST.map((r) => (
                    <option key={r.role} value={r.role}>
                      Demo: {r.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {user ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm topbar-submit-btn"
                  onClick={onOpenSubmit}
                >
                  <Plus size={15} />
                  <span className="hide-xs">Gửi phản ánh</span>
                </button>

                <NotificationBell
                  refreshKey={refreshKey}
                  onOpenReport={onSelectReport}
                  isMockMode={isMockMode}
                  mockItems={mockNotifications}
                />

                <div className="topbar-user-chip hide-sm">
                  <span className="user-avatar-sm">{initials}</span>
                  <div className="topbar-user-meta">
                    <span className="topbar-user-name">{user.full_name}</span>
                    <span className="topbar-user-role">
                      {roleLabel(user.role)}
                      {isMockMode ? ' · Dữ liệu giả' : ''}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onLogout}
                  title={isMockMode ? 'Thoát chế độ dữ liệu giả' : 'Đăng xuất'}
                  aria-label="Đăng xuất"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onSwitchMockRole('CITIZEN')}
                >
                  <Sparkles size={15} />
                  <span className="hide-xs">Thử 5 vai trò</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onNavigate('/login')}
                >
                  <LogIn size={15} />
                  <span>Đăng nhập</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Khung thân: Menu bên + Vùng nội dung */}
      <div className={`layout-body ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
        {mobileMenuOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Menu bên (Sidebar trên Desktop, Drawer trượt trên Mobile) */}
        <aside
          className={`sidebar ${mobileMenuOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}
          aria-label="Menu điều hướng theo vai trò"
        >
          <div className="sidebar-mobile-header">
            <img src="/logo.svg" alt="CityEye" style={{ height: 30 }} />
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu"
            >
              <X size={18} />
            </button>
          </div>

          {user ? (
            <div className="sidebar-user-card">
              <div
                className="sidebar-avatar"
                style={{
                  background: activeProfile?.accentBg ?? '#ccfbf1',
                  color: activeProfile?.accentColor ?? '#0f766e',
                }}
              >
                {initials}
              </div>
              {!sidebarCollapsed && (
                <div className="sidebar-user-info">
                  <div className="sidebar-user-name">{user.full_name}</div>
                  <div className="sidebar-user-badges">
                    <span
                      className="badge"
                      style={{
                        background: activeProfile?.accentBg ?? '#ccfbf1',
                        color: activeProfile?.accentColor ?? '#0f766e',
                      }}
                    >
                      {roleLabel(user.role)}
                    </span>
                    {isMockMode && (
                      <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>
                        Dữ liệu giả
                      </span>
                    )}
                  </div>
                  {(user.area_name || user.category_name) && (
                    <div className="sidebar-user-scope">
                      {[user.area_name, user.category_name].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="sidebar-user-card">
              <div className="sidebar-avatar" style={{ background: '#e2e8f0', color: '#334155' }}>
                CE
              </div>
              {!sidebarCollapsed && (
                <div className="sidebar-user-info">
                  <div className="sidebar-user-name">Khách tham quan</div>
                  <div className="sidebar-user-scope">Chế độ công khai</div>
                </div>
              )}
            </div>
          )}

          {/* Danh sách nhóm menu theo vai trò */}
          <nav className="sidebar-nav">
            {menuGroups.map((group) => (
              <div key={group.title} className="sidebar-group">
                {!sidebarCollapsed && <div className="sidebar-group-title">{group.title}</div>}
                <div className="sidebar-group-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item);
                    const badgeCount = getBadgeCount(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`sidebar-item ${active ? 'active' : ''}`}
                        onClick={() => handleItemClick(item)}
                        title={sidebarCollapsed ? item.label : undefined}
                      >
                        <Icon size={18} className="sidebar-item-icon" />
                        {!sidebarCollapsed && (
                          <>
                            <span className="sidebar-item-label">{item.label}</span>
                            {badgeCount > 0 && (
                              <span className="sidebar-item-badge">{badgeCount}</span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Bộ chuyển đổi nhanh 5 vai trò (chỉ hiện ở chế độ dữ liệu giả hoặc chưa đăng nhập) */}
          {!sidebarCollapsed && (isMockMode || !user) && (
            <div className="sidebar-role-box">
              <div className="sidebar-role-box-title">
                <Sparkles size={13} />
                <span>Khung 5 vai trò (Dữ liệu giả)</span>
              </div>
              <div className="sidebar-role-grid">
                {MOCK_ROLE_LIST.map((r) => {
                  const selected = isMockMode && user?.role === r.role;
                  return (
                    <button
                      key={r.role}
                      type="button"
                      className={`sidebar-role-chip ${selected ? 'active' : ''}`}
                      onClick={() => onSwitchMockRole(r.role)}
                      title={r.tagline}
                    >
                      {r.shortTitle}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Vùng nội dung chính */}
        <main className="main-content">
          {isMockMode && (
            <div className="mock-mode-banner">
              <div className="mock-mode-banner-info">
                <strong>Chế độ 5 vai trò giả:</strong>{' '}
                <span>{user ? roleLabel(user.role) : ''}</span>
                <span className="hide-sm" style={{ color: 'var(--text-muted)' }}>
                  {' '}
                  — {activeProfile?.tagline}
                </span>
              </div>
              <div className="mock-mode-banner-actions">
                <div className="mock-inline-roles" aria-label="Chuyển nhanh vai trò">
                  {MOCK_ROLE_LIST.map((r) => (
                    <button
                      key={r.role}
                      type="button"
                      className={`mock-inline-role-btn ${user?.role === r.role ? 'active' : ''}`}
                      onClick={() => onSwitchMockRole(r.role)}
                    >
                      {r.shortTitle}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-sm" onClick={onLogout}>
                  Đăng nhập thật
                </button>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Thanh điều hướng đáy cho điện thoại */}
      <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh trên điện thoại">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item);
          const badgeCount = getBadgeCount(item);
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-bottom-btn ${active ? 'active' : ''}`}
              onClick={() => handleItemClick(item)}
            >
              <span className="mobile-bottom-icon-wrap">
                <Icon size={18} />
                {badgeCount > 0 && <span className="mobile-bottom-dot">{badgeCount}</span>}
              </span>
              <span>{item.shortLabel ?? item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`mobile-bottom-btn ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(true)}
        >
          <span className="mobile-bottom-icon-wrap">
            <Menu size={18} />
          </span>
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
