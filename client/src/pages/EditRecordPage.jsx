import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import {
  fetchRecordById,
  fetchWorkspaceMembers,
  updateRecord,
} from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ProjectForm } from '../components/ProjectForm';
import { usePageTitle } from '../utils/usePageTitle';

export function EditRecordPage() {
  usePageTitle('Edit Campaign');
  const { id } = useParams();
  const { tenant, canEditRecord } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');

  const recordQuery = useQuery({
    queryKey: ['record', tenant?._id, id],
    queryFn: () => fetchRecordById(id),
    enabled: Boolean(tenant?._id && id),
  });

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateRecord(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['record', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      showToast(`Campaign "${updated.title}" updated`);
      navigate(`/records/${id}`);
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'Failed to update campaign');
      setServerError(msg);
      showToast(msg, 'error');
    },
  });

  if (recordQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div
          className="h-6 w-32 animate-pulse rounded-lg"
          style={{ backgroundColor: 'var(--surface-2)' }}
        />
        <div
          className="h-96 animate-pulse rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        />
      </div>
    );
  }

  if (recordQuery.isError) {
    return (
      <div
        className="mx-auto max-w-2xl rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--danger-soft)',
          borderColor: 'var(--danger)',
          color: 'var(--danger)',
        }}
      >
        <div className="flex items-center gap-2 font-display font-bold">
          <AlertCircle className="h-5 w-5" />
          Record unavailable
        </div>
        <p className="mt-1 text-sm">{extractErrorMessage(recordQuery.error)}</p>
        <Link
          to="/records"
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Back to Campaigns
        </Link>
      </div>
    );
  }

  const record = recordQuery.data;
  if (record && !canEditRecord(record)) {
    return (
      <div
        className="mx-auto max-w-2xl rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--warning-soft)',
          borderColor: 'var(--warning)',
          color: 'var(--warning)',
        }}
      >
        <p className="font-display font-bold">Permission required</p>
        <p className="mt-1 text-sm">
          You can only edit campaigns you created or that are assigned to you.
        </p>
        <Link
          to={`/records/${id}`}
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--primary)' }}
        >
          Return to Campaign Details
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to={`/records/${id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold hover:underline"
        style={{ color: 'var(--primary)' }}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Campaign Details
      </Link>

      <div
        className="rounded-2xl border p-6 shadow-card sm:p-8"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="mb-6 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          <h1 className="font-display text-xl font-extrabold">Edit Campaign</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Update details for{' '}
            <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
              {record?.title}
            </span>
            .
          </p>
        </div>

        <ProjectForm
          initialValues={record}
          members={membersQuery.data || []}
          isSubmitting={updateMutation.isPending}
          submitLabel="Save Changes"
          serverError={serverError}
          onSubmit={(payload) => {
            setServerError('');
            updateMutation.mutate(payload);
          }}
          onCancel={() => navigate(`/records/${id}`)}
        />
      </div>
    </div>
  );
}
