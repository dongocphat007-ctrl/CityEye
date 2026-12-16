import type { ReportStatus, Role, Urgency } from '../types';

const STATUS_META: Record<
  ReportStatus,
  { label: string; bg: string; color: string }
> = {
  MOI_GUI: { label: 'Mới gửi', bg: '#e2e8f0', color: '#334155' },
  DA_TIEP_NHAN: { label: 'Đã tiếp nhận', bg: '#dbeafe', color: '#1d4ed8' },
  DANG_XU_LY: { label: 'Đang xử lý', bg: '#fef3c7', color: '#b45309' },
  HOAN_THANH: { label: 'Hoàn thành', bg: '#dcfce7', color: '#15803d' },
  DA_DONG: { label: 'Đã đóng', bg: '#e0e7ff', color: '#4338ca' },
  MO_LAI: { label: 'Mở lại', bg: '#fee2e2', color: '#b91c1c' },
};

const ROLE_LABELS: Record<Role, string> = {
  CITIZEN: 'Người dân',
  LEADER: 'Tổ trưởng khu phố',
  OFFICER: 'Cán bộ xử lý',
  SUPERVISOR: 'Giám sát viên',
  ADMIN: 'Admin',
};

const URGENCY_META: Record<Urgency, { label: string; bg: string; color: string }> = {
  LOW: { label: 'Thấp', bg: '#f1f5f9', color: '#475569' },
  MEDIUM: { label: 'Trung bình', bg: '#e0f2fe', color: '#0369a1' },
  HIGH: { label: 'Cao', bg: '#ffedd5', color: '#c2410c' },
  CRITICAL: { label: 'Khẩn cấp', bg: '#fee2e2', color: '#b91c1c' },
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  const m = STATUS_META[status] ?? { label: status, bg: '#e2e8f0', color: '#334155' };
  return (
    <span className="badge" style={{ background: m.bg, color: m.color }}>
      {m.label}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const m = URGENCY_META[urgency] ?? URGENCY_META.MEDIUM;
  return (
    <span className="badge" style={{ background: m.bg, color: m.color }}>
      {m.label}
    </span>
  );
}

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role] ?? role;
}
