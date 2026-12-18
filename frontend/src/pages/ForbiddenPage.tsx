import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { roleLabel } from '../components/StatusBadge';
import type { Role } from '../types';

interface ForbiddenState {
  from?: string;
  requiredRoles?: Role[];
}

export function ForbiddenPage({
  currentRole,
  homePath,
}: {
  currentRole: Role | null;
  homePath: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as ForbiddenState | null) ?? null;

  return (
    <div style={{ maxWidth: 620, margin: '28px auto', padding: '0 8px' }}>
      <div className="card" style={{ textAlign: 'center', padding: '36px 24px' }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: '#fee2e2',
            color: '#b91c1c',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
          }}
        >
          <ShieldAlert size={32} />
        </div>

        <div
          style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: '#b91c1c',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Lỗi 403 · Không có quyền truy cập
        </div>

        <h2 style={{ margin: '0 0 10px' }}>Bạn không có quyền truy cập trang này</h2>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: '0 0 18px' }}>
          {currentRole ? (
            <>
              Tài khoản hiện tại đang đăng nhập với vai trò{' '}
              <strong>{roleLabel(currentRole)}</strong>
            </>
          ) : (
            'Phiên hiện tại chưa được cấp quyền'
          )}
          {state?.from && (
            <>
              {' '}
              và không được phép mở đường dẫn <code>{state.from}</code>
            </>
          )}
          .
        </p>

        {state?.requiredRoles && state.requiredRoles.length > 0 && (
          <div
            className="alert alert-warning"
            style={{ justifyContent: 'center', marginBottom: 18, textAlign: 'left' }}
          >
            <span>
              Vai trò được phép:{' '}
              <strong>{state.requiredRoles.map((r) => roleLabel(r)).join(', ')}</strong>
            </span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate(homePath, { replace: true });
              }
            }}
          >
            <ArrowLeft size={16} /> Quay lại
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(homePath, { replace: true })}
          >
            <Home size={16} /> Về trang chính ({currentRole ? roleLabel(currentRole) : 'Đăng nhập'})
          </button>
        </div>
      </div>
    </div>
  );
}
