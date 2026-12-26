import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Clock } from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/workspaceApi';
import { useAuth } from '../context/AuthContext';
import { formatRelativeTime } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

export function NotificationsPage() {
  usePageTitle('Notifications');
  const { tenant, user } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');

  const notifQuery = useQuery({
    queryKey: ['notifications', tenant?._id, user?._id],
    queryFn: fetchNotifications,
    enabled: Boolean(tenant?._id && user?._id),
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const allItems = notifQuery.data?.data || [];
  const unreadCount = notifQuery.data?.unreadCount || 0;
  const visibleItems = filter === 'unread' ? allItems.filter((n) => !n.read) : allItems;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex rounded-xl border p-1"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {['all', 'unread'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilter(mode)}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold capitalize transition-all ${
                  filter === mode ? 'shadow-sm' : 'hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
                }`}
                style={{
                  backgroundColor: filter === mode ? 'var(--primary)' : 'transparent',
                  color: filter === mode ? 'var(--primary-contrast)' : 'var(--muted)',
                }}
              >
                {mode}
              </button>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              className="btn-micro inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {notifQuery.isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-2xl border"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <Bell className="mx-auto h-9 w-9" style={{ color: 'var(--muted)' }} />
          <p className="mt-3 font-display text-base font-bold">
            {filter === 'unread' ? 'All caught up' : 'No notifications yet'}
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Assignments, comments, and deadline alerts appear here automatically.
          </p>
        </div>
      ) : (
        <div
          className="divide-y overflow-hidden rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {visibleItems.map((item) => (
            <div
              key={item._id}
              className="flex items-start justify-between gap-4 p-4 transition-colors hover:bg-[var(--surface-2)]"
              style={{ backgroundColor: !item.read ? 'var(--surface-2)' : 'transparent' }}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!item.read && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                  {item.projectId ? (
                    <Link
                      to={`/records/${item.projectId}`}
                      onClick={() => !item.read && markReadMutation.mutate(item._id)}
                      className="truncate text-sm font-bold hover:underline"
                      style={{ color: 'var(--text-strong)' }}
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-bold">{item.title}</p>
                  )}
                </div>
                <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                  {item.message}
                </p>
                <p
                  className="mt-1.5 inline-flex items-center gap-1 text-xs"
                  style={{ color: 'var(--muted)' }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeTime(item.createdAt)}
                </p>
              </div>

              {!item.read && (
                <button
                  type="button"
                  onClick={() => markReadMutation.mutate(item._id)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold hover:bg-[var(--surface)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--primary)' }}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
