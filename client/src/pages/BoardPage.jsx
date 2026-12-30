import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Kanban, Search } from 'lucide-react';
import { fetchRecords, fetchWorkspaceMembers, updateProjectStatus } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../constants/project';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { KanbanBoard } from '../components/KanbanBoard';
import { EmptyProjectsIllustration } from '../components/Illustrations';
import { triggerCompletionCelebration } from '../utils/celebrate';
import { usePageTitle } from '../utils/usePageTitle';

export function BoardPage() {
  usePageTitle('Board');
  const { tenant } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  const queryParams = {
    search: search.trim(),
    priority,
    assignedTo,
    limit: 100,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  };

  const queryKey = ['board-records', tenant?._id, queryParams];

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const boardQuery = useQuery({
    queryKey,
    queryFn: () => fetchRecords(queryParams),
    enabled: Boolean(tenant?._id),
    placeholderData: (prev) => prev,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) => updateProjectStatus(id, nextStatus),
    onMutate: async ({ id, nextStatus }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((r) => (r._id === id ? { ...r, status: nextStatus } : r)),
        };
      });
      return { previous };
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      queryClient.invalidateQueries({ queryKey: ['record', tenant?._id, updated._id] });
      if (updated.status === 'Completed') {
        triggerCompletionCelebration();
      }
      showToast(`"${updated.title}" moved to ${updated.status}`);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
      showToast(extractErrorMessage(err, 'Failed to move campaign'), 'error');
    },
  });

  const records = boardQuery.data?.data || [];
  const members = membersQuery.data || [];

  const wipCounts = PROJECT_STATUSES.reduce((acc, s) => {
    acc[s] = records.filter((r) => r.status === s).length;
    return acc;
  }, {});

  const fieldStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Campaign Board</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Drag campaigns between stages, or use the quick Move / arrow controls on each card.
        </p>
      </div>

      {/* WIP Summary Pills + Filters */}
      <div
        className="space-y-3 rounded-2xl border p-4 shadow-card"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--muted)' }}
          >
            <Kanban className="h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
            WIP Counts:
          </span>
          {PROJECT_STATUSES.map((s) => (
            <span
              key={s}
              className="rounded-full border px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text-strong)',
              }}
            >
              {s}: <span style={{ color: 'var(--accent)' }}>{wipCounts[s]}</span>
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter board by title..."
              aria-label="Filter board by title"
              className="min-h-[42px] w-full rounded-xl border pl-10 pr-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
              style={fieldStyle}
            />
          </div>

          <select
            aria-label="Filter board by priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
            style={fieldStyle}
          >
            <option value="">All Priorities</option>
            {PROJECT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter board by assignee"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
            style={fieldStyle}
          >
            <option value="">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {boardQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          {[...Array(4)].map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          ))}
        </div>
      ) : boardQuery.isError ? (
        <div
          className="rounded-2xl border border-l-4 p-6 shadow-card"
          style={{
            backgroundColor: 'var(--danger-soft)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <AlertCircle className="h-5 w-5" />
            Unable to load Kanban board
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(boardQuery.error)}</p>
          <button
            type="button"
            onClick={() => boardQuery.refetch()}
            className="btn-micro mt-3 min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--danger)' }}
          >
            Retry
          </button>
        </div>
      ) : records.length === 0 ? (
        <div
          className="rounded-2xl border p-12 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <EmptyProjectsIllustration className="mx-auto h-28 w-28" />
          <h3 className="mt-3 font-display text-lg font-bold">No campaigns on the board</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Create a campaign or clear your filters to see cards here.
          </p>
        </div>
      ) : (
        <KanbanBoard
          records={records}
          onStatusChange={(id, nextStatus) => statusMutation.mutate({ id, nextStatus })}
        />
      )}
    </div>
  );
}
