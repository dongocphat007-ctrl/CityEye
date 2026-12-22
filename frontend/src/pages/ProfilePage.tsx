import { useEffect, useState, type FormEvent } from 'react';
import { Award, KeyRound, Save, Send, ShieldCheck, User as UserIcon } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { Area, ReputationData, TelegramLogItem, User } from '../types';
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
  const [reputation, setReputation] = useState<ReputationData | null>(null);
  const [telegramCode, setTelegramCode] = useState<string | null>(null);
  const [telegramChatIdInput, setTelegramChatIdInput] = useState(user.telegram_chat_id ?? '');
  const [telegramLogs, setTelegramLogs] = useState<TelegramLogItem[]>([]);

  useEffect(() => {
    setFullName(user.full_name);
    setPhone(user.phone ?? '');
    setAreaId(user.area_id ?? areas[0]?.id ?? 2);
    setTelegramChatIdInput(user.telegram_chat_id ?? '');
    setMsg(null);
    setErr(null);
  }, [user.id, user.full_name, user.phone, user.area_id, user.telegram_chat_id, areas]);

  useEffect(() => {
    if (isMockMode) {
      setReputation({
        score: user.reputation_score ?? 125,
        tier: 'Uy tín cao',
        logs: [
          {
            id: 1,
            report_id: null,
            report_code: null,
            delta: 100,
            reason: 'Điểm uy tín khởi tạo khi xác thực tài khoản',
            created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
          },
          {
            id: 2,
            report_id: 1,
            report_code: 'CE-2026-0001',
            delta: 10,
            reason: 'Phản ánh được Tổ trưởng xác minh đúng hiện trường',
            created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
          },
          {
            id: 3,
            report_id: 4,
            report_code: 'CE-2026-0004',
            delta: 15,
            reason: 'Phản ánh hoàn tất & đánh giá tích cực',
            created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
          },
        ],
      });
      return;
    }
    apiRequest<ReputationData>('/auth/me/reputation')
      .then(setReputation)
      .catch(() => {});
    apiRequest<{ logs: TelegramLogItem[] }>('/auth/me/telegram/logs')
      .then((res) => setTelegramLogs(res.logs))
      .catch(() => {});
  }, [user.id, isMockMode, user.reputation_score]);

  const generateTelegramCode = async () => {
    setMsg(null);
    setErr(null);
    if (isMockMode) {
      setTelegramCode('CE123456');
      setMsg('Đã tạo mã liên kết Telegram mẫu (chế độ dữ liệu giả).');
      return;
    }
    try {
      const res = await apiRequest<{ linkCode: string; instruction: string }>(
        '/auth/me/telegram/link-code',
        { method: 'POST' },
      );
      setTelegramCode(res.linkCode);
      setMsg(res.instruction);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không thể tạo mã Telegram.');
    }
  };

  const linkTelegram = async () => {
    setMsg(null);
    setErr(null);
    if (isMockMode) {
      const chatId = telegramChatIdInput.trim() || `tg_${user.username}`;
      onUserUpdated({ ...user, telegram_chat_id: chatId });
      setMsg(`Đã liên kết Telegram mô phỏng (${chatId}).`);
      return;
    }
    try {
      const res = await apiRequest<{ telegramChatId: string; message: string }>(
        '/auth/me/telegram/link',
        {
          method: 'POST',
          body: JSON.stringify({ chatId: telegramChatIdInput.trim() || undefined }),
        },
      );
      onUserUpdated({ ...user, telegram_chat_id: res.telegramChatId });
      setTelegramCode(null);
      setMsg(res.message);
      const logsRes = await apiRequest<{ logs: TelegramLogItem[] }>('/auth/me/telegram/logs');
      setTelegramLogs(logsRes.logs);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không thể liên kết Telegram.');
    }
  };

  const unlinkTelegram = async () => {
    setMsg(null);
    setErr(null);
    if (isMockMode) {
      onUserUpdated({ ...user, telegram_chat_id: null });
      setMsg('Đã hủy liên kết Telegram (chế độ dữ liệu giả).');
      return;
    }
    try {
      await apiRequest('/auth/me/telegram/link', { method: 'DELETE' });
      onUserUpdated({ ...user, telegram_chat_id: null });
      setTelegramChatIdInput('');
      setMsg('Đã hủy liên kết Telegram.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không thể hủy liên kết Telegram.');
    }
  };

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

      {/* [T10.5] Điểm uy tín & Lịch sử cộng/trừ điểm */}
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
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={19} color="#d97706" /> Điểm uy tín công dân
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="badge"
              style={{
                background: '#fef3c7',
                color: '#b45309',
                fontSize: '0.9rem',
                padding: '6px 12px',
              }}
            >
              {reputation?.score ?? user.reputation_score ?? 100} điểm
            </span>
            <span className="badge" style={{ background: '#dcfce7', color: '#15803d' }}>
              {reputation?.tier ?? 'Bình thường'}
            </span>
          </div>
        </div>
        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 10 }}>
          Điểm uy tín tăng khi phản ánh được xác minh chính xác và giảm khi gửi spam/nội dung sai sự thật.
        </div>
        {!reputation || reputation.logs.length === 0 ? (
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Chưa có lịch sử biến động điểm uy tín.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Mã phản ánh</th>
                  <th>Thay đổi</th>
                  <th>Lý do</th>
                </tr>
              </thead>
              <tbody>
                {reputation.logs.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.created_at).toLocaleDateString('vi-VN')}</td>
                    <td>{l.report_code ?? '—'}</td>
                    <td
                      style={{
                        fontWeight: 700,
                        color: l.delta >= 0 ? '#15803d' : '#dc2626',
                      }}
                    >
                      {l.delta >= 0 ? `+${l.delta}` : l.delta}
                    </td>
                    <td>{l.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* [T10.3] Liên kết thông báo đẩy Telegram */}
      <div className="card">
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Send size={18} color="#0284c7" /> Thông báo đẩy qua Telegram
        </h3>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>
          Dùng chung sự kiện với chuông thông báo trong ứng dụng để đẩy cảnh báo đổi trạng thái phản ánh trực tiếp tới Telegram của bạn.
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input
            className="input"
            style={{ maxWidth: 260 }}
            value={telegramChatIdInput}
            onChange={(e) => setTelegramChatIdInput(e.target.value)}
            placeholder="Chat ID Telegram (vd: 123456789)"
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={linkTelegram}>
            {user.telegram_chat_id ? 'Cập nhật liên kết' : 'Liên kết Telegram'}
          </button>
          <button type="button" className="btn btn-sm" onClick={generateTelegramCode}>
            Lấy mã xác nhận Bot
          </button>
          {user.telegram_chat_id && (
            <button type="button" className="btn btn-danger btn-sm" onClick={unlinkTelegram}>
              Hủy liên kết
            </button>
          )}
        </div>

        {user.telegram_chat_id && (
          <div style={{ marginTop: 10, fontSize: '0.84rem', color: '#15803d' }}>
            Đang kết nối với Telegram Chat ID: <strong>{user.telegram_chat_id}</strong>
          </div>
        )}
        {telegramCode && (
          <div className="alert alert-success" style={{ marginTop: 10 }}>
            Mã liên kết của bạn: <strong>{telegramCode}</strong> — Gửi lệnh <code>/link {telegramCode}</code> cho <strong>@CityEyeVNBot</strong>.
          </div>
        )}

        {telegramLogs.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 6 }}>
              Nhật ký thông báo đẩy gần đây
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {telegramLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '8px 10px',
                    background: 'var(--surface-alt)',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ whiteSpace: 'pre-wrap' }}>{log.message}</div>
                  <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                    {new Date(log.created_at).toLocaleString('vi-VN')} · Chat ID: {log.chat_id} · {log.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
