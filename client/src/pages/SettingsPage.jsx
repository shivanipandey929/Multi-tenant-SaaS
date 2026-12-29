import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Building2,
  Camera,
  Lock,
  LogOut,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import {
  removeUserAvatar,
  updateOrganizationSettings,
  updateProfileSettings,
  uploadUserAvatar,
} from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Avatar';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { PasswordField } from '../components/PasswordField';
import { usePageTitle } from '../utils/usePageTitle';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

const orgSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(100),
});

export function SettingsPage() {
  usePageTitle('Settings');
  const {
    user,
    tenant,
    isAdmin,
    theme,
    setThemeChoice,
    updateSessionUser,
    updateSessionTenant,
    logoutAll,
  } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('appearance');
  const [passwordError, setPasswordError] = useState('');
  const [logoutAllConfirmOpen, setLogoutAllConfirmOpen] = useState(false);
  const fileInputRef = useRef(null);

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    ...(isAdmin ? [{ id: 'organisation', label: 'Organisation', icon: Building2 }] : []),
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: ShieldCheck },
  ];

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name || '' },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const orgForm = useForm({
    resolver: zodResolver(orgSchema),
    defaultValues: { name: tenant?.name || '' },
  });

  const profileMutation = useMutation({
    mutationFn: updateProfileSettings,
    onSuccess: (data) => {
      updateSessionUser(data.user);
      showToast('Profile updated');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to update profile'), 'error'),
  });

  const avatarUploadMutation = useMutation({
    mutationFn: uploadUserAvatar,
    onSuccess: (data) => {
      updateSessionUser(data.user);
      showToast('Profile avatar updated');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to upload avatar'), 'error'),
  });

  const avatarRemoveMutation = useMutation({
    mutationFn: removeUserAvatar,
    onSuccess: (data) => {
      updateSessionUser(data.user);
      showToast('Profile avatar removed');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to remove avatar'), 'error'),
  });

  const passwordMutation = useMutation({
    mutationFn: updateProfileSettings,
    onSuccess: () => {
      setPasswordError('');
      passwordForm.reset();
      showToast('Password changed successfully');
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'Failed to change password');
      setPasswordError(msg);
      showToast(msg, 'error');
    },
  });

  const orgMutation = useMutation({
    mutationFn: updateOrganizationSettings,
    onSuccess: (data) => {
      updateSessionTenant(data.tenant);
      showToast('Organization name updated');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to update organization'), 'error'),
  });

  const logoutAllMutation = useMutation({
    mutationFn: logoutAll,
    onSuccess: () => {
      setLogoutAllConfirmOpen(false);
      showToast('Signed out of all devices');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to log out all devices'), 'error'),
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Only PNG, JPEG, or WEBP images are allowed', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Avatar image must be 2 MB or smaller', 'error');
      return;
    }
    avatarUploadMutation.mutate(file);
  };

  const inputBase =
    'mt-1.5 block min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm';
  const inputStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  const newPassVal = passwordForm.watch('newPassword');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Customize appearance, workspace profile, avatar, and security controls.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex gap-2 overflow-x-auto rounded-2xl border p-1.5 shadow-card"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`btn-micro inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${
                active ? 'shadow-sm' : 'hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
              }`}
              style={{
                backgroundColor: active ? 'var(--brand)' : 'transparent',
                color: active ? 'var(--on-brand)' : 'var(--muted)',
              }}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: APPEARANCE */}
      {activeTab === 'appearance' && (
        <div
          className="rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-display text-base font-bold">Theme Mode</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Choose light or dark theme. Your preference is saved across sessions and synced to your profile.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              {
                id: 'light',
                title: 'Light Mode',
                desc: 'Crisp white surfaces on soft slate canvas.',
                icon: Sun,
                previewBg: '#F1F1F6',
                previewSurface: '#FFFFFF',
                previewText: '#282C3F',
                previewBrand: '#FC8019',
              },
              {
                id: 'dark',
                title: 'Dark Mode',
                desc: 'Charcoal slate surfaces with warm orange accents.',
                icon: Moon,
                previewBg: '#121316',
                previewSurface: '#1C1D22',
                previewText: '#F2F2F5',
                previewBrand: '#FF9533',
              },
            ].map((option) => {
              const Icon = option.icon;
              const selected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setThemeChoice(option.id)}
                  className="flex flex-col gap-3 rounded-2xl border p-4 text-left transition-all hover:bg-[var(--surface-2)]"
                  style={{
                    backgroundColor: selected ? 'var(--surface-2)' : 'var(--surface)',
                    borderColor: selected ? 'var(--brand)' : 'var(--border)',
                    boxShadow: selected ? '0 0 0 1px var(--brand)' : 'none',
                  }}
                >
                  {/* Live Theme Mini Preview */}
                  <div
                    className="w-full rounded-xl border p-3"
                    style={{ backgroundColor: option.previewBg, borderColor: 'rgba(128,128,128,0.2)' }}
                  >
                    <div
                      className="flex items-center justify-between rounded-lg p-2.5 shadow-sm"
                      style={{ backgroundColor: option.previewSurface }}
                    >
                      <div className="space-y-1">
                        <div className="h-2.5 w-20 rounded-full" style={{ backgroundColor: option.previewText }} />
                        <div className="h-2 w-12 rounded-full opacity-50" style={{ backgroundColor: option.previewText }} />
                      </div>
                      <span
                        className="rounded-full px-2.5 py-1 text-[10px] font-bold"
                        style={{ backgroundColor: option.previewBrand, color: '#FFFFFF' }}
                      >
                        Live
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: selected ? 'var(--brand)' : 'var(--brand-soft)',
                        color: selected ? 'var(--on-brand)' : 'var(--brand)',
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold">{option.title}</p>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                        {option.desc}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ORGANISATION (Admin Only) */}
      {activeTab === 'organisation' && isAdmin && (
        <div
          className="rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-4 flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">Organization Settings</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Visible to all members of your workspace.
              </p>
            </div>
          </div>

          <form
            onSubmit={orgForm.handleSubmit((values) => orgMutation.mutate(values))}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="org-name" className="block text-xs font-semibold">
                Organization Name
              </label>
              <input id="org-name" type="text" className={inputBase} style={inputStyle} {...orgForm.register('name')} />
              {orgForm.formState.errors.name && (
                <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                  {orgForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={orgMutation.isPending}
              className="min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {orgMutation.isPending ? 'Saving...' : 'Update Organization'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PROFILE (Avatar + Display Name) */}
      {activeTab === 'profile' && (
        <div
          className="space-y-6 rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col items-start gap-4 border-b pb-6 sm:flex-row sm:items-center" style={{ borderColor: 'var(--border)' }}>
            <Avatar name={user?.name} avatarUrl={user?.avatarUrl} size="xl" />
            <div className="flex-1">
              <h2 className="font-display text-base font-bold">Profile Avatar</h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                PNG, JPEG, or WEBP up to 2 MB. Scoped strictly to your organization.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Upload avatar image"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarUploadMutation.isPending}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--primary)' }}
                >
                  <Camera className="h-4 w-4" />
                  {avatarUploadMutation.isPending ? 'Uploading...' : 'Upload Avatar'}
                </button>
                {user?.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => avatarRemoveMutation.mutate()}
                    disabled={avatarRemoveMutation.isPending}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold hover:bg-[var(--danger-soft)]"
                    style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <form
            onSubmit={profileForm.handleSubmit((values) => profileMutation.mutate(values))}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="profile-name" className="block text-xs font-semibold">
                Display Name ({user?.email})
              </label>
              <input id="profile-name" type="text" className={inputBase} style={inputStyle} {...profileForm.register('name')} />
              {profileForm.formState.errors.name && (
                <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                  {profileForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={profileMutation.isPending}
              className="min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {profileMutation.isPending ? 'Saving...' : 'Save Name'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: SECURITY */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div
            className="rounded-2xl border p-6 shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="mb-4 flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Change Password</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Verify your current password to set a new one.
                </p>
              </div>
            </div>

            <form
              onSubmit={passwordForm.handleSubmit((values) =>
                passwordMutation.mutate({
                  currentPassword: values.currentPassword,
                  newPassword: values.newPassword,
                })
              )}
              className="space-y-4"
            >
              {passwordError && (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                    color: 'var(--danger)',
                  }}
                >
                  {passwordError}
                </div>
              )}

              <PasswordField
                id="cur-pass"
                label="Current Password"
                autoComplete="current-password"
                error={passwordForm.formState.errors.currentPassword?.message}
                registerProps={passwordForm.register('currentPassword')}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <PasswordField
                  id="new-pass"
                  label="New Password"
                  autoComplete="new-password"
                  showStrength
                  valueForStrength={newPassVal}
                  error={passwordForm.formState.errors.newPassword?.message}
                  registerProps={passwordForm.register('newPassword')}
                />

                <PasswordField
                  id="confirm-pass"
                  label="Confirm New Password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.confirmPassword?.message}
                  registerProps={passwordForm.register('confirmPassword')}
                />
              </div>

              <button
                type="submit"
                disabled={passwordMutation.isPending}
                className="min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {passwordMutation.isPending ? 'Updating...' : 'Change Password'}
              </button>
            </form>
          </div>

          <div
            className="flex flex-col justify-between gap-4 rounded-2xl border p-6 shadow-card sm:flex-row sm:items-center"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <h2 className="font-display text-base font-bold">Active Sessions</h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                Revoke all active session cookies across browsers and devices immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLogoutAllConfirmOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold hover:bg-[var(--danger-soft)]"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <LogOut className="h-4 w-4" />
              Log out of all devices
            </button>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={logoutAllConfirmOpen}
        heading="Log out of all devices"
        title={user?.email || 'Account sessions'}
        description="This invalidates every active session cookie for your account, including this browser. You will need to sign in again."
        confirmLabel="Sign Out Everywhere"
        isDeleting={logoutAllMutation.isPending}
        onCancel={() => setLogoutAllConfirmOpen(false)}
        onConfirm={() => logoutAllMutation.mutate()}
      />
    </div>
  );
}
