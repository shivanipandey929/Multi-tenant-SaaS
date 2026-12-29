import { Activity, Kanban, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Wordmark } from './Wordmark';

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Every agency's client data stays separate",
    desc: 'JWT-verified tenant context isolates campaigns, budgets, and creative assets.',
  },
  {
    icon: Kanban,
    title: 'Multi-channel campaign workflows',
    desc: 'Plan Instagram, YouTube, Paid Ads, and Email drops on Board, Calendar, or Timeline.',
  },
  {
    icon: Activity,
    title: 'Real-time Socket.IO collaboration',
    desc: 'Live presence, @mentions, deliverable progress rings, and instant status updates.',
  },
];

function BrandArtwork() {
  return (
    <div
      className="relative my-3 overflow-hidden rounded-3xl border p-3.5 backdrop-blur-sm"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderColor: 'rgba(255, 255, 255, 0.25)',
      }}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        aria-hidden="true"
      >
        <defs>
          <pattern id="auth-grid" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#FFFFFF" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-grid)" />
      </svg>

      <svg viewBox="0 0 420 175" fill="none" className="relative z-10 max-h-[165px] w-full" aria-hidden="true">
        <rect
          x="18"
          y="14"
          width="255"
          height="146"
          rx="16"
          fill="rgba(255,255,255,0.14)"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />
        <rect x="32" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.12)" />
        <rect x="111" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.12)" />
        <rect x="190" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.12)" />

        <rect x="38" y="40" width="56" height="28" rx="7" fill="#FFFFFF" />
        <rect x="44" y="47" width="32" height="5" rx="2.5" fill="#282C3F" />
        <rect x="44" y="56" width="22" height="4" rx="2" fill="#FC8019" />

        <rect x="38" y="76" width="56" height="28" rx="7" fill="rgba(255,255,255,0.85)" />
        <rect x="44" y="84" width="36" height="5" rx="2.5" fill="#E1306C" />

        <rect x="117" y="40" width="56" height="32" rx="7" fill="#FFFFFF" />
        <rect x="123" y="48" width="38" height="5" rx="2.5" fill="#282C3F" />
        <rect x="123" y="58" width="26" height="5" rx="2.5" fill="#2F80ED" />

        <rect x="196" y="40" width="56" height="28" rx="7" fill="#FFFFFF" />
        <rect x="202" y="47" width="30" height="5" rx="2.5" fill="#3BA55D" />
        <rect x="202" y="57" width="40" height="4" rx="2" fill="#D6D8E0" />

        <g>
          <rect x="252" y="26" width="148" height="120" rx="18" fill="#FFFFFF" />
          <path
            d="M326 42L352 52V73C352 89 341 102 326 108C311 102 300 89 300 73V52L326 42Z"
            fill="#FFF3E8"
            stroke="#FC8019"
            strokeWidth="2.5"
          />
          <path
            d="M316 74L323 81L337 66"
            stroke="#2B8A49"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="284" y="118" width="84" height="7" rx="3.5" fill="#282C3F" />
          <rect x="298" y="130" width="56" height="5" rx="2.5" fill="#D6D8E0" />
        </g>
      </svg>
    </div>
  );
}

export function AuthSplitLayout({ title, subtitle, children }) {
  const { theme, toggleTheme } = useAuth();

  return (
    <div
      className="grid min-h-[100dvh] grid-cols-1 lg:grid-cols-12"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Left: Fixed Dark-Orange Gradient Hero Panel (vertically centered, fits 1366x768) */}
      <section className="auth-hero-panel relative flex flex-col justify-between overflow-hidden px-6 py-5 sm:px-10 lg:col-span-6 lg:py-6 xl:col-span-7">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: '#FFD166' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: '#FF2E63' }}
        />

        <header className="relative z-10 flex items-center justify-between">
          <Wordmark light />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors lg:hidden"
            style={{
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderColor: 'rgba(255,255,255,0.28)',
              color: '#FFFFFF',
            }}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <div className="relative z-10 my-auto max-w-xl py-4">
          <h2
            className="font-display font-extrabold tracking-tight"
            style={{
              color: '#FFFFFF',
              fontSize: 'clamp(1.375rem, 2.3vw, 2.25rem)',
              lineHeight: 1.15,
            }}
          >
            Agency campaign workspaces built for modern teams.
          </h2>
          <p className="mt-2 text-sm" style={{ color: 'rgba(255,255,255,0.92)' }}>
            Orchestrate client campaigns, deliverables, budgets, and live launches in one isolated workspace.
          </p>

          <div className="hidden lg:block">
            <BrandArtwork />
          </div>

          <ul className="mt-3 hidden space-y-2.5 lg:block">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <div
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-snug" style={{ color: '#FFFFFF' }}>
                      {item.title}
                    </p>
                    <p className="text-xs" style={{ color: 'rgba(255,255,255,0.88)' }}>
                      {item.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="relative z-10 hidden text-xs lg:block" style={{ color: 'rgba(255,255,255,0.8)' }}>
          TenantOS · Agency Campaign Management &amp; Multi-Tenant SaaS
        </footer>
      </section>

      {/* Right: Theme-Aware Form Column */}
      <main className="relative flex flex-col justify-center px-4 py-6 sm:px-8 lg:col-span-6 xl:col-span-5">
        <div className="absolute right-6 top-5 hidden lg:block">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" style={{ color: 'var(--warning)' }} />
            ) : (
              <Moon className="h-4 w-4" style={{ color: 'var(--brand)' }} />
            )}
          </button>
        </div>

        <div
          className="mx-auto w-full max-w-[440px] rounded-2xl border p-6 shadow-card sm:p-7"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <div className="mb-5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight" style={{ color: 'var(--text-strong)' }}>
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
