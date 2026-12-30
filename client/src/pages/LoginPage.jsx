import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { PasswordField } from '../components/PasswordField';
import { usePageTitle } from '../utils/usePageTitle';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(true),
});

export function LoginPage() {
  usePageTitle('Sign In');
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await login(values);
      showToast(`Welcome back to ${data.tenant.name}`);
      navigate('/');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to sign in'));
    }
  };

  return (
    <AuthSplitLayout
      title="Sign in to your workspace"
      subtitle="Enter your work email and password to continue."
    >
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

        <div>
          <label htmlFor="email" className="block text-sm font-semibold">
            Work Email
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@company.com"
              className="block min-h-[48px] w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-base transition-all focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: errors.email ? 'var(--danger)' : 'var(--border-strong)',
                color: 'var(--text)',
              }}
              {...register('email')}
            />
          </div>
          {errors.email && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.email.message}
            </p>
          )}
        </div>

        <PasswordField
          id="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password?.message}
          registerProps={register('password')}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-[var(--accent)]"
              {...register('rememberMe')}
            />
            <span>Remember me</span>
          </label>

          <Link
            to="/forgot-password"
            className="link-underline inline-flex min-h-[36px] items-center text-sm font-bold"
            style={{ color: 'var(--primary)' }}
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-micro group flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-sm disabled:opacity-50"
          style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign In
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </>
          )}
        </button>

        <p className="text-center text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
          Your data stays isolated to your organisation.
        </p>
      </form>

      <div
        className="mt-6 border-t pt-5 text-center text-sm"
        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        Setting up a new organization?{' '}
        <Link
          to="/register"
          className="link-underline font-bold"
          style={{ color: 'var(--primary)' }}
        >
          Register Organization
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
