import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { resetPassword } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { PasswordField } from '../components/PasswordField';
import { usePageTitle } from '../utils/usePageTitle';

const schema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  usePageTitle('Reset Password');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = searchParams.get('token') || '';
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const passwordVal = watch('password');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await resetPassword({ token, password: values.password });
      setDone(true);
      showToast('Password updated. Please sign in.');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Invalid or expired reset link'));
    }
  };

  return (
    <AuthSplitLayout
      title="Set a new password"
      subtitle="Choose a strong password for your TenantOS account."
    >
      {!token ? (
        <div className="space-y-4 text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--danger)' }}>
            Missing password reset token. Please request a new reset link.
          </p>
          <Link
            to="/forgot-password"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            Request New Link
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold">Password reset complete</h2>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="min-h-[48px] w-full rounded-full px-5 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            Sign In Now
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              {serverError}
            </div>
          )}

          <PasswordField
            id="reset-password"
            label="New Password"
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            showStrength
            valueForStrength={passwordVal}
            error={errors.password?.message}
            registerProps={register('password')}
          />

          <PasswordField
            id="reset-confirm"
            label="Confirm New Password"
            placeholder="Re-enter password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            registerProps={register('confirmPassword')}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-micro flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-sm disabled:opacity-50"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isSubmitting ? 'Updating password...' : 'Update Password'}
          </button>

          <div className="pt-2 text-center">
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthSplitLayout>
  );
}
