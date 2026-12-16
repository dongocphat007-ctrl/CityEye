import type { ReportHistory } from '../types';
import { StatusBadge } from './StatusBadge';

const ACTION_LABELS: Record<string, string> = {
  SUBMIT: 'Gửi phản ánh',
  AI_KEEP: 'Tổ trưởng giữ lại phản ánh AI gắn cờ',
  SUPPLEMENT_REQUEST: 'Yêu cầu bổ sung thông tin',
  SUPPLEMENT_SUBMIT: 'Người dân đã bổ sung thông tin',
  VERIFY_ASSIGN: 'Xác minh & giao cán bộ',
  REJECT: 'Từ chối phản ánh',
  DISMISS_SPAM: 'Đóng do spam',
  MERGE: 'Gộp phản ánh trùng',
  OFFICER_ACCEPT: 'Cán bộ nhận việc',
  OFFICER_REJECT: 'Cán bộ trả lại việc',
  PROGRESS_UPDATE: 'Cập nhật tiến độ',
  COMPLETE: 'Hoàn thành kèm ảnh sau',
  SUPERVISOR_APPROVE: 'Giám sát viên kiểm tra đạt',
  SUPERVISOR_REJECT: 'GSV yêu cầu xử lý lại',
  SLA_REMIND: 'Cảnh báo nhắc hạn SLA',
  SUPERVISOR_REASSIGN: 'GSV phân công lại',
  CITIZEN_RATE: 'Người dân xác nhận & đánh giá',
  REOPEN: 'Người dân mở lại phản ánh',
  AUTO_CLOSE: 'Hệ thống tự đóng quá hạn phản hồi',
};

export function Timeline({ histories }: { histories: ReportHistory[] }) {
  if (histories.length === 0) {
    return <p style={{ color: 'var(--text-muted)' }}>Chưa có lịch sử xử lý.</p>;
  }

  return (
    <div className="timeline">
      {histories.map((h) => (
        <div key={h.id} className="timeline-item">
          <span className="timeline-dot" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <strong>{ACTION_LABELS[h.action] ?? h.action}</strong>
            <StatusBadge status={h.toStatus} />
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {new Date(h.createdAt).toLocaleString('vi-VN')}
            </span>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Thực hiện: <strong>{h.actorName}</strong> ({h.actorRole})
          </div>
          {h.note && (
            <div
              style={{
                marginTop: 4,
                padding: '6px 10px',
                background: 'var(--surface-alt)',
                borderRadius: 6,
                fontSize: '0.86rem',
              }}
            >
              {h.note}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
