'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';

type NotificationType = 'ORDER_UPDATE' | 'DRIVER_NEAR' | 'DELIVERED';

type NotificationItem = {
  id: string;
  userId: string;
  type: NotificationType | string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

type NotificationsBellProps = {
  userId: string;
  className?: string;
  maxItems?: number;
  pollIntervalMs?: number;
  onMarkAsRead?: (notificationId: string) => Promise<void>;
};

export default function NotificationsBell({
  userId,
  className,
  maxItems = 8,
  pollIntervalMs = 15000,
  onMarkAsRead,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId.trim()) {
      setNotifications([]);
      setLoading(false);
      setError('Missing userId');
      return;
    }

    let mounted = true;

    const fetchNotifications = async () => {
      try {
        const response = await fetch(`/api/notifications?userId=${encodeURIComponent(userId)}`, {
          cache: 'no-store',
        });
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.message || `HTTP ${response.status}`);
        }

        if (!mounted) {
          return;
        }

        const list = Array.isArray(payload?.data) ? payload.data : [];
        setNotifications(list);
        setError(null);
      } catch (fetchError) {
        if (!mounted) {
          return;
        }

        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load notifications.');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchNotifications();
    const intervalId = setInterval(fetchNotifications, pollIntervalMs);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, [pollIntervalMs, userId]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current) {
        return;
      }

      const target = event.target as Node;
      if (!containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications]
  );

  const visibleItems = useMemo(() => notifications.slice(0, maxItems), [maxItems, notifications]);

  const markAsRead = async (notificationId: string) => {
    const target = notifications.find((item) => item.id === notificationId);
    if (!target || target.isRead) {
      return;
    }

    setNotifications((prev) =>
      prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item))
    );

    if (onMarkAsRead) {
      try {
        await onMarkAsRead(notificationId);
      } catch {
        // Keep UX responsive by not rolling back optimistic read state.
      }
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter((item) => !item.isRead).map((item) => item.id);
    if (unreadIds.length === 0) {
      return;
    }

    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));

    if (!onMarkAsRead) {
      return;
    }

    await Promise.allSettled(unreadIds.map((id) => onMarkAsRead(id)));
  };

  const formatTime = (iso: string) => {
    const value = new Date(iso);
    if (Number.isNaN(value.getTime())) {
      return '';
    }

    return value.toLocaleString();
  };

  return (
    <div ref={containerRef} className={`relative ${className || ''}`}>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition focus:outline-none focus:ring-2"
        style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))', borderColor: 'var(--border)', color: 'var(--text)', boxShadow: 'var(--shadow-sm)' }}
      >
        <Bell size={18} />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 min-w-[1.2rem] rounded-full bg-rose-600 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl shadow-xl" style={{ background: 'linear-gradient(180deg, rgba(22,22,27,0.98), rgba(17,17,20,0.96))', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)' }}>
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Notifications</h3>
            <button
              type="button"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition"
              style={{ color: 'var(--muted)' }}
            >
              <CheckCheck size={14} />
              Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="px-4 py-6 text-sm" style={{ color: 'var(--muted)' }}>Loading...</div>
            ) : null}

            {!loading && error ? (
              <div className="px-4 py-6 text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
            ) : null}

            {!loading && !error && visibleItems.length === 0 ? (
              <div className="px-4 py-6 text-sm" style={{ color: 'var(--muted)' }}>No notifications yet.</div>
            ) : null}

            {!loading && !error
              ? visibleItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="block w-full px-4 py-3 text-left transition last:border-b-0"
                    style={{
                      borderBottom: '1px solid var(--border)',
                      background: item.isRead ? 'transparent' : 'rgba(255,106,61,0.08)',
                    }}
                  >
                    <p className="text-sm" style={{ color: 'var(--text)' }}>{item.message}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                        {item.type}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {formatTime(item.createdAt)}
                      </span>
                    </div>
                  </button>
                ))
              : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
