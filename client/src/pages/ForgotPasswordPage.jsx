import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { forgotPassword } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { usePageTitle } from '../utils/usePageTitle';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  usePageTitle('Forgot Password');
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await forgotPassword(values);
      setSubmitted(true);
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to send reset link'));
    }
  };

  return (
    <AuthSplitLayout
      title="Forgot your password?"
      subtitle="Enter your account email and we will send a password reset link."
    >
      {submitted ? (
        <div className="space-y-4 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold">Check your inbox</h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            If an active account matches that email, a password reset link (valid for 30 minutes) has been sent. In local development, the reset URL is also logged in the server console.
          </p>
          <Link
            to="/login"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Sign In
          </Link>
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

          <div>
            <label htmlFor="forgot-email" className="block text-sm font-semibold">
              Work Email
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              />
              <input
                id="forgot-email"
                type="email"
                inputMode="email"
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-micro flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-sm disabled:opacity-50"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {isSubmitting ? 'Sending link...' : 'Send Reset Link'}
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
