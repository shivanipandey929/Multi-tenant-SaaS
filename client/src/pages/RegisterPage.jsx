import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Briefcase, Building2, CheckCircle2, Info, Mail, User } from 'lucide-react';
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
  industry: z.string().trim().optional().default('Creative Agency'),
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

const STEPS = [
  { id: 1, label: 'Organisation' },
  { id: 2, label: 'Admin Account' },
  { id: 3, label: 'Review & Create' },
];

export function RegisterPage() {
  usePageTitle('Register Organization');
  const { registerOrg } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const [step, setStep] = useState(1);
  const [serverError, setServerError] = useState('');
  const [showJoinNote, setShowJoinNote] = useState(false);

  const {
    register,
    watch,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: '',
      industry: 'Creative Agency',
      adminName: '',
      email: '',
      password: '',
    },
  });

  const values = watch();

  const goNext = async () => {
    setServerError('');
    if (step === 1) {
      const ok = await trigger(['organizationName']);
      if (ok) setStep(2);
    } else if (step === 2) {
      const ok = await trigger(['adminName', 'email', 'password']);
      if (ok) setStep(3);
    }
  };

  const onSubmit = async (formValues) => {
    setServerError('');
    try {
      const data = await registerOrg({
        organizationName: formValues.organizationName,
        adminName: formValues.adminName,
        email: formValues.email,
        password: formValues.password,
      });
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
      subtitle="Set up an isolated agency workspace in three quick steps."
    >
      {/* 3-Step Progress Bar */}
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
          {STEPS.map((s) => (
            <span
              key={s.id}
              style={{ color: step >= s.id ? 'var(--brand)' : 'var(--muted)' }}
            >
              {s.id}. {s.label}
            </span>
          ))}
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${(step / 3) * 100}%`,
              backgroundColor: 'var(--brand)',
            }}
          />
        </div>
      </div>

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

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={reduced ? false : { opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -10 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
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
                    placeholder="e.g., Nova Creative Agency"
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
                <label htmlFor="industry" className="block text-sm font-semibold">
                  Agency Focus
                </label>
                <div className="relative mt-1.5">
                  <Briefcase
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--muted)' }}
                  />
                  <select
                    id="industry"
                    className={inputClass}
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text)',
                    }}
                    {...register('industry')}
                  >
                    <option value="Creative Agency">Creative Agency</option>
                    <option value="Performance Marketing">Performance Marketing</option>
                    <option value="Social Media Studio">Social Media Studio</option>
                    <option value="Brand & Events">Brand &amp; Events</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={goNext}
                className="btn-micro flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-sm"
                style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
              >
                Continue to Admin Account
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={reduced ? false : { opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -10 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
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
                    placeholder="admin@novacreative.com"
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
                valueForStrength={values.password}
                error={errors.password?.message}
                registerProps={register('password')}
              />

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-micro flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-bold hover:bg-[var(--surface-2)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="btn-micro flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-sm"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  Review &amp; Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={reduced ? false : { opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -10 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              <div
                className="space-y-2.5 rounded-2xl border p-4 text-sm"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2 font-display font-bold" style={{ color: 'var(--success)' }}>
                  <CheckCircle2 className="h-4 w-4" />
                  Ready to launch workspace
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--muted)' }}>Organization</span>
                  <span className="font-bold">{values.organizationName}</span>
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--muted)' }}>Focus</span>
                  <span className="font-semibold">{values.industry}</span>
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--muted)' }}>Tenant Admin</span>
                  <span className="font-bold">{values.adminName}</span>
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--muted)' }}>Email</span>
                  <span className="font-semibold">{values.email}</span>
                </div>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  className="btn-micro flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-bold hover:bg-[var(--surface-2)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-micro flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-sm disabled:opacity-50"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  {isSubmitting ? 'Creating workspace...' : 'Register Organization'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      <div
        className="mt-5 space-y-3 border-t pt-4 text-center text-sm"
        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        <div>
          Already have an account?{' '}
          <Link to="/login" className="font-bold hover:underline" style={{ color: 'var(--brand-text)' }}>
            Sign In
          </Link>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowJoinNote((prev) => !prev)}
            className="text-xs font-bold hover:underline"
            style={{ color: 'var(--brand-text)' }}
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
              <Info className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--brand)' }} />
              <p>
                Members cannot self-register into another organization. Ask your Tenant Admin to add your email and temporary password from the{' '}
                <span className="font-bold">Team</span> page, then{' '}
                <Link to="/login" className="font-bold underline" style={{ color: 'var(--brand)' }}>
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
