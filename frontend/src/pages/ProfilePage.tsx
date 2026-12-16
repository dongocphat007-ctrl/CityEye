import { useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';
import type { Area, User } from '../types';
import { roleLabel } from '../components/StatusBadge';

export function ProfilePage({
  user,
  areas,
  onUserUpdated,
  isMockMode = false,
}: {
  user: User;
  areas: Area[];
  onUserUpdated: (user: User) => void;
  isMockMode?: boolean;
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [areaId, setAreaId] = useState<number>(user.area_id ?? 2);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (isMockMode) {
      const areaName = areas.find((a) => a.id === areaId)?.name ?? user.area_name;
      onUserUpdated({ ...user, full_name: fullName, phone, area_id: areaId, area_name: areaName });
      setMsg('Đã cập nhật hồ sơ (trên dữ liệu giả).');
      return;
    }
    try {
      const res = await apiRequest<{ user: User }>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, areaId }),
      });
      onUserUpdated(res.user);
      setMsg('Đã cập nhật thông tin hồ sơ.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi cập nhật hồ sơ');
    }
  };

  const changePass = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (isMockMode) {
      setOldPassword('');
      setNewPassword('');
      setMsg('Đổi mật khẩu mô phỏng thành công (chế độ dữ liệu giả).');
      return;
    }
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      setOldPassword('');
      setNewPassword('');
      setMsg('Đổi mật khẩu thành công.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi đổi mật khẩu');
    }
  };

  return (
    <div style={{ maxWidth: 840, margin: '0 auto', display: 'grid', gap: 16 }}>
      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="grid-2">
        <form className="card" onSubmit={saveProfile}>
          <h3 style={{ marginTop: 0 }}>Thông tin cá nhân</h3>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            Tài khoản: <strong>@{user.username}</strong> · Vai trò:{' '}
            <strong>{roleLabel(user.role)}</strong>
          </div>
          <div className="form-group">
            <label className="form-label">Họ và tên</label>
            <input
              className="input"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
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
          <div className="form-group">
            <label className="form-label">Khu vực</label>
            <select
              className="select"
              value={areaId}
              onChange={(e) => setAreaId(Number(e.target.value))}
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-primary" type="submit">
            Lưu thay đổi
          </button>
        </form>

        <form className="card" onSubmit={changePass}>
          <h3 style={{ marginTop: 0 }}>Đổi mật khẩu</h3>
          <div className="form-group">
            <label className="form-label">Mật khẩu hiện tại</label>
            <input
              className="input"
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mật khẩu mới (&gt;= 6 ký tự)</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit">
            Cập nhật mật khẩu
          </button>
        </form>
      </div>
    </div>
  );
}
