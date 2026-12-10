import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2, Info, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { PasswordField } from '../components/PasswordField';
import { usePageTitle } from '../utils/usePageTitle';

const registerSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(100, 'Organization name cannot exceed 100 characters'),
  adminName: z
    .string()
    .trim()
    .min(2, 'Admin name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

export function RegisterPage() {
  usePageTitle('Register Organization');
  const { registerOrg } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [showJoinNote, setShowJoinNote] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: '',
      adminName: '',
      email: '',
      password: '',
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await registerOrg(values);
      showToast(`Workspace "${data.tenant.name}" created`);
      navigate('/');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to register organization'));
    }
  };

  const inputClass =
    'block min-h-[44px] w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-base transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm';

  return (
    <AuthSplitLayout
      title="Create your organization"
      subtitle="Creates a new organization workspace and its first Tenant Admin account."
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
          <label htmlFor="organizationName" className="block text-sm font-semibold">
            Organization Name
          </label>
          <div className="relative mt-1.5">
            <Building2
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              id="organizationName"
              type="text"
              placeholder="e.g., Nova Logistics"
              className={inputClass}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: errors.organizationName ? 'var(--danger)' : 'var(--border-strong)',
                color: 'var(--text)',
              }}
              {...register('organizationName')}
            />
          </div>
          {errors.organizationName && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.organizationName.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="adminName" className="block text-sm font-semibold">
            Admin Full Name
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              id="adminName"
              type="text"
              placeholder="e.g., Shivani Pandey"
              className={inputClass}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: errors.adminName ? 'var(--danger)' : 'var(--border-strong)',
                color: 'var(--text)',
              }}
              {...register('adminName')}
            />
          </div>
          {errors.adminName && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.adminName.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-semibold">
            Admin Email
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
              placeholder="admin@novalogistics.com"
              className={inputClass}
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
          placeholder="Minimum 6 characters"
          autoComplete="new-password"
          showStrength
          valueForStrength={passwordValue}
          error={errors.password?.message}
          registerProps={register('password')}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {isSubmitting ? 'Creating workspace...' : 'Register Organization'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div
        className="mt-5 space-y-3 border-t pt-4 text-center text-sm"
        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        <div>
          Already have an account?{' '}
          <Link to="/login" className="font-bold hover:underline" style={{ color: 'var(--primary)' }}>
            Sign In
          </Link>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowJoinNote((prev) => !prev)}
            className="text-xs font-bold hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            Join an existing organisation
          </button>
          {showJoinNote && (
            <div
              className="mt-2 flex items-start gap-2 rounded-xl border p-3 text-left text-xs"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} />
              <p>
                Members cannot self-register into another organization. Ask your Tenant Admin to add your email and temporary password from the{' '}
                <span className="font-bold">Team</span> page, then{' '}
                <Link to="/login" className="font-bold underline" style={{ color: 'var(--primary)' }}>
                  sign in here
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </AuthSplitLayout>
  );
}
