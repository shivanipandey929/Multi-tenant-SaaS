import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Eye,
  Kanban,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  bulkRecordsAction,
  deleteRecord,
  fetchRecords,
  fetchWorkspaceMembers,
  getExportCsvUrl,
  updateProjectStatus,
} from '../api/workspaceApi';
import { triggerCompletionCelebration } from '../utils/celebrate';
import { extractErrorMessage } from '../api/client';
import {
  CAMPAIGN_CHANNELS,
  CHANNEL_GRADIENTS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from '../constants/project';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ChannelBadge, DueBadge, PriorityBadge, StatusBadge, TagChip } from '../components/Badge';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { KanbanBoard } from '../components/KanbanBoard';
import { EmptyProjectsIllustration } from '../components/Illustrations';
import { formatDate } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

const OPTIONAL_COLUMNS = [
  { key: 'tags', label: 'Tags' },
  { key: 'progress', label: 'Progress' },
  { key: 'assignee', label: 'Assignee' },
  { key: 'dueDate', label: 'Due Date' },
  { key: 'updatedAt', label: 'Updated' },
];

export function RecordsListPage() {
  usePageTitle('Campaigns');
  const { tenant, isAdmin, canEditRecord, canDeleteRecord } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawView = searchParams.get('view') || 'list';
  const viewMode = ['list', 'board', 'calendar', 'timeline'].includes(rawView) ? rawView : 'list';
  const urlSearch = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const priority = searchParams.get('priority') || '';
  const channel = searchParams.get('channel') || '';
  const assignedTo = searchParams.get('assignedTo') || '';
  const dueFrom = searchParams.get('dueFrom') || '';
  const dueTo = searchParams.get('dueTo') || '';
  const quickFilter = searchParams.get('quickFilter') || '';
  const sortBy = searchParams.get('sortBy') || 'updatedAt';
  const sortOrder = searchParams.get('sortOrder') || 'desc';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const urlLimit = Number(searchParams.get('limit')) || 10;
  const limit = viewMode !== 'list' ? 100 : [5, 10, 25].includes(urlLimit) ? urlLimit : 10;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    tags: true,
    progress: true,
    assignee: true,
    dueDate: true,
    updatedAt: true,
  });

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;

    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) next.set('search', trimmed);
          else next.delete('search');
          next.set('page', '1');
          return next;
        },
        { replace: true }
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, setSearchParams]);

  const updateUrlParam = (key, value, resetPage = true) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, String(value));
        else next.delete(key);
        if (resetPage) next.set('page', '1');
        return next;
      },
      { replace: true }
    );
  };

  const queryParams = {
    search: urlSearch,
    status,
    priority,
    channel,
    assignedTo,
    dueFrom,
    dueTo,
    quickFilter,
    sortBy,
    sortOrder,
    page,
    limit,
  };

  const queryKey = ['records', tenant?._id, queryParams];

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const recordsQuery = useQuery({
    queryKey,
    queryFn: () => fetchRecords(queryParams),
    enabled: Boolean(tenant?._id),
    placeholderData: (previous) => previous,
  });

  const quickStatusMutation = useMutation({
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
      showToast(extractErrorMessage(err, 'Failed to update status'), 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      showToast('Project moved to archive');
      setRecordToDelete(null);
      setSelectedIds([]);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'Failed to archive project'), 'error');
    },
  });

  const bulkMutation = useMutation({
    mutationFn: bulkRecordsAction,
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      if (variables?.action === 'status' && variables?.status === 'Completed') {
        triggerCompletionCelebration();
      }
      showToast(res.message || 'Bulk action applied');
      setSelectedIds([]);
      setBulkConfirmOpen(false);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'Bulk action failed'), 'error');
    },
  });

  const handleSort = (column) => {
    const nextOrder =
      sortBy === column ? (sortOrder === 'asc' ? 'desc' : 'asc') : column === 'title' ? 'asc' : 'desc';

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('sortBy', column);
        next.set('sortOrder', nextOrder);
        next.set('page', '1');
        return next;
      },
      { replace: true }
    );
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams(viewMode === 'board' ? { view: 'board' } : {}, { replace: true });
  };

  const records = recordsQuery.data?.data || [];
  const pagination = recordsQuery.data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };
  const members = membersQuery.data || [];
  const hasActiveFilters = Boolean(
    urlSearch || status || priority || channel || assignedTo || dueFrom || dueTo || quickFilter
  );

  const allSelected = records.length > 0 && records.every((r) => selectedIds.includes(r._id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(records.map((r) => r._id));
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const renderSortButton = (column, label) => (
    <button
      type="button"
      onClick={() => handleSort(column)}
      className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase tracking-wider transition-colors"
      style={{ color: sortBy === column ? 'var(--accent)' : 'var(--muted)' }}
    >
      {label}
      <ArrowUpDown className="h-3.5 w-3.5" />
    </button>
  );

  const savedChips = [
    { key: '', label: 'All Campaigns' },
    { key: 'mine', label: 'My campaigns' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'high_priority', label: 'High & Critical' },
    { key: 'over_budget', label: 'Over Budget' },
  ];

  const exportUrl = getExportCsvUrl({
    search: urlSearch,
    status,
    priority,
    channel,
    assignedTo,
    dueFrom,
    dueTo,
    quickFilter,
    sortBy,
    sortOrder,
  });

  const selectStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Campaigns</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {pagination.total} campaign{pagination.total === 1 ? '' : 's'} in{' '}
            <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
              {tenant?.name}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border p-1 shadow-sm"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {[
              { id: 'list', label: 'List', icon: List },
              { id: 'board', label: 'Board', icon: Kanban },
              { id: 'calendar', label: 'Calendar', icon: Calendar },
              { id: 'timeline', label: 'Timeline', icon: CalendarRange },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateUrlParam('view', tab.id, false)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--primary)' : 'transparent',
                    color: active ? 'var(--primary-contrast)' : 'var(--muted)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <a
            href={exportUrl}
            download="tenantos-campaigns.csv"
            className="btn-micro inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm hover:bg-[var(--surface-2)]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-strong)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>

          <Link
            to="/records/new"
            className="btn-micro inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            New Project
          </Link>
        </div>
      </div>

      {/* Filters Card */}
      <div
        className="space-y-3 rounded-2xl border p-4 shadow-card"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {savedChips.map((chip) => {
              const active = quickFilter === chip.key;
              return (
                <button
                  key={chip.key || 'all'}
                  type="button"
                  onClick={() => updateUrlParam('quickFilter', chip.key)}
                  className="min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-bold transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                    color: active ? 'var(--primary-contrast)' : 'var(--text)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {viewMode === 'list' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setColumnMenuOpen((prev) => !prev)}
                className="btn-micro inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-2)]"
                style={selectStyle}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Columns
              </button>
              {columnMenuOpen && (
                <div
                  className="dropdown-surface absolute right-0 z-20 mt-1.5 w-44 rounded-xl border p-2"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}
                >
                  {OPTIONAL_COLUMNS.map((col) => (
                    <label
                      key={col.key}
                      className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium hover:bg-[var(--surface-2)]"
                    >
                      <input
                        type="checkbox"
                        checked={visibleColumns[col.key]}
                        onChange={() =>
                          setVisibleColumns((prev) => ({
                            ...prev,
                            [col.key]: !prev[col.key],
                          }))
                        }
                        className="accent-[var(--accent)]"
                      />
                      {col.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search campaigns or clients..."
              aria-label="Search campaigns by title or client"
              className="block min-h-[44px] w-full rounded-xl border py-2.5 pl-10 pr-9 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
              style={selectStyle}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg hover:bg-[var(--surface-2)]"
                style={{ color: 'var(--muted)' }}
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => updateUrlParam('status', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3.5 py-2.5 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => updateUrlParam('priority', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3.5 py-2.5 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
            style={selectStyle}
          >
            <option value="">All Priorities</option>
            {PROJECT_PRIORITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by channel"
            value={channel}
            onChange={(e) => updateUrlParam('channel', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3.5 py-2.5 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
            style={selectStyle}
          >
            <option value="">All Channels</option>
            {CAMPAIGN_CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={assignedTo}
            onChange={(e) => updateUrlParam('assignedTo', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3.5 py-2.5 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
            style={selectStyle}
          >
            <option value="">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Due date from"
            title="Due date from"
            value={dueFrom}
            onChange={(e) => updateUrlParam('dueFrom', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
            style={selectStyle}
          />
          <input
            type="date"
            aria-label="Due date to"
            title="Due date to"
            value={dueTo}
            onChange={(e) => updateUrlParam('dueTo', e.target.value)}
            className="min-h-[44px] rounded-xl border px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
            style={selectStyle}
          />
        </div>

        {hasActiveFilters && (
          <div
            className="flex items-center justify-between border-t pt-2.5 text-xs"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <span>
              {pagination.total} matching project{pagination.total === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-bold hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {viewMode === 'list' && selectedIds.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-white shadow-card"
          style={{ backgroundColor: 'var(--primary-deep)' }}
        >
          <div className="flex items-center gap-3">
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-semibold text-white/80 hover:text-white"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk change status"
              defaultValue=""
              onChange={(e) => {
                if (!e.target.value) return;
                bulkMutation.mutate({
                  ids: selectedIds,
                  action: 'status',
                  status: e.target.value,
                });
                e.target.value = '';
              }}
              className="min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={selectStyle}
            >
              <option value="">Change status...</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Bulk assign"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value === '') return;
                bulkMutation.mutate({
                  ids: selectedIds,
                  action: 'assign',
                  assignedTo: e.target.value === 'unassigned' ? null : e.target.value,
                });
                e.target.value = '';
              }}
              className="min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={selectStyle}
            >
              <option value="">Assign to...</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setBulkConfirmOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Archive Selected
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading / Error / Empty / View */}
      {recordsQuery.isLoading ? (
        <div
          className="space-y-3 rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {[...Array(5)].map((_, idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-2)' }}
            />
          ))}
        </div>
      ) : recordsQuery.isError ? (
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
            Unable to load projects
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(recordsQuery.error)}</p>
          <button
            type="button"
            onClick={() => recordsQuery.refetch()}
            className="btn-micro mt-4 min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Try Again
          </button>
        </div>
      ) : records.length === 0 ? (
        <div
          className="flex flex-col items-center rounded-2xl border p-12 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <EmptyProjectsIllustration className="h-24 w-24" />
          <h2 className="mt-4 font-display text-lg font-bold">No projects found</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {hasActiveFilters
              ? 'No projects matched your current filters.'
              : 'Create your first project to get started.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] rounded-xl border px-4 py-2.5 text-sm font-semibold hover:bg-[var(--surface-2)]"
                style={selectStyle}
              >
                Clear Filters
              </button>
            )}
            <Link
              to="/records/new"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              Create Project
            </Link>
          </div>
        </div>
      ) : viewMode === 'board' ? (
        <KanbanBoard
          records={records}
          onStatusChange={(id, nextStatus) =>
            quickStatusMutation.mutate({ id, nextStatus })
          }
        />
      ) : viewMode === 'calendar' ? (
        <div
          className="rounded-2xl border p-5 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-display text-base font-bold">Campaign Calendar (By Due Date)</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
            Campaigns grouped chronologically by scheduled launch / due date.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(
              records.reduce((acc, r) => {
                const key = r.dueDate ? formatDate(r.dueDate) : 'No Due Date';
                if (!acc[key]) acc[key] = [];
                acc[key].push(r);
                return acc;
              }, {})
            ).map(([dateLabel, items]) => (
              <div
                key={dateLabel}
                className="rounded-2xl border p-4"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <p className="mb-2.5 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--primary)' }}>
                  <span>{dateLabel}</span>
                  <span>{items.length}</span>
                </p>
                <div className="space-y-2">
                  {items.map((item) => (
                    <Link
                      key={item._id}
                      to={`/records/${item._id}`}
                      className="block rounded-xl border p-3 transition-colors hover:bg-[var(--surface-hover)]"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <p className="truncate text-sm font-bold">{item.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <ChannelBadge channel={item.channel || 'Instagram'} />
                        <StatusBadge status={item.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === 'timeline' ? (
        <div
          className="rounded-2xl border p-5 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-display text-base font-bold">Campaign Timeline (Start → Due)</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
            Schedule span, channel, and deliverable progress across active campaigns.
          </p>
          <div className="mt-4 space-y-3">
            {records.map((item) => {
              const ch = item.channel || 'Instagram';
              const grad = CHANNEL_GRADIENTS[ch] || CHANNEL_GRADIENTS.Instagram;
              return (
                <Link
                  key={item._id}
                  to={`/records/${item._id}`}
                  className="table-row-hover block rounded-2xl border p-4"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{item.title}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                        {item.clientName || 'Internal'} · {formatDate(item.startDate)} → {formatDate(item.dueDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ChannelBadge channel={ch} />
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(8, item.progress ?? 0)}%`,
                        background: grad,
                      }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className="overflow-hidden rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y text-left text-sm" style={{ borderColor: 'var(--border)' }}>
              <thead style={{ backgroundColor: 'var(--surface-2)' }}>
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all projects on page"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </th>
                  <th className="px-4 py-3.5">{renderSortButton('title', 'Title')}</th>
                  <th className="px-4 py-3.5">{renderSortButton('status', 'Status')}</th>
                  <th className="px-4 py-3.5">{renderSortButton('priority', 'Priority')}</th>
                  {visibleColumns.tags && (
                    <th
                      className="px-4 py-3.5 font-display text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--muted)' }}
                    >
                      Tags
                    </th>
                  )}
                  {visibleColumns.progress && (
                    <th className="px-4 py-3.5">{renderSortButton('progress', 'Progress')}</th>
                  )}
                  {visibleColumns.assignee && (
                    <th
                      className="px-4 py-3.5 font-display text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--muted)' }}
                    >
                      Assignee
                    </th>
                  )}
                  {visibleColumns.dueDate && (
                    <th className="px-4 py-3.5">{renderSortButton('dueDate', 'Due Date')}</th>
                  )}
                  {visibleColumns.updatedAt && (
                    <th className="px-4 py-3.5">{renderSortButton('updatedAt', 'Updated')}</th>
                  )}
                  <th
                    className="px-5 py-3.5 text-right font-display text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--muted)' }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {records.map((record) => {
                  const allowEdit = canEditRecord(record);
                  const allowDelete = canDeleteRecord(record);
                  const checked = selectedIds.includes(record._id);

                  return (
                    <tr
                      key={record._id}
                      className="transition-colors hover:bg-[var(--surface-2)]"
                      style={{ backgroundColor: checked ? 'var(--accent-soft)' : 'transparent' }}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${record.title}`}
                          checked={checked}
                          onChange={() => toggleSelectOne(record._id)}
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <Link
                          to={`/records/${record._id}`}
                          className="block truncate font-bold hover:underline"
                          style={{ color: 'var(--text-strong)' }}
                        >
                          {record.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <DueBadge dueDate={record.dueDate} status={record.status} />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {allowEdit ? (
                          <select
                            aria-label={`Quick status for ${record.title}`}
                            value={record.status}
                            disabled={quickStatusMutation.isPending}
                            onChange={(e) =>
                              quickStatusMutation.mutate({
                                id: record._id,
                                nextStatus: e.target.value,
                              })
                            }
                            className="min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-semibold"
                            style={selectStyle}
                          >
                            {PROJECT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge status={record.status} />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <PriorityBadge priority={record.priority} />
                      </td>
                      {visibleColumns.tags && (
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {(record.tags || []).slice(0, 2).map((tag) => (
                              <TagChip key={tag} tag={tag} />
                            ))}
                            {(record.tags || []).length > 2 && (
                              <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                                +{record.tags.length - 2}
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                      {visibleColumns.progress && (
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-2 w-16 overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--surface-2)' }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${record.progress ?? 0}%`,
                                  backgroundColor: 'var(--primary)',
                                }}
                              />
                            </div>
                            <span className="text-xs font-bold" style={{ color: 'var(--text-strong)' }}>
                              {record.progress ?? 0}%
                            </span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.assignee && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium">
                          {record.assignedTo?.name || (
                            <span style={{ color: 'var(--muted)' }}>Unassigned</span>
                          )}
                        </td>
                      )}
                      {visibleColumns.dueDate && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                          {formatDate(record.dueDate)}
                        </td>
                      )}
                      {visibleColumns.updatedAt && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs" style={{ color: 'var(--muted)' }}>
                          {formatDate(record.updatedAt)}
                        </td>
                      )}
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Link
                            to={`/records/${record._id}`}
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg hover:bg-[var(--surface-2)]"
                            style={{ color: 'var(--muted)' }}
                            title="View details"
                            aria-label={`View ${record.title}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {allowEdit && (
                            <Link
                              to={`/records/${record._id}/edit`}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg hover:bg-[var(--primary-soft)]"
                              style={{ color: 'var(--primary)' }}
                              title="Edit project"
                              aria-label={`Edit ${record.title}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Link>
                          )}
                          {allowDelete && (
                            <button
                              type="button"
                              onClick={() => setRecordToDelete(record)}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg hover:bg-[var(--danger-soft)]"
                              style={{ color: 'var(--danger)' }}
                              title="Delete project"
                              aria-label={`Delete ${record.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="divide-y md:hidden" style={{ borderColor: 'var(--border)' }}>
            {records.map((record) => {
              const allowEdit = canEditRecord(record);
              const allowDelete = canDeleteRecord(record);

              return (
                <div key={record._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/records/${record._id}`}
                      className="font-display text-sm font-bold hover:underline"
                      style={{ color: 'var(--text-strong)' }}
                    >
                      {record.title}
                    </Link>
                    <PriorityBadge priority={record.priority} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DueBadge dueDate={record.dueDate} status={record.status} />
                    {(record.tags || []).map((tag) => (
                      <TagChip key={tag} tag={tag} />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <span>Assignee: {record.assignedTo?.name || 'Unassigned'}</span>
                    <span>{record.progress ?? 0}% complete</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {allowEdit ? (
                      <select
                        aria-label={`Quick status for ${record.title}`}
                        value={record.status}
                        onChange={(e) =>
                          quickStatusMutation.mutate({
                            id: record._id,
                            nextStatus: e.target.value,
                          })
                        }
                        className="min-h-[44px] rounded-xl border px-3 py-1.5 text-sm font-semibold"
                        style={selectStyle}
                      >
                        {PROJECT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <StatusBadge status={record.status} />
                    )}

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/records/${record._id}`}
                        className="inline-flex min-h-[44px] items-center rounded-xl border px-3 text-xs font-semibold"
                        style={selectStyle}
                      >
                        View
                      </Link>
                      {allowEdit && (
                        <Link
                          to={`/records/${record._id}/edit`}
                          className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold"
                          style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                        >
                          Edit
                        </Link>
                      )}
                      {allowDelete && (
                        <button
                          type="button"
                          onClick={() => setRecordToDelete(record)}
                          className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold"
                          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div
            className="flex flex-col items-center justify-between gap-3 border-t px-5 py-3.5 sm:flex-row"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Page <span className="font-bold" style={{ color: 'var(--text-strong)' }}>{pagination.page}</span> of{' '}
                <span className="font-bold" style={{ color: 'var(--text-strong)' }}>{pagination.totalPages}</span> (
                {pagination.total} total)
              </p>
              <select
                aria-label="Projects per page"
                value={limit}
                onChange={(e) => updateUrlParam('limit', e.target.value)}
                className="min-h-[34px] rounded-lg border px-2 py-1 text-xs font-semibold"
                style={selectStyle}
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
              </select>
            </div>
            {pagination.totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateUrlParam('page', Math.max(1, page - 1), false)}
                  disabled={pagination.page <= 1}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={selectStyle}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateUrlParam('page', Math.min(pagination.totalPages, page + 1), false)
                  }
                  disabled={pagination.page >= pagination.totalPages}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={selectStyle}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(recordToDelete)}
        heading="Archive Project"
        title={recordToDelete?.title || ''}
        description={`Move "${recordToDelete?.title}" to the archive? An admin can restore it anytime from the Archive page.`}
        confirmLabel="Archive Project"
        isDeleting={deleteMutation.isPending}
        onCancel={() => setRecordToDelete(null)}
        onConfirm={() => {
          if (recordToDelete) deleteMutation.mutate(recordToDelete._id);
        }}
      />

      <ConfirmDeleteModal
        isOpen={bulkConfirmOpen}
        heading="Archive Selected Projects"
        title={`${selectedIds.length} projects`}
        description={`Move ${selectedIds.length} selected projects to the archive? An admin can restore them anytime.`}
        confirmLabel={`Archive ${selectedIds.length} Projects`}
        isDeleting={bulkMutation.isPending}
        onCancel={() => setBulkConfirmOpen(false)}
        onConfirm={() =>
          bulkMutation.mutate({
            ids: selectedIds,
            action: 'archive',
          })
        }
      />
    </div>
  );
}
