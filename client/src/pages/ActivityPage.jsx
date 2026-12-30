import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity as ActivityIcon, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchWorkspaceActivity, fetchWorkspaceMembers } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import { formatDateTime, formatRelativeTime } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

const ACTION_OPTIONS = [
  'created',
  'updated',
  'status_changed',
  'archived',
  'restored',
  'permanently_deleted',
  'deleted',
  'task_added',
  'task_completed',
  'comment_added',
];

export function ActivityPage() {
  usePageTitle('Activity');
  const { tenant } = useAuth();

  const [userId, setUserId] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const activityQuery = useQuery({
    queryKey: ['workspace-activity', tenant?._id, { userId, action, from, to, page, limit }],
    queryFn: () => fetchWorkspaceActivity({ userId, action, from, to, page, limit }),
    enabled: Boolean(tenant?._id),
    placeholderData: (prev) => prev,
  });

  const items = activityQuery.data?.data || [];
  const pagination = activityQuery.data?.pagination || { total: 0, page: 1, totalPages: 1 };
  const members = membersQuery.data || [];

  const fieldStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Activity Timeline</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Audit log of campaign, deliverable, and comment events in{' '}
          <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
            {tenant?.name}
          </span>
          .
        </p>
      </div>

      {/* Filters */}
      <div
        className="grid grid-cols-1 gap-3 rounded-2xl border p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <select
          aria-label="Filter activity by member"
          value={userId}
          onChange={(e) => {
            setUserId(e.target.value);
            setPage(1);
          }}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        >
          <option value="">All Team Members</option>
          {members.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter activity by action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        >
          <option value="">All Actions</option>
          {ACTION_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a.replace(/_/g, ' ')}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Activity from date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        />

        <input
          type="date"
          aria-label="Activity to date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        />
      </div>

      {activityQuery.isLoading ? (
        <div
          className="space-y-3 rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-2)' }}
            />
          ))}
        </div>
      ) : activityQuery.isError ? (
        <div
          className="rounded-2xl border p-6"
          style={{
            backgroundColor: 'var(--danger-soft)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <AlertCircle className="h-5 w-5" />
            Unable to load activity
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(activityQuery.error)}</p>
          <button
            type="button"
            onClick={() => activityQuery.refetch()}
            className="btn-micro mt-3 min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--danger)' }}
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div
          className="rounded-2xl border p-12 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <ActivityIcon className="mx-auto h-10 w-10" style={{ color: 'var(--muted)' }} />
          <h3 className="mt-3 font-display text-lg font-bold">No activity found</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Try adjusting your filters or create a campaign to generate workspace events.
          </p>
        </div>
      ) : (
        <div
          className="animate-page-enter overflow-hidden rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {items.map((act) => (
              <div
                key={act._id}
                className="table-row-hover flex flex-wrap items-start justify-between gap-3 px-5 py-4"
              >
                <div className="flex items-start gap-3">
                  <Avatar
                    name={act.userId?.name || 'Member'}
                    avatarUrl={act.userId?.avatarUrl}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-semibold">
                      <span style={{ color: 'var(--text-strong)' }}>
                        {act.userId?.name || 'Team member'}
                      </span>{' '}
                      <span className="font-normal" style={{ color: 'var(--muted)' }}>
                        {act.action.replace(/_/g, ' ')}
                      </span>{' '}
                      {act.projectId ? (
                        <Link
                          to={`/records/${act.projectId}`}
                          className="link-underline font-bold"
                          style={{ color: 'var(--primary)' }}
                        >
                          {act.projectTitle}
                        </Link>
                      ) : (
                        <span style={{ color: 'var(--text-strong)' }}>{act.projectTitle}</span>
                      )}
                    </p>
                    {act.details && (
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                        {act.details}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--muted)' }}
                  title={formatDateTime(act.timestamp)}
                >
                  {formatRelativeTime(act.timestamp)}
                </span>
              </div>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--muted)' }}>
              <span>
                Page <span className="font-bold">{pagination.page}</span> of{' '}
                <span className="font-bold">{pagination.totalPages}</span> ({pagination.total} events)
              </span>
              <select
                aria-label="Events per page"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="min-h-[34px] rounded-lg border px-2 py-1 text-xs font-semibold"
                style={fieldStyle}
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
              {pagination.totalPages <= 1 && (
                <span className="text-[11px]">All matching events fit on 1 page</span>
              )}
            </div>
            {pagination.totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  title={pagination.page <= 1 ? 'Already on the first page' : 'Previous page'}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={fieldStyle}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  title={
                    pagination.page >= pagination.totalPages ? 'No more pages' : 'Next page'
                  }
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={fieldStyle}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
