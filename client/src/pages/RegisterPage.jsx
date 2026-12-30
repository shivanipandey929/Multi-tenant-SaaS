import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  Lock,
  Mail,
  Shield,
  User,
  Users,
} from 'lucide-react';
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

const ROLE_CARDS = [
  {
    id: 'owner',
    title: 'Agency Owner / Tenant Admin',
    desc: 'Create a new organisation and manage your campaigns, team and settings.',
    icon: Building2,
    heroLine: 'Launch a dedicated agency workspace with full admin control.',
    disabled: false,
  },
  {
    id: 'member',
    title: 'Team Member / Tenant User',
    desc: 'Your admin adds you to a workspace. Sign in with the credentials they shared.',
    icon: Users,
    heroLine: 'Already invited by your admin? Sign in directly to your workspace.',
    disabled: false,
  },
  {
    id: 'superadmin',
    title: 'Platform Admin / Super Admin',
    desc: 'Manages all organisations on the platform.',
    icon: Shield,
    heroLine: 'Platform administration is provisioned by invitation only.',
    disabled: true,
    badge: 'Invite only',
  },
];

export function RegisterPage() {
  usePageTitle('Register Organization');
  const { registerOrg } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const [step, setStep] = useState(1);
  const [selectedRole, setSelectedRole] = useState('owner');
  const [serverError, setServerError] = useState('');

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
  const activeRoleCard = ROLE_CARDS.find((c) => c.id === selectedRole) || ROLE_CARDS[0];
  const heroNote =
    step === 2
      ? 'Step 2 of 2: Set up your organisation and first Tenant Admin account.'
      : activeRoleCard.heroLine;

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
    'block min-h-[48px] w-full rounded-xl border py-2 pl-10 pr-3.5 text-base transition-all focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm';

  return (
    <AuthSplitLayout
      title={step === 1 ? 'Choose how you want to get started' : 'Create your organization'}
      subtitle={
        step === 1
          ? 'Select your role to continue to the right workspace flow.'
          : 'Creates a new organization workspace and its first Tenant Admin.'
      }
      heroNote={heroNote}
    >
      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div
            key="role-step"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-3"
          >
            {ROLE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              const isSelected = !card.disabled && selectedRole === card.id;
              return (
                <motion.button
                  key={card.id}
                  type="button"
                  disabled={card.disabled}
                  aria-disabled={card.disabled}
                  onClick={() => !card.disabled && setSelectedRole(card.id)}
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: reduced ? 0 : idx * 0.05 }}
                  whileHover={
                    card.disabled || reduced
                      ? undefined
                      : { y: -3, transition: { type: 'spring', stiffness: 320, damping: 22 } }
                  }
                  className={`relative flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
                    card.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  }`}
                  style={{
                    backgroundColor: isSelected ? 'var(--brand-soft)' : 'var(--surface-2)',
                    borderColor: isSelected ? 'var(--brand)' : 'var(--border)',
                    boxShadow: isSelected ? '0 0 0 1px var(--brand), var(--shadow-hover)' : 'none',
                  }}
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: isSelected ? 'var(--brand)' : 'var(--surface)',
                      color: isSelected ? 'var(--on-brand)' : 'var(--brand-text)',
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                        {card.title}
                      </p>
                      {card.badge ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
                        >
                          <Lock className="h-2.5 w-2.5" />
                          {card.badge}
                        </span>
                      ) : (
                        isSelected && (
                          <span
                            className="flex h-5 w-5 items-center justify-center rounded-full"
                            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        )
                      )}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {card.desc}
                    </p>
                  </div>
                </motion.button>
              );
            })}

            <div className="pt-1">
              {selectedRole === 'owner' ? (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-micro flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-sm"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  Continue as Agency Owner
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="btn-micro flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-sm"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  Go to Sign in
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="form-step"
            initial={reduced ? false : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -10 }}
            transition={{ duration: 0.18 }}
          >
            {/* Progress indicator: Step 2 of 2 */}
            <div className="mb-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--brand-text)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to role selection
                </button>
                <span style={{ color: 'var(--muted)' }}>Step 2 of 2</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
                <div className="h-full w-full rounded-full" style={{ backgroundColor: 'var(--brand)' }} />
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
              {serverError && (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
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
                <label htmlFor="organizationName" className="block text-xs font-bold">
                  Organization Name
                </label>
                <div className="relative mt-1">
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
                  <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                    {errors.organizationName.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="adminName" className="block text-xs font-bold">
                  Your Name
                </label>
                <div className="relative mt-1">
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
                  <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                    {errors.adminName.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-bold">
                  Work Email
                </label>
                <div className="relative mt-1">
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
                  <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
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
                className="btn-micro mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-sm disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating workspace...
                  </>
                ) : (
                  <>
                    Register Organization
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                Your data stays isolated to your organisation.
              </p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="mt-4 border-t pt-3.5 text-center text-sm"
        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        Already have an account?{' '}
        <Link to="/login" className="font-bold hover:underline" style={{ color: 'var(--brand-text)' }}>
          Sign In
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
