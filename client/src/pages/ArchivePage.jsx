import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Archive, RotateCcw, Trash2 } from 'lucide-react';
import { fetchRecords, permanentDeleteRecord, restoreRecord } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { formatDate } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

export function ArchivePage() {
  usePageTitle('Archive');
  const { tenant, isAdmin } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [recordToPermanentDelete, setRecordToPermanentDelete] = useState(null);

  const archiveQuery = useQuery({
    queryKey: ['records', tenant?._id, { archived: true }],
    queryFn: () => fetchRecords({ archived: 'true', limit: 50, sortBy: 'updatedAt', sortOrder: 'desc' }),
    enabled: Boolean(tenant?._id),
  });

  const restoreMutation = useMutation({
    mutationFn: (id) => restoreRecord(id),
    onSuccess: (restored) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      showToast(`"${restored.title}" restored to Campaigns`);
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to restore campaign'), 'error'),
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: (id) => permanentDeleteRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      setRecordToPermanentDelete(null);
      showToast('Campaign permanently deleted');
    },
    onError: (err) =>
      showToast(extractErrorMessage(err, 'Failed to permanently delete campaign'), 'error'),
  });

  const items = archiveQuery.data?.data || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Archive</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Soft-deleted campaigns in{' '}
          <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
            {tenant?.name}
          </span>
          . Admins can restore or permanently delete archived campaigns.
        </p>
      </div>

      {archiveQuery.isLoading ? (
        <div
          className="space-y-3 rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-2)' }}
            />
          ))}
        </div>
      ) : archiveQuery.isError ? (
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
            Unable to load archive
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(archiveQuery.error)}</p>
          <button
            type="button"
            onClick={() => archiveQuery.refetch()}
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
          <Archive className="mx-auto h-10 w-10" style={{ color: 'var(--muted)' }} />
          <h3 className="mt-3 font-display text-lg font-bold">Archive is empty</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Archived campaigns will appear here so they can be restored anytime.
          </p>
        </div>
      ) : (
        <div
          className="animate-page-enter overflow-hidden rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {items.map((proj) => (
              <div
                key={proj._id}
                className="table-row-hover flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold">{proj.title}</p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                    Archived on {formatDate(proj.archivedAt)} · Last status {proj.status}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={proj.status} />
                  <PriorityBadge priority={proj.priority} />

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        disabled={restoreMutation.isPending}
                        onClick={() => restoreMutation.mutate(proj._id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors hover:bg-[var(--surface-2)] disabled:opacity-50"
                        style={{
                          borderColor: 'var(--border-strong)',
                          color: 'var(--primary)',
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecordToPermanentDelete(proj)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                        style={{ backgroundColor: 'var(--danger)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Forever
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(recordToPermanentDelete)}
        heading="Permanently Delete Campaign"
        title={recordToPermanentDelete?.title || ''}
        description={`This will permanently delete "${recordToPermanentDelete?.title}" along with its tasks and comments. This action cannot be undone.`}
        confirmLabel="Delete Forever"
        isDeleting={permanentDeleteMutation.isPending}
        onCancel={() => setRecordToPermanentDelete(null)}
        onConfirm={() => {
          if (recordToPermanentDelete) permanentDeleteMutation.mutate(recordToPermanentDelete._id);
        }}
      />
    </div>
  );
}
