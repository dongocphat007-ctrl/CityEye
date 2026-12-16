import { useEffect, useState, type FormEvent } from 'react';
import { MapPin, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { apiRequest, setStoredToken } from '../api/client';
import { MOCK_ROLE_LIST } from '../config/mockRoles';
import type { Area, Role, User } from '../types';

const DEMO_ACCOUNTS = [
  { username: 'nguoidan1', label: 'Người dân (Bà An)', desc: 'Gửi, theo dõi, đánh giá, mở lại' },
  { username: 'totruong1', label: 'Tổ trưởng KP1', desc: 'Xác minh, giao việc, lọc AI, gộp trùng' },
  { username: 'canbo_giaothong', label: 'Cán bộ Giao thông', desc: 'Nhận việc, cập nhật, ảnh sau + GPS' },
  { username: 'canbo_diennuoc', label: 'Cán bộ Điện/Nước', desc: 'Xử lý sự cố điện/nước' },
  { username: 'giamsat1', label: 'Giám sát viên', desc: 'Kiểm tra kết quả, nhắc SLA, phân công lại' },
  { username: 'admin', label: 'Admin cấp cao', desc: 'Quản trị user, SLA, cấu hình, xem ẩn danh' },
];

export function LoginPage({
  areas,
  initialTab = 'login',
  onLoggedIn,
  onEnterMockRole,
  onViewPublicMap,
}: {
  areas: Area[];
  initialTab?: 'login' | 'register';
  onLoggedIn: (user: User) => void;
  onEnterMockRole: (role: Role) => void;
  onViewPublicMap: () => void;
}) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [identifier, setIdentifier] = useState('nguoidan1');
  const [password, setPassword] = useState('Password123!');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [areaId, setAreaId] = useState<number>(areas.find((a) => a.type === 'QUARTER')?.id ?? 2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loginWithCredentials = async (userKey: string, pass: string) => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: userKey, password: pass }),
      });
      setStoredToken(res.token);
      onLoggedIn(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (tab === 'login') {
      await loginWithCredentials(identifier, password);
      return;
    }

    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        token?: string;
        user?: User;
        pendingApproval?: boolean;
        message?: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: identifier,
          email,
          password,
          fullName,
          phone,
          areaId,
        }),
      });
      if (res.pendingApproval) {
        setInfo(res.message ?? 'Đăng ký thành công, đang chờ Admin duyệt.');
        setTab('login');
      } else if (res.token && res.user) {
        setStoredToken(res.token);
        onLoggedIn(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 1020, margin: '28px auto', padding: '0 16px' }}>
      <div className="grid-2" style={{ alignItems: 'start', gap: 22 }}>
        <div className="card" style={{ padding: 26 }}>
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <img src="/logo.svg" alt="CityEye" style={{ height: 56 }} />
            <p style={{ color: 'var(--text-muted)', margin: '6px 0 0', fontSize: '0.9rem' }}>
              Hệ thống phản ánh hiện trường đô thị thông minh
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              className={`btn ${tab === 'login' ? 'btn-primary' : ''}`}
              style={{ flex: 1 }}
              onClick={() => setTab('login')}
            >
              <ShieldCheck size={16} /> Đăng nhập
            </button>
            <button
              type="button"
              className={`btn ${tab === 'register' ? 'btn-primary' : ''}`}
              style={{ flex: 1 }}
              onClick={() => setTab('register')}
            >
              <UserPlus size={16} /> Đăng ký Người dân
            </button>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}
          {info && (
            <div className="alert alert-success" style={{ marginBottom: 12 }}>
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">
                {tab === 'login' ? 'Tên đăng nhập hoặc Email' : 'Tên đăng nhập'}
              </label>
              <input
                className="input"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            {tab === 'register' && (
              <>
                <div className="form-group">
                  <label className="form-label">Họ và tên</label>
                  <input
                    className="input"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      className="input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số điện thoại</label>
                    <input
                      className="input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Khu phố cư trú</label>
                  <select
                    className="select"
                    value={areaId}
                    onChange={(e) => setAreaId(Number(e.target.value))}
                  >
                    {areas
                      .filter((a) => a.type === 'QUARTER')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label">Mật khẩu</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={loading}
              style={{ width: '100%' }}
            >
              {loading
                ? 'Đang xử lý...'
                : tab === 'login'
                  ? 'Đăng nhập hệ thống'
                  : 'Tạo tài khoản'}
            </button>
          </form>

          <button
            type="button"
            className="btn"
            style={{ width: '100%', marginTop: 10 }}
            onClick={onViewPublicMap}
          >
            <MapPin size={16} /> Xem Bản đồ phản ánh công khai (không cần đăng nhập)
          </button>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ padding: 22, borderColor: '#99f6e4', background: '#f0fdfa' }}>
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8, color: '#0f766e' }}>
              <Sparkles size={18} /> Khung menu 5 vai trò (Dữ liệu vai trò giả)
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
              Xem ngay layout chung và menu đầy đủ cho 5 vai trò trên desktop/điện thoại mà không cần chạy Backend.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {MOCK_ROLE_LIST.map((r) => (
                <button
                  key={r.role}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onEnterMockRole(r.role)}
                  style={{
                    background: '#ffffff',
                    borderColor: '#5eead4',
                    color: r.accentColor,
                    fontWeight: 600,
                  }}
                >
                  {r.shortTitle}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 22 }}>
            <h3 style={{ marginTop: 0 }}>Đăng nhập nhanh Backend (Database thật)</h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 0 }}>
              Mật khẩu chung cho các tài khoản mẫu: <code>Password123!</code>
            </p>
            <div style={{ display: 'grid', gap: 9 }}>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  className="btn"
                  disabled={loading}
                  onClick={() => loginWithCredentials(acc.username, 'Password123!')}
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    padding: '10px 14px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{acc.label}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {acc.desc}
                    </div>
                  </div>
                  <span className="badge" style={{ background: '#ccfbf1', color: '#0f766e' }}>
                    @{acc.username}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
