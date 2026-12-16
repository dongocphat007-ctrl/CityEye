import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { NotificationItem } from '../types';

export function NotificationBell({
  onOpenReport,
  refreshKey,
  isMockMode = false,
  mockItems = [],
}: {
  onOpenReport: (reportId: number) => void;
  refreshKey: number;
  isMockMode?: boolean;
  mockItems?: NotificationItem[];
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const load = async () => {
    if (isMockMode) {
      setItems(mockItems);
      setUnread(mockItems.filter((n) => !n.is_read).length);
      return;
    }
    try {
      const data = await apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/notifications',
      );
      setItems(data.notifications);
      setUnread(data.unreadCount);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey, isMockMode, mockItems]);

  const markRead = async (n: NotificationItem) => {
    if (!n.is_read) {
      if (isMockMode) {
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)));
        setUnread((u) => Math.max(0, u - 1));
      } else {
        await apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' });
        load();
      }
    }
    if (n.report_id) {
      setOpen(false);
      onOpenReport(n.report_id);
    }
  };

  const markAll = async () => {
    if (isMockMode) {
      setItems((prev) => prev.map((x) => ({ ...x, is_read: 1 })));
      setUnread(0);
      return;
    }
    await apiRequest('/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        className="btn"
        onClick={() => {
          setOpen((v) => !v);
          load();
        }}
        title="Thông báo"
        style={{ position: 'relative' }}
      >
        <Bell size={18} />
        {unread > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              background: '#dc2626',
              color: '#fff',
              borderRadius: 999,
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '1px 6px',
            }}
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="card"
          style={{
            position: 'absolute',
            right: 0,
            top: '115%',
            width: 'min(340px, calc(100vw - 24px))',
            maxHeight: 400,
            overflowY: 'auto',
            zIndex: 70,
            padding: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <strong>Thông báo ({unread} chưa đọc)</strong>
            <button className="btn btn-sm" onClick={markAll}>
              <CheckCheck size={14} /> Đọc hết
            </button>
          </div>
          {items.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Chưa có thông báo nào.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markRead(n)}
                  style={{
                    padding: 9,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: n.is_read ? '#fff' : '#f0fdfa',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{n.message}</div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: 3 }}>
                    {new Date(n.created_at).toLocaleString('vi-VN')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
