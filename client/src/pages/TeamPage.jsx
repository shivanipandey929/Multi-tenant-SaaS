import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Shield, UserCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import {
  addTeamMember,
  fetchTeamMembers,
  updateTeamMember,
} from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { ROLES } from '../constants/project';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Avatar';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { PasswordField } from '../components/PasswordField';
import { formatDate } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

const memberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(6, 'Temporary password must be at least 6 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  role: z.enum([ROLES.TENANT_USER, ROLES.TENANT_ADMIN]),
});

export function TeamPage() {
  usePageTitle('Team');
  const { tenant, user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [memberToToggle, setMemberToToggle] = useState(null);

  const teamQuery = useQuery({
    queryKey: ['team', tenant?._id],
    queryFn: fetchTeamMembers,
    enabled: Boolean(tenant?._id),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: ROLES.TENANT_USER,
    },
  });

  const addMutation = useMutation({
    mutationFn: addTeamMember,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      showToast(`${created.name} added to ${tenant?.name}`);
      reset({ name: '', email: '', password: '', role: ROLES.TENANT_USER });
      setServerError('');
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'Failed to add team member');
      setServerError(msg);
      showToast(msg, 'error');
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: ({ id, payload }) => updateTeamMember(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      setMemberToToggle(null);
      showToast(`Updated ${updated.name}`);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'Failed to update member'), 'error');
    },
  });

  const inputBase =
    'mt-1.5 block min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm';
  const inputStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  const members = teamQuery.data || [];
  const maxWorkload = Math.max(1, ...members.map((m) => m.activeProjectsCount || 0));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Team Members</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Roles, active workload, and member access for{' '}
          <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
            {tenant?.name}
          </span>
          .
        </p>
      </div>

      <div className={`grid grid-cols-1 gap-6 ${isAdmin ? 'lg:grid-cols-3' : ''}`}>
        {isAdmin && (
          <div
            className="rounded-2xl border p-6 shadow-card lg:col-span-1"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="mb-4 flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <UserPlus className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Add Team Member</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  They can sign in right away.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSubmit((values) => addMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              {serverError && (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                    color: 'var(--danger)',
                  }}
                >
                  {serverError}
                </div>
              )}

              <div>
                <label htmlFor="member-name" className="block text-xs font-semibold">
                  Full Name
                </label>
                <input
                  id="member-name"
                  type="text"
                  placeholder="e.g., Rohan Verma"
                  className={inputBase}
                  style={inputStyle}
                  {...register('name')}
                />
                {errors.name && (
                  <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="member-email" className="block text-xs font-semibold">
                  Email Address
                </label>
                <input
                  id="member-email"
                  type="email"
                  inputMode="email"
                  placeholder="rohan@company.com"
                  className={inputBase}
                  style={inputStyle}
                  {...register('email')}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                    {errors.email.message}
                  </p>
                )}
              </div>

              <PasswordField
                id="member-password"
                label="Temporary Password"
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                error={errors.password?.message}
                registerProps={register('password')}
              />

              <div>
                <label htmlFor="member-role" className="block text-xs font-semibold">
                  Role
                </label>
                <select
                  id="member-role"
                  className={inputBase}
                  style={inputStyle}
                  {...register('role')}
                >
                  <option value={ROLES.TENANT_USER}>Tenant User</option>
                  <option value={ROLES.TENANT_ADMIN}>Tenant Admin</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={addMutation.isPending}
                className="min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {addMutation.isPending ? 'Adding member...' : 'Add Team Member'}
              </button>
            </form>
          </div>
        )}

        <div
          className={`rounded-2xl border p-6 shadow-card ${isAdmin ? 'lg:col-span-2' : ''}`}
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--surface-2)', color: 'var(--primary)' }}
              >
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Organization Directory</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {members.filter((m) => m.isActive).length} active · {members.length} total
                </p>
              </div>
            </div>
          </div>

          {teamQuery.isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl"
                  style={{ backgroundColor: 'var(--surface-2)' }}
                />
              ))}
            </div>
          ) : teamQuery.isError ? (
            <div
              className="rounded-xl border p-4 text-sm"
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4" />
                {extractErrorMessage(teamQuery.error)}
              </div>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {members.map((member) => {
                const isCurrentUser = String(member._id) === String(user?._id);
                const isMemberAdmin = member.role === ROLES.TENANT_ADMIN;
                const activeCount = member.activeProjectsCount || 0;
                const workloadPct = Math.round((activeCount / maxWorkload) * 100);

                return (
                  <div
                    key={member._id}
                    className={`flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center ${
                      !member.isActive ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={member.name} avatarUrl={member.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold">{member.name}</p>
                          {isCurrentUser && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              You
                            </span>
                          )}
                          {!member.isActive && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: 'var(--surface-2)', color: 'var(--muted)' }}
                            >
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
                          {member.email} · Joined {formatDate(member.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      {/* Workload Bar */}
                      <div className="w-32">
                        <div
                          className="flex items-center justify-between text-[11px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          <span>Active</span>
                          <span className="font-bold" style={{ color: 'var(--text-strong)' }}>
                            {activeCount} project{activeCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div
                          className="mt-1 h-2 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--surface-2)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${activeCount > 0 ? Math.max(12, workloadPct) : 0}%`,
                              backgroundColor: 'var(--primary)',
                            }}
                          />
                        </div>
                      </div>

                      {isAdmin && !isCurrentUser ? (
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Change role for ${member.name}`}
                            value={member.role}
                            disabled={updateMemberMutation.isPending}
                            onChange={(e) =>
                              updateMemberMutation.mutate({
                                id: member._id,
                                payload: { role: e.target.value },
                              })
                            }
                            className="min-h-[40px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold"
                            style={inputStyle}
                          >
                            <option value={ROLES.TENANT_USER}>Tenant User</option>
                            <option value={ROLES.TENANT_ADMIN}>Tenant Admin</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setMemberToToggle(member)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors"
                            style={{
                              backgroundColor: member.isActive
                                ? 'var(--danger-soft)'
                                : 'var(--success-soft)',
                              color: member.isActive ? 'var(--danger)' : 'var(--success)',
                            }}
                          >
                            {member.isActive ? (
                              <>
                                <UserMinus className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Reactivate
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: isMemberAdmin
                              ? 'var(--primary-soft)'
                              : 'var(--surface-2)',
                            color: isMemberAdmin ? 'var(--primary)' : 'var(--muted)',
                          }}
                        >
                          {isMemberAdmin && <Shield className="h-3 w-3" />}
                          {member.roleLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(memberToToggle)}
        heading={memberToToggle?.isActive ? 'Deactivate Team Member' : 'Reactivate Team Member'}
        title={memberToToggle?.email || ''}
        description={
          memberToToggle?.isActive
            ? `Deactivating ${memberToToggle?.name} will immediately revoke their workspace sign-in access.`
            : `Reactivating ${memberToToggle?.name} will restore their access to ${tenant?.name}.`
        }
        confirmLabel={memberToToggle?.isActive ? 'Deactivate' : 'Reactivate'}
        isDeleting={updateMemberMutation.isPending}
        onCancel={() => setMemberToToggle(null)}
        onConfirm={() =>
          memberToToggle &&
          updateMemberMutation.mutate({
            id: memberToToggle._id,
            payload: { isActive: !memberToToggle.isActive },
          })
        }
      />
    </div>
  );
}
