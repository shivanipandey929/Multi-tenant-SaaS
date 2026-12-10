import { Activity, Kanban, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Wordmark } from './Wordmark';

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Every organisation's data stays separate",
    desc: 'JWT-verified tenant context isolates projects, tasks, and files.',
  },
  {
    icon: Kanban,
    title: 'Plan projects on a Kanban board',
    desc: 'Drag cards across stages, track subtasks, and export filtered CSVs.',
  },
  {
    icon: Activity,
    title: 'Real-time team activity',
    desc: 'Every status change, comment, and assignment logs to your audit feed.',
  },
];

function BrandArtwork() {
  return (
    <div className="relative my-3 overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-3.5 backdrop-blur-sm">
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
        aria-hidden="true"
      >
        <defs>
          <pattern id="auth-grid" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" stroke="white" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-grid)" />
      </svg>

      <div
        className="animate-float-slow pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-35 blur-2xl"
        style={{ backgroundColor: 'var(--accent)' }}
      />
      <div
        className="animate-float-delayed pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 rounded-full opacity-30 blur-2xl"
        style={{ backgroundColor: 'var(--primary)' }}
      />

      <svg viewBox="0 0 420 175" fill="none" className="relative z-10 w-full max-h-[165px]" aria-hidden="true">
        <rect
          x="18"
          y="14"
          width="255"
          height="146"
          rx="16"
          fill="rgba(255,255,255,0.10)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
        <rect x="32" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.08)" />
        <rect x="111" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.08)" />
        <rect x="190" y="28" width="68" height="118" rx="10" fill="rgba(255,255,255,0.08)" />

        <rect x="38" y="40" width="56" height="28" rx="7" fill="rgba(255,255,255,0.92)" />
        <rect x="44" y="47" width="32" height="5" rx="2.5" fill="var(--primary-deep)" />
        <rect x="44" y="56" width="22" height="4" rx="2" fill="var(--accent)" />

        <rect x="38" y="76" width="56" height="28" rx="7" fill="rgba(255,255,255,0.75)" />
        <rect x="44" y="84" width="36" height="5" rx="2.5" fill="var(--primary)" />

        <rect x="117" y="40" width="56" height="32" rx="7" fill="rgba(255,255,255,0.96)" />
        <rect x="123" y="48" width="38" height="5" rx="2.5" fill="var(--primary-deep)" />
        <rect x="123" y="58" width="26" height="5" rx="2.5" fill="var(--info)" />

        <rect x="196" y="40" width="56" height="28" rx="7" fill="rgba(255,255,255,0.92)" />
        <rect x="202" y="47" width="30" height="5" rx="2.5" fill="var(--success)" />
        <rect x="202" y="57" width="40" height="4" rx="2" fill="var(--border-strong)" />

        <g className="animate-float-slow">
          <rect
            x="252"
            y="26"
            width="148"
            height="120"
            rx="18"
            fill="rgba(255,255,255,0.96)"
          />
          <path
            d="M326 42L352 52V73C352 89 341 102 326 108C311 102 300 89 300 73V52L326 42Z"
            fill="var(--primary-soft)"
            stroke="var(--primary)"
            strokeWidth="2.5"
          />
          <path
            d="M316 74L323 81L337 66"
            stroke="var(--accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="284" y="118" width="84" height="7" rx="3.5" fill="var(--primary-deep)" />
          <rect x="298" y="130" width="56" height="5" rx="2.5" fill="var(--border-strong)" />
        </g>
      </svg>
    </div>
  );
}

export function AuthSplitLayout({ title, subtitle, children }) {
  const { theme, toggleTheme } = useAuth();

  return (
    <div
      className="relative min-h-[100dvh] overflow-hidden text-white"
      style={{
        background:
          'linear-gradient(135deg, var(--auth-gradient-start) 0%, var(--auth-gradient-mid) 55%, var(--auth-gradient-end) 100%)',
      }}
    >
      {/* Subtle unified ambient glows across the entire page */}
      <div
        className="animate-float-slow pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: 'var(--primary)' }}
      />
      <div
        className="animate-float-delayed pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: 'var(--accent)' }}
      />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-7xl flex-col px-4 py-4 sm:px-8 lg:px-10 lg:py-6">
        {/* Unified Top Header */}
        <header className="flex items-center justify-between">
          <Wordmark light />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        {/* Unified Content Grid */}
        <div className="my-auto grid grid-cols-1 items-center gap-8 py-4 lg:grid-cols-12 lg:gap-12">
          {/* Left Brand Showcase */}
          <section className="lg:col-span-6 xl:col-span-7">
            <h2
              className="font-display font-extrabold tracking-tight text-white"
              style={{ fontSize: 'clamp(1.375rem, 2.3vw, 2.25rem)', lineHeight: 1.15 }}
            >
              Tenant-isolated workspaces built for B2B teams.
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-purple-100/90">
              Organize projects, subtasks, and team activity inside one dedicated organization space.
            </p>

            <div className="hidden lg:block lg:max-w-xl">
              <BrandArtwork />
            </div>

            <ul className="mt-3 hidden space-y-2.5 lg:block lg:max-w-xl">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold leading-snug text-white">{item.title}</p>
                      <p className="text-xs text-purple-100/85">{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Right Floating Form Card on the same unified canvas */}
          <main className="lg:col-span-6 xl:col-span-5">
            <div
              className="mx-auto w-full max-w-md rounded-3xl border p-6 shadow-cardHover sm:p-7"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <div className="mb-5">
                <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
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

        <footer className="hidden text-xs text-purple-200/80 lg:block">
          TenantOS · Multi-Tenant Workspace &amp; Data Management
        </footer>
      </div>
    </div>
  );
}
