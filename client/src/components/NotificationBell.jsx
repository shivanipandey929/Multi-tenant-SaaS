import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Clock } from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/workspaceApi';
import { useAuth } from '../context/AuthContext';
import { formatRelativeTime } from '../utils/format';

export function NotificationBell() {
  const { tenant, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const notifQuery = useQuery({
    queryKey: ['notifications', tenant?._id, user?._id],
    queryFn: fetchNotifications,
    enabled: Boolean(tenant?._id && user?._id),
    refetchInterval: 45000,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = notifQuery.data?.data || [];
  const unreadCount = notifQuery.data?.unreadCount || 0;

  const handleNotificationClick = (item) => {
    if (!item.read) {
      markReadMutation.mutate(item._id);
    }
    setOpen(false);
    if (item.projectId) {
      navigate(`/records/${item.projectId}`);
    }
  };

  return (
    <div className="relative" ref={bellRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-xl border transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white shadow"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed left-4 right-4 top-16 z-40 overflow-hidden rounded-2xl border shadow-cardHover sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <h3 className="font-display text-sm font-bold">Notifications</h3>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {unreadCount} unread
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold hover:bg-[var(--accent-soft)]"
                style={{ color: 'var(--accent)' }}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto h-7 w-7" style={{ color: 'var(--muted)' }} />
                <p className="mt-2 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  No notifications right now.
                </p>
              </div>
            ) : (
              notifications.slice(0, 8).map((item) => (
                <div
                  key={item._id}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-2)]"
                  style={{
                    backgroundColor: !item.read ? 'var(--surface-2)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {!item.read && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}
                      <p className="truncate text-xs font-bold">{item.title}</p>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs" style={{ color: 'var(--muted)' }}>
                      {item.message}
                    </p>
                    <p
                      className="mt-1 inline-flex items-center gap-1 text-[11px]"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </button>
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => markReadMutation.mutate(item._id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[var(--primary-soft)]"
                      style={{ color: 'var(--primary)' }}
                      title="Mark as read"
                      aria-label="Mark notification as read"
                    >
                      <Check className="mx-auto h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div
            className="border-t px-4 py-2.5 text-center"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-bold hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
