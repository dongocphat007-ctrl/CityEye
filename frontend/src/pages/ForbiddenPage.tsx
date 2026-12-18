import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '../types';
import { roleLabel } from '../components/StatusBadge';

export function ForbiddenPage({
  userRole,
  homePath,
}: {
  userRole: Role;
  homePath: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as { from?: string; requiredRoles?: Role[] } | null) ?? null;

  return (
    <div style={{ maxWidth: 560, margin: '28px auto', padding: '0 8px' }}>
      <div className="card" style={{ textAlign: 'center', padding: '36px 24px' }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: '#fee2e2',
            color: '#dc2626',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
          }}
        >
          <ShieldAlert size={34} />
        </div>

        <h2 style={{ margin: '0 0 8px', color: '#991b1b' }}>
          403 — Không có quyền truy cập
        </h2>
        <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
          Tài khoản của bạn đang đăng nhập với vai trò{' '}
          <strong>{roleLabel(userRole)}</strong> nên không được phép truy cập đường dẫn này.
        </p>

        {state?.from && (
          <div
            className="alert alert-danger"
            style={{ justifyContent: 'center', marginBottom: 16, textAlign: 'left' }}
          >
            <div>
              <div>
                Đường dẫn bị chặn: <code>{state.from}</code>
              </div>
              {state.requiredRoles && state.requiredRoles.length > 0 && (
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Yêu cầu vai trò:{' '}
                  <strong>{state.requiredRoles.map(roleLabel).join(', ')}</strong>
                </div>
              )}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={16} /> Quay lại
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(homePath, { replace: true })}
          >
            <Home size={16} /> Về trang chính ({roleLabel(userRole)})
          </button>
        </div>
      </div>
    </div>
  );
}
