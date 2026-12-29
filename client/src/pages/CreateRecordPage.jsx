import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createRecord, fetchWorkspaceMembers } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ProjectForm } from '../components/ProjectForm';
import { usePageTitle } from '../utils/usePageTitle';

export function CreateRecordPage() {
  usePageTitle('New Campaign');
  const { tenant } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const createMutation = useMutation({
    mutationFn: createRecord,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      showToast(`Campaign "${created.title}" created`);
      navigate(`/records/${created._id}`);
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'Failed to create campaign');
      setServerError(msg);
      showToast(msg, 'error');
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div
        className="rounded-2xl border p-6 shadow-card sm:p-8"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="mb-6 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          <h1 className="font-display text-xl font-extrabold">Create New Campaign</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Launch a campaign in{' '}
            <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
              {tenant?.name}
            </span>
            .
          </p>
        </div>

        <ProjectForm
          members={membersQuery.data || []}
          isSubmitting={createMutation.isPending}
          submitLabel="Create Campaign"
          serverError={serverError}
          onSubmit={(payload) => {
            setServerError('');
            createMutation.mutate(payload);
          }}
          onCancel={() => navigate('/records')}
        />
      </div>
    </div>
  );
}
