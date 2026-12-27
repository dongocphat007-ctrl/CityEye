import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Lock, Play, Plus, Trash2, Unlock, UserCheck } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  MOCK_ADMIN_CONFIGS,
  MOCK_ADMIN_LOGS,
  MOCK_ADMIN_USERS,
  MOCK_AREAS,
  MOCK_CATEGORIES,
  MOCK_CHATBOT_FAQS,
} from '../config/mockRoles';
import type { Area, Category, Role, User } from '../types';

type AdminTab = 'users' | 'categories' | 'areas' | 'configs' | 'logs' | 'chatbot';

interface ConfigItem {
  key: string;
  value: string;
  description: string;
}

interface AuditLogItem {
  id: number;
  username: string | null;
  full_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

interface FaqItem {
  id: number;
  keywords: string;
  question: string;
  answer: string;
}

export function AdminPage({
  onChanged,
  initialTab = 'users',
  onTabChange,
  isMockMode = false,
  currentUserId,
}: {
  onChanged: () => void;
  initialTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
  isMockMode?: boolean;
  currentUserId?: number;
}) {
  const [tab, setTab] = useState<AdminTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [userFilterStatus, setUserFilterStatus] = useState<string>('');
  const [userFilterRole, setUserFilterRole] = useState<string>('');
  const [userSearch, setUserSearch] = useState('');

  // Forms
  const [newUser, setNewUser] = useState({
    username: '',
    email: '',
    password: 'Password123!',
    fullName: '',
    phone: '',
    role: 'OFFICER' as Role,
    areaId: 2,
    categoryId: 1,
    isSuperAdmin: false,
  });
  const [newCat, setNewCat] = useState({
    code: '',
    name: '',
    slaDays: 2,
    isSensitive: false,
    color: '#0d9488',
  });
  const [newArea, setNewArea] = useState({
    code: '',
    name: '',
    type: 'QUARTER' as 'WARD' | 'QUARTER' | 'GROUP',
    parentId: '' as string,
  });
  const [newFaq, setNewFaq] = useState({ keywords: '', question: '', answer: '' });

  const loadAll = async () => {
    if (isMockMode) {
      setUsers(MOCK_ADMIN_USERS);
      setCategories(MOCK_CATEGORIES);
      setAreas(MOCK_AREAS);
      setConfigs(MOCK_ADMIN_CONFIGS);
      setLogs(MOCK_ADMIN_LOGS);
      setFaqs(MOCK_CHATBOT_FAQS);
      return;
    }
    try {
      const [uRes, cRes, aRes, cfgRes, lRes, fRes] = await Promise.all([
        apiRequest<{ users: User[] }>('/admin/users'),
        apiRequest<{ categories: Category[] }>('/admin/categories'),
        apiRequest<{ areas: Area[] }>('/admin/areas'),
        apiRequest<{ items: ConfigItem[] }>('/admin/configs'),
        apiRequest<{ logs: AuditLogItem[] }>('/admin/audit-logs'),
        apiRequest<{ faqs: FaqItem[] }>('/admin/chatbot-faqs'),
      ]);
      setUsers(uRes.users);
      setCategories(cRes.categories);
      setAreas(aRes.areas);
      setConfigs(cfgRes.items);
      setLogs(lRes.logs);
      setFaqs(fRes.faqs);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi tải dữ liệu quản trị');
    }
  };

  useEffect(() => {
    loadAll();
  }, [isMockMode]);

  const flash = (text: string, reload = true) => {
    setMsg(text);
    setErr(null);
    if (reload && !isMockMode) {
      loadAll();
      onChanged();
    }
  };

  const createUser = async (e: FormEvent) => {
    e.preventDefault();
    if (isMockMode) {
      setUsers((prev) => [
        {
          id: Date.now(),
          username: newUser.username.trim().toLowerCase(),
          email: newUser.email.trim().toLowerCase(),
          full_name: newUser.fullName.trim(),
          phone: newUser.phone.trim() || null,
          role: newUser.role,
          area_id: newUser.areaId,
          category_id: newUser.role === 'OFFICER' ? newUser.categoryId : null,
          is_super_admin: newUser.role === 'ADMIN' && newUser.isSuperAdmin ? 1 : 0,
          status: 'ACTIVE',
          area_name: areas.find((a) => a.id === newUser.areaId)?.name ?? null,
          category_name:
            newUser.role === 'OFFICER'
              ? categories.find((c) => c.id === newUser.categoryId)?.name ?? null
              : null,
        },
        ...prev,
      ]);
      setNewUser({ ...newUser, username: '', email: '', fullName: '', phone: '', isSuperAdmin: false });
      flash('Đã tạo tài khoản mẫu (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          ...newUser,
          categoryId: newUser.role === 'OFFICER' ? newUser.categoryId : null,
          isSuperAdmin: newUser.role === 'ADMIN' ? newUser.isSuperAdmin : false,
        }),
      });
      setNewUser({ ...newUser, username: '', email: '', fullName: '', phone: '', isSuperAdmin: false });
      flash('Đã tạo tài khoản mới.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi tạo tài khoản');
    }
  };

  const updateUserField = async (id: number, payload: Record<string, unknown>, customMsg?: string) => {
    if (isMockMode) {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== id) return u;
          const next = { ...u, ...payload } as User;
          if (payload.role && payload.role !== 'OFFICER' && !('categoryId' in payload)) {
            next.category_id = null;
            next.category_name = null;
          }
          if ('areaId' in payload) {
            const aid = payload.areaId ? Number(payload.areaId) : null;
            next.area_id = aid;
            next.area_name = aid ? areas.find((a) => a.id === aid)?.name ?? null : null;
          }
          if ('categoryId' in payload) {
            const cid = payload.categoryId ? Number(payload.categoryId) : null;
            next.category_id = cid;
            next.category_name = cid ? categories.find((c) => c.id === cid)?.name ?? null : null;
          }
          return next;
        }),
      );
      flash(customMsg ?? 'Đã cập nhật tài khoản (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      flash(customMsg ?? 'Đã cập nhật tài khoản.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi cập nhật tài khoản');
    }
  };

  const handleResetPassword = async (u: User) => {
    const nextPass = window.prompt(
      `Nhập mật khẩu mới (>= 6 ký tự) cho tài khoản @${u.username}:`,
      'Password123!',
    );
    if (!nextPass) return;
    if (nextPass.trim().length < 6) {
      setErr('Mật khẩu đặt lại phải có ít nhất 6 ký tự.');
      return;
    }
    await updateUserField(
      u.id,
      { resetPassword: nextPass.trim() },
      `Đã đặt lại mật khẩu cho @${u.username}.`,
    );
  };

  const createCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (isMockMode) {
      setCategories((prev) => [
        ...prev,
        {
          id: Date.now(),
          code: newCat.code.trim().toUpperCase(),
          name: newCat.name.trim(),
          description: '',
          sla_days: newCat.slaDays,
          is_sensitive: newCat.isSensitive ? 1 : 0,
          is_active: 1,
          color: newCat.color,
        },
      ]);
      setNewCat({ code: '', name: '', slaDays: 2, isSensitive: false, color: '#0d9488' });
      flash('Đã thêm lĩnh vực (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest('/admin/categories', { method: 'POST', body: JSON.stringify(newCat) });
      setNewCat({ code: '', name: '', slaDays: 2, isSensitive: false, color: '#0d9488' });
      flash('Đã thêm lĩnh vực mới.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi thêm lĩnh vực');
    }
  };

  const updateCategory = async (id: number, payload: Record<string, unknown>) => {
    if (isMockMode) {
      setCategories((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          return {
            ...c,
            name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : c.name,
            sla_days: typeof payload.slaDays === 'number' ? payload.slaDays : c.sla_days,
            is_sensitive:
              typeof payload.isSensitive === 'boolean' ? (payload.isSensitive ? 1 : 0) : c.is_sensitive,
            is_active:
              typeof payload.isActive === 'boolean' ? (payload.isActive ? 1 : 0) : c.is_active,
          };
        }),
      );
      flash('Đã cập nhật lĩnh vực (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest(`/admin/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      flash('Đã cập nhật lĩnh vực.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi cập nhật lĩnh vực');
    }
  };

  const createArea = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedParentId =
      newArea.type === 'WARD' ? null : newArea.parentId ? Number(newArea.parentId) : null;
    if (isMockMode) {
      setAreas((prev) => [
        ...prev,
        {
          id: Date.now(),
          code: newArea.code.trim().toUpperCase(),
          name: newArea.name.trim(),
          type: newArea.type,
          parent_id: resolvedParentId,
          center_lat: 10.777,
          center_lng: 106.701,
        },
      ]);
      setNewArea({ code: '', name: '', type: 'QUARTER', parentId: '' });
      flash('Đã thêm khu vực (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest('/admin/areas', {
        method: 'POST',
        body: JSON.stringify({
          code: newArea.code,
          name: newArea.name,
          type: newArea.type,
          parentId: resolvedParentId,
        }),
      });
      setNewArea({ code: '', name: '', type: 'QUARTER', parentId: '' });
      flash('Đã thêm khu vực.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi thêm khu vực');
    }
  };

  const saveConfigs = async () => {
    if (isMockMode) {
      flash('Đã lưu cấu hình (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      const updates: Record<string, string> = {};
      for (const c of configs) updates[c.key] = c.value;
      await apiRequest('/admin/configs', { method: 'PATCH', body: JSON.stringify({ updates }) });
      flash('Đã lưu cấu hình hệ thống.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi lưu cấu hình');
    }
  };

  const runAutoClose = async () => {
    if (isMockMode) {
      flash('Mô phỏng tác vụ tự đóng: 0 phản ánh quá hạn xác nhận.', false);
      return;
    }
    try {
      const res = await apiRequest<{ closedCount: number }>('/admin/run-auto-close', {
        method: 'POST',
      });
      flash(`Đã chạy tác vụ tự đóng: ${res.closedCount} phản ánh được đóng.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi chạy tự đóng');
    }
  };

  const addFaq = async (e: FormEvent) => {
    e.preventDefault();
    if (isMockMode) {
      setFaqs((prev) => [...prev, { id: Date.now(), ...newFaq }]);
      setNewFaq({ keywords: '', question: '', answer: '' });
      flash('Đã thêm FAQ (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest('/admin/chatbot-faqs', { method: 'POST', body: JSON.stringify(newFaq) });
      setNewFaq({ keywords: '', question: '', answer: '' });
      flash('Đã thêm câu hỏi mẫu cho chatbot.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi thêm FAQ');
    }
  };

  const deleteFaq = async (id: number) => {
    if (isMockMode) {
      setFaqs((prev) => prev.filter((f) => f.id !== id));
      flash('Đã xóa FAQ (chế độ dữ liệu giả).', false);
      return;
    }
    try {
      await apiRequest(`/admin/chatbot-faqs/${id}`, { method: 'DELETE' });
      flash('Đã xóa FAQ.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi xóa FAQ');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (userFilterStatus && u.status !== userFilterStatus) return false;
    if (userFilterRole && u.role !== userFilterRole) return false;
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      return (
        u.username.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const userCounts = {
    total: users.length,
    active: users.filter((u) => u.status === 'ACTIVE').length,
    pending: users.filter((u) => u.status === 'PENDING').length,
    locked: users.filter((u) => u.status === 'LOCKED').length,
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Quản trị hệ thống CityEye</h2>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              ['users', 'Tài khoản & Quyền'],
              ['categories', 'Lĩnh vực & SLA'],
              ['areas', 'Khu vực'],
              ['configs', 'Cấu hình quy tắc'],
              ['logs', 'Nhật ký hệ thống'],
              ['chatbot', 'Nội dung Chatbot'],
            ] as [AdminTab, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              className={`btn btn-sm ${tab === k ? 'btn-primary' : ''}`}
              onClick={() => {
                setTab(k);
                onTabChange?.(k);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      {tab === 'users' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="grid-4">
            <div className="stat-card">
              <span className="stat-label">Tổng số tài khoản</span>
              <span className="stat-value">{userCounts.total}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Đang hoạt động</span>
              <span className="stat-value" style={{ color: '#15803d' }}>
                {userCounts.active}
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Chờ Admin duyệt</span>
              <span className="stat-value" style={{ color: '#d97706' }}>
                {userCounts.pending}
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Đang bị khóa</span>
              <span className="stat-value" style={{ color: '#dc2626' }}>
                {userCounts.locked}
              </span>
            </div>
          </div>

          <form className="card" onSubmit={createUser}>
            <h3 style={{ marginTop: 0 }}>Tạo tài khoản mới</h3>
            <div className="grid-4">
              <input
                className="input"
                required
                minLength={3}
                placeholder="Username (>=3 ký tự)"
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              />
              <input
                className="input"
                type="email"
                required
                placeholder="Email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
              <input
                className="input"
                required
                minLength={2}
                placeholder="Họ và tên"
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
              />
              <select
                className="select"
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as Role })}
              >
                <option value="CITIZEN">Người dân</option>
                <option value="LEADER">Tổ trưởng khu phố</option>
                <option value="OFFICER">Cán bộ xử lý</option>
                <option value="SUPERVISOR">Giám sát viên</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="input"
                style={{ width: 'auto', minWidth: 140 }}
                placeholder="SĐT (tùy chọn)"
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
              />
              <input
                className="input"
                style={{ width: 'auto', minWidth: 150 }}
                type="password"
                minLength={6}
                required
                placeholder="Mật khẩu (>=6)"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              />
              <select
                className="select"
                style={{ width: 'auto' }}
                value={newUser.areaId}
                onChange={(e) => setNewUser({ ...newUser, areaId: Number(e.target.value) })}
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {newUser.role === 'OFFICER' && (
                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={newUser.categoryId}
                  onChange={(e) => setNewUser({ ...newUser, categoryId: Number(e.target.value) })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Lĩnh vực: {c.name}
                    </option>
                  ))}
                </select>
              )}
              {newUser.role === 'ADMIN' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem' }}>
                  <input
                    type="checkbox"
                    checked={newUser.isSuperAdmin}
                    onChange={(e) => setNewUser({ ...newUser, isSuperAdmin: e.target.checked })}
                  />
                  Super Admin (xem ẩn danh)
                </label>
              )}
              <button className="btn btn-primary btn-sm" type="submit">
                <Plus size={14} /> Tạo tài khoản
              </button>
            </div>
          </form>

          <div className="card">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
              <input
                className="input"
                style={{ flex: '1 1 200px', maxWidth: 280 }}
                placeholder="Tìm username, họ tên, email, SĐT..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
              <select
                className="select"
                style={{ width: 'auto' }}
                value={userFilterRole}
                onChange={(e) => setUserFilterRole(e.target.value)}
              >
                <option value="">Tất cả vai trò</option>
                <option value="CITIZEN">Người dân</option>
                <option value="LEADER">Tổ trưởng KP</option>
                <option value="OFFICER">Cán bộ xử lý</option>
                <option value="SUPERVISOR">Giám sát viên</option>
                <option value="ADMIN">Admin</option>
              </select>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={userFilterStatus}
                onChange={(e) => setUserFilterStatus(e.target.value)}
              >
                <option value="">Mọi trạng thái</option>
                <option value="ACTIVE">ACTIVE (Đang hoạt động)</option>
                <option value="PENDING">PENDING (Chờ duyệt)</option>
                <option value="LOCKED">LOCKED (Đã khóa)</option>
              </select>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Họ tên &amp; Liên hệ</th>
                    <th>Vai trò</th>
                    <th>Khu vực</th>
                    <th>Lĩnh vực (Cán bộ)</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                        Không tìm thấy tài khoản nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = currentUserId != null && u.id === currentUserId;
                      return (
                        <tr key={u.id}>
                          <td>
                            <strong>@{u.username}</strong>
                            {u.is_super_admin === 1 && (
                              <span className="badge" style={{ marginLeft: 6, background: '#fee2e2', color: '#991b1b' }}>
                                Super
                              </span>
                            )}
                            {isSelf && (
                              <span className="badge" style={{ marginLeft: 6, background: '#e0f2fe', color: '#0369a1' }}>
                                Bạn
                              </span>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{u.full_name}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {u.email}
                              {u.phone ? ` · ${u.phone}` : ''}
                            </div>
                          </td>
                          <td>
                            <select
                              className="select"
                              style={{ minWidth: 145 }}
                              value={u.role}
                              disabled={isSelf}
                              title={isSelf ? 'Không thể tự đổi vai trò tài khoản đang đăng nhập' : 'Gán vai trò'}
                              onChange={(e) =>
                                updateUserField(
                                  u.id,
                                  { role: e.target.value },
                                  `Đã gán vai trò ${e.target.value} cho @${u.username}.`,
                                )
                              }
                            >
                              <option value="CITIZEN">Người dân (CITIZEN)</option>
                              <option value="LEADER">Tổ trưởng (LEADER)</option>
                              <option value="OFFICER">Cán bộ (OFFICER)</option>
                              <option value="SUPERVISOR">Giám sát (SUPERVISOR)</option>
                              <option value="ADMIN">Admin (ADMIN)</option>
                            </select>
                          </td>
                          <td>
                            <select
                              className="select"
                              style={{ minWidth: 130 }}
                              value={u.area_id ?? ''}
                              onChange={(e) =>
                                updateUserField(
                                  u.id,
                                  { areaId: e.target.value ? Number(e.target.value) : null },
                                  `Đã cập nhật khu vực cho @${u.username}.`,
                                )
                              }
                            >
                              <option value="">— Chưa gán —</option>
                              {areas.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              className="select"
                              style={{ minWidth: 140 }}
                              value={u.category_id ?? ''}
                              disabled={u.role !== 'OFFICER'}
                              onChange={(e) =>
                                updateUserField(
                                  u.id,
                                  { categoryId: e.target.value ? Number(e.target.value) : null },
                                  `Đã gán lĩnh vực cho @${u.username}.`,
                                )
                              }
                            >
                              <option value="">—</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={{
                                background:
                                  u.status === 'ACTIVE'
                                    ? '#dcfce7'
                                    : u.status === 'PENDING'
                                      ? '#fef3c7'
                                      : '#fee2e2',
                                color:
                                  u.status === 'ACTIVE'
                                    ? '#15803d'
                                    : u.status === 'PENDING'
                                      ? '#b45309'
                                      : '#b91c1c',
                              }}
                            >
                              {u.status === 'ACTIVE'
                                ? 'Đang hoạt động'
                                : u.status === 'PENDING'
                                  ? 'Chờ duyệt'
                                  : 'Đã khóa'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {u.status === 'PENDING' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  onClick={() =>
                                    updateUserField(
                                      u.id,
                                      { status: 'ACTIVE' },
                                      `Đã duyệt kích hoạt tài khoản @${u.username}.`,
                                    )
                                  }
                                >
                                  <UserCheck size={13} /> Duyệt
                                </button>
                              )}
                              {u.status === 'LOCKED' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  onClick={() =>
                                    updateUserField(
                                      u.id,
                                      { status: 'ACTIVE' },
                                      `Đã mở khóa tài khoản @${u.username}.`,
                                    )
                                  }
                                >
                                  <Unlock size={13} /> Mở khóa
                                </button>
                              )}
                              {u.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  disabled={isSelf}
                                  title={
                                    isSelf
                                      ? 'Không thể tự khóa tài khoản đang đăng nhập'
                                      : 'Khóa tài khoản'
                                  }
                                  onClick={() =>
                                    updateUserField(
                                      u.id,
                                      { status: 'LOCKED' },
                                      `Đã khóa tài khoản @${u.username}.`,
                                    )
                                  }
                                >
                                  <Lock size={13} /> Khóa
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleResetPassword(u)}
                                title="Đặt lại mật khẩu"
                              >
                                <KeyRound size={13} /> Mật khẩu
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="card" onSubmit={createCategory}>
            <h3 style={{ marginTop: 0 }}>Thêm lĩnh vực mới</h3>
            <div className="grid-4">
              <input
                className="input"
                required
                placeholder="Mã (vd: LIGHTING)"
                value={newCat.code}
                onChange={(e) => setNewCat({ ...newCat, code: e.target.value })}
              />
              <input
                className="input"
                required
                placeholder="Tên lĩnh vực"
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
              />
              <input
                className="input"
                type="number"
                min={1}
                value={newCat.slaDays}
                onChange={(e) => setNewCat({ ...newCat, slaDays: Number(e.target.value) })}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={newCat.isSensitive}
                  onChange={(e) => setNewCat({ ...newCat, isSensitive: e.target.checked })}
                />
                Nhóm nhạy cảm
              </label>
            </div>
            <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} type="submit">
              <Plus size={14} /> Thêm lĩnh vực
            </button>
          </form>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên lĩnh vực</th>
                  <th>SLA (ngày)</th>
                  <th>Nhạy cảm</th>
                  <th>Hiển thị</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>{c.code}</td>
                    <td>
                      <input
                        key={`${c.id}-name-${c.name}`}
                        className="input"
                        style={{ minWidth: 180 }}
                        defaultValue={c.name}
                        aria-label={`Tên lĩnh vực ${c.code}`}
                        onBlur={(e) => {
                          const nextName = e.target.value.trim();
                          if (nextName && nextName !== c.name) {
                            updateCategory(c.id, { name: nextName });
                          }
                        }}
                      />
                    </td>
                    <td>
                      <input
                        key={`${c.id}-${c.sla_days}`}
                        className="input"
                        style={{ width: 80 }}
                        type="number"
                        min={1}
                        defaultValue={c.sla_days}
                        onBlur={(e) => {
                          const nextVal = Number(e.target.value);
                          if (nextVal > 0 && nextVal !== c.sla_days) {
                            updateCategory(c.id, { slaDays: nextVal });
                          }
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={c.is_sensitive === 1}
                        onChange={(e) =>
                          updateCategory(c.id, { isSensitive: e.target.checked })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={c.is_active === 1}
                        onChange={(e) =>
                          updateCategory(c.id, { isActive: e.target.checked })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'areas' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="card" onSubmit={createArea}>
            <h3 style={{ marginTop: 0 }}>Thêm khu vực</h3>
            <div className="grid-4">
              <input
                className="input"
                required
                placeholder="Mã (vd: TO3_KP1)"
                value={newArea.code}
                onChange={(e) => setNewArea({ ...newArea, code: e.target.value })}
              />
              <input
                className="input"
                required
                placeholder="Tên khu vực"
                value={newArea.name}
                onChange={(e) => setNewArea({ ...newArea, name: e.target.value })}
              />
              <select
                className="select"
                value={newArea.type}
                onChange={(e) =>
                  setNewArea({
                    ...newArea,
                    type: e.target.value as 'WARD' | 'QUARTER' | 'GROUP',
                    parentId: '',
                  })
                }
              >
                <option value="WARD">Cấp 1: Phường</option>
                <option value="QUARTER">Cấp 2: Khu phố</option>
                <option value="GROUP">Cấp 3: Tổ dân phố</option>
              </select>
              <select
                className="select"
                disabled={newArea.type === 'WARD'}
                value={newArea.parentId}
                onChange={(e) => setNewArea({ ...newArea, parentId: e.target.value })}
              >
                <option value="">
                  {newArea.type === 'WARD'
                    ? 'Cấp cao nhất (Phường)'
                    : newArea.type === 'QUARTER'
                      ? '-- Chọn Phường trực thuộc --'
                      : '-- Chọn Khu phố trực thuộc --'}
                </option>
                {areas
                  .filter((p) =>
                    newArea.type === 'QUARTER'
                      ? p.type === 'WARD'
                      : newArea.type === 'GROUP'
                        ? p.type === 'QUARTER'
                        : false,
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
              </select>
            </div>
            <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} type="submit">
              <Plus size={14} /> Thêm khu vực
            </button>
          </form>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên khu vực (3 cấp)</th>
                  <th>Cấp</th>
                  <th>Trực thuộc</th>
                  <th>Tọa độ trung tâm</th>
                  <th>Tổ trưởng phụ trách</th>
                </tr>
              </thead>
              <tbody>
                {areas.map((a) => {
                  const leaders = users.filter((u) => u.role === 'LEADER');
                  const assignedLeaders = leaders.filter((u) => u.area_id === a.id);
                  const currentLeaderId = assignedLeaders[0]?.id ?? '';
                  const parentArea = a.parent_id ? areas.find((p) => p.id === a.parent_id) : null;
                  const indent = a.type === 'WARD' ? 0 : a.type === 'QUARTER' ? 14 : 28;
                  return (
                    <tr key={a.id}>
                      <td>{a.code}</td>
                      <td>
                        <span style={{ paddingLeft: indent, fontWeight: a.type === 'WARD' ? 700 : 500 }}>
                          {a.type === 'GROUP' ? '↳ ' : a.type === 'QUARTER' ? '├ ' : ''}
                          {a.name}
                        </span>
                      </td>
                      <td>
                        {a.type === 'WARD'
                          ? 'Cấp 1 · Phường'
                          : a.type === 'QUARTER'
                            ? 'Cấp 2 · Khu phố'
                            : 'Cấp 3 · Tổ dân phố'}
                      </td>
                      <td>{parentArea ? parentArea.name : '—'}</td>
                      <td>
                        {a.center_lat}, {a.center_lng}
                      </td>
                      <td>
                        {a.type === 'WARD' ? (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                            Cấp phường
                          </span>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <select
                              className="select"
                              style={{ minWidth: 170 }}
                              aria-label={`Gán Tổ trưởng cho ${a.name}`}
                              value={currentLeaderId}
                              onChange={(e) => {
                                const nextId = Number(e.target.value);
                                if (!nextId) return;
                                updateUserField(
                                  nextId,
                                  { areaId: a.id },
                                  `Đã gán Tổ trưởng phụ trách ${a.name}.`,
                                );
                              }}
                            >
                              <option value="">-- Chọn Tổ trưởng --</option>
                              {leaders.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.full_name} (@{l.username})
                                </option>
                              ))}
                            </select>
                            {assignedLeaders.length > 1 && (
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                +{assignedLeaders.length - 1} Tổ trưởng khác
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'configs' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Cấu hình tham số vận hành</h3>
            <button className="btn btn-warning btn-sm" onClick={runAutoClose}>
              <Play size={14} /> Chạy tự động đóng quá N ngày
            </button>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {configs.map((cfg) => (
              <div key={cfg.key} className="grid-2" style={{ alignItems: 'center' }}>
                <div>
                  <strong>{cfg.key}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {cfg.description}
                  </div>
                </div>
                <input
                  className="input"
                  value={cfg.value}
                  onChange={(e) =>
                    setConfigs((prev) =>
                      prev.map((x) =>
                        x.key === cfg.key ? { ...x, value: e.target.value } : x,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={saveConfigs}>
            Lưu cấu hình
          </button>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Tài khoản</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{new Date(l.created_at).toLocaleString('vi-VN')}</td>
                  <td>{l.full_name ?? l.username ?? 'Hệ thống'}</td>
                  <td>
                    <code>{l.action}</code>
                  </td>
                  <td>
                    {l.entity_type} #{l.entity_id ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'chatbot' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="card" onSubmit={addFaq}>
            <h3 style={{ marginTop: 0 }}>Thêm kịch bản FAQ Chatbot</h3>
            <div className="form-group">
              <label className="form-label">Từ khóa (ngăn cách bởi dấu phẩy)</label>
              <input
                className="input"
                required
                value={newFaq.keywords}
                onChange={(e) => setNewFaq({ ...newFaq, keywords: e.target.value })}
                placeholder="điện,chiếu sáng,cúp điện"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Câu hỏi mẫu</label>
              <input
                className="input"
                required
                value={newFaq.question}
                onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Câu trả lời</label>
              <textarea
                className="textarea"
                rows={2}
                required
                value={newFaq.answer}
                onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
              />
            </div>
            <button className="btn btn-primary btn-sm" type="submit">
              <Plus size={14} /> Thêm FAQ
            </button>
          </form>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Từ khóa</th>
                  <th>Câu hỏi</th>
                  <th>Trả lời</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {faqs.map((f) => (
                  <tr key={f.id}>
                    <td>{f.keywords}</td>
                    <td>{f.question}</td>
                    <td>{f.answer}</td>
                    <td>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteFaq(f.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
