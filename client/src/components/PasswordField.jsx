import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

export function getPasswordStrength(value = '') {
  if (!value) return { score: 0, label: '', color: 'var(--border)' };
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/[0-9]/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'var(--danger)' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'var(--warning)' };
  if (score === 3) return { score: 3, label: 'Good', color: 'var(--primary)' };
  return { score: 4, label: 'Strong', color: 'var(--success)' };
}

export function PasswordField({
  id,
  label,
  placeholder = 'Enter password',
  autoComplete = 'current-password',
  error,
  showStrength = false,
  valueForStrength = '',
  registerProps,
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(valueForStrength) : null;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <div className="relative mt-1.5">
        <Lock
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: 'var(--muted)' }}
        />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="block min-h-[48px] w-full rounded-xl border py-2.5 pl-10 pr-12 text-base transition-all focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: error ? 'var(--danger)' : 'var(--border-strong)',
            color: 'var(--text)',
          }}
          {...registerProps}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg hover:bg-[var(--surface-2)]"
          style={{ color: 'var(--muted)' }}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {showStrength && valueForStrength && (
        <div className="mt-2">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className="h-1.5 rounded-full transition-colors"
                style={{
                  backgroundColor:
                    strength.score >= step ? strength.color : 'var(--surface-2)',
                }}
              />
            ))}
          </div>
          <p className="mt-1 text-xs font-semibold" style={{ color: strength.color }}>
            Password strength: {strength.label}
          </p>
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      )}
    </div>
  );
}
