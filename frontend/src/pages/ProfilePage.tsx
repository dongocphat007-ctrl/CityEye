import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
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
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setFullName(user.full_name);
    setPhone(user.phone ?? '');
    setAreaId(user.area_id ?? areas[0]?.id ?? 2);
    setMsg(null);
    setErr(null);
  }, [user.id, user.full_name, user.phone, user.area_id, areas]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (fullName.trim().length < 2) {
      setErr('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }
    if (isMockMode) {
      const areaName = areas.find((a) => a.id === areaId)?.name ?? user.area_name;
      onUserUpdated({
        ...user,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        area_id: areaId,
        area_name: areaName,
      });
      setMsg('Đã cập nhật hồ sơ (trên dữ liệu giả).');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          areaId,
        }),
      });
      onUserUpdated(res.user);
      setMsg('Đã cập nhật thông tin hồ sơ.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi cập nhật hồ sơ');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePass = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);

    if (newPassword.length < 6) {
      setErr('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr('Mật khẩu mới và xác nhận mật khẩu không khớp.');
      return;
    }
    if (newPassword === oldPassword) {
      setErr('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    if (isMockMode) {
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg('Đổi mật khẩu mô phỏng thành công (chế độ dữ liệu giả).');
      return;
    }
    setChangingPass(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg('Đổi mật khẩu thành công.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lỗi đổi mật khẩu');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', display: 'grid', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: '#ccfbf1',
              color: '#0f766e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UserIcon size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{user.full_name}</h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              @{user.username} · {user.email}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
            <ShieldCheck size={13} /> {roleLabel(user.role)}
          </span>
          {user.category_name && (
            <span className="badge" style={{ background: '#fef3c7', color: '#b45309' }}>
              {user.category_name}
            </span>
          )}
          <span
            className="badge"
            style={{
              background: user.status === 'ACTIVE' ? '#dcfce7' : '#fee2e2',
              color: user.status === 'ACTIVE' ? '#15803d' : '#b91c1c',
            }}
          >
            {user.status}
          </span>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="grid-2">
        <form className="card" onSubmit={saveProfile}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserIcon size={18} color="#0d9488" /> Thông tin cá nhân
          </h3>
          <div className="form-group">
            <label className="form-label">Họ và tên *</label>
            <input
              className="input"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="input" value={user.email} disabled />
          </div>
          <div className="form-group">
            <label className="form-label">Số điện thoại</label>
            <input
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Chưa cập nhật"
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
          <button className="btn btn-primary" type="submit" disabled={savingProfile}>
            <Save size={15} /> {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>

        <form className="card" onSubmit={changePass}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} color="#0284c7" /> Đổi mật khẩu
          </h3>
          <div className="form-group">
            <label className="form-label">Mật khẩu hiện tại *</label>
            <input
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mật khẩu mới (&gt;= 6 ký tự) *</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Xác nhận mật khẩu mới *</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={changingPass}>
            <KeyRound size={15} /> {changingPass ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </div>
    </div>
  );
}
