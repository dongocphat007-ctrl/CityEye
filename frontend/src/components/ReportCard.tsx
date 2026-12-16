import { AlertTriangle, EyeOff, MapPin, ShieldAlert, ThumbsUp } from 'lucide-react';
import type { Report } from '../types';
import { StatusBadge, UrgencyBadge } from './StatusBadge';

export function ReportCard({
  report,
  onClick,
}: {
  report: Report;
  onClick: () => void;
}) {
  return (
    <div className="report-card" onClick={onClick}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary-dark)' }}>
          {report.code}
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <UrgencyBadge urgency={report.urgency} />
          <StatusBadge status={report.status} />
        </div>
      </div>

      {report.beforeImages[0] && (
        <img src={report.beforeImages[0]} alt={report.title} className="thumb-img" />
      )}

      <div>
        <div style={{ fontWeight: 600, fontSize: '1rem', marginBottom: 4 }}>{report.title}</div>
        <div
          style={{
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {report.description}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <span
          className="badge"
          style={{ background: `${report.categoryColor}20`, color: report.categoryColor }}
        >
          {report.categoryName}
        </span>
        <span className="badge" style={{ background: '#f1f5f9', color: '#334155' }}>
          {report.areaName}
        </span>
        {report.isSensitive && (
          <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>
            <ShieldAlert size={12} /> Nhạy cảm
          </span>
        )}
        {report.isAnonymous && (
          <span className="badge" style={{ background: '#e2e8f0', color: '#334155' }}>
            <EyeOff size={12} /> Ẩn danh
          </span>
        )}
        {report.aiFlagged && (
          <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>
            <AlertTriangle size={12} /> AI gắn cờ
          </span>
        )}
        {report.isOverdue && (
          <span className="badge" style={{ background: '#dc2626', color: '#ffffff' }}>
            Quá hạn SLA
          </span>
        )}
        {report.needsSupplement && (
          <span className="badge" style={{ background: '#ffedd5', color: '#c2410c' }}>
            Cần bổ sung
          </span>
        )}
      </div>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: 8,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
          gap: 8,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <MapPin size={13} /> {report.address}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <ThumbsUp size={13} /> {report.meTooCount}
        </span>
      </div>
    </div>
  );
}
