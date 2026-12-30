import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  Briefcase,
  Calendar,
  Code2,
  Film,
  Kanban,
  Megaphone,
  Moon,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Wordmark } from './Wordmark';

const FEATURE_LINES = [
  { icon: ShieldCheck, text: 'Strict JWT-isolated agency workspaces' },
  { icon: Kanban, text: 'Board, Calendar & Timeline campaign workflows' },
  { icon: Activity, text: 'Real-time Socket.IO presence & live updates' },
];

const INDUSTRIES = [
  { label: 'Marketing agencies', short: 'Marketing', icon: Megaphone },
  { label: 'Creative studios', short: 'Creative', icon: Palette },
  { label: 'Media houses', short: 'Media', icon: Film },
  { label: 'Consulting firms', short: 'Consulting', icon: Briefcase },
  { label: 'Software teams', short: 'Software', icon: Code2 },
  { label: 'Event companies', short: 'Events', icon: Sparkles },
];

function FloatingCardsGrid({ parallax }) {
  const reduced = useReducedMotion();
  const px = reduced ? 0 : parallax.x * 6;
  const py = reduced ? 0 : parallax.y * 6;

  return (
    <div
      className="mt-3 hidden lg:block"
      style={{
        transform: `translate3d(${px}px, ${py}px, 0)`,
        transition: 'transform 0.25s ease-out',
      }}
      aria-hidden="true"
    >
      <div className="grid max-w-xl grid-cols-12 gap-2.5">
        {/* 1. Campaign Card with Progress Bar */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          className="col-span-5 rounded-2xl border p-3 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderColor: 'rgba(255,255,255,0.24)',
            color: '#FFFFFF',
          }}
        >
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
              Instagram
            </span>
            <span>Launch</span>
          </div>
          <p className="mt-1.5 truncate text-xs font-extrabold">Campaign Drop</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}>
            <div className="h-full w-4/5 rounded-full bg-white" />
          </div>
        </motion.div>

        {/* 2. Chart Card with Animated Bars */}
        <motion.div
          animate={reduced ? undefined : { y: [0, 4, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="col-span-4 rounded-2xl border p-3 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderColor: 'rgba(255,255,255,0.24)',
            color: '#FFFFFF',
          }}
        >
          <span className="text-[10px] font-bold opacity-90">Channel Velocity</span>
          <div className="mt-2 flex h-7 items-end gap-1.5">
            {[40, 68, 52, 85, 70, 96].map((h, i) => (
              <motion.div
                key={i}
                animate={reduced ? undefined : { scaleY: [0.85, 1, 0.85] }}
                transition={{ duration: 2.6 + i * 0.25, repeat: Infinity, ease: 'easeInOut' }}
                className="flex-1 origin-bottom rounded-t-sm bg-white"
                style={{ height: `${h}%`, opacity: i === 5 ? 0.95 : 0.6 }}
              />
            ))}
          </div>
        </motion.div>

        {/* 3. Calendar Card */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 5.1, repeat: Infinity, ease: 'easeInOut' }}
          className="col-span-3 flex flex-col justify-between rounded-2xl border p-3 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderColor: 'rgba(255,255,255,0.24)',
            color: '#FFFFFF',
          }}
        >
          <Calendar className="h-4 w-4 opacity-90" />
          <div>
            <p className="text-[11px] font-extrabold">Schedule</p>
            <p className="text-[10px] opacity-80">Due dates</p>
          </div>
        </motion.div>

        {/* 4. Shield Tenant Isolated Badge */}
        <motion.div
          animate={reduced ? undefined : { y: [0, 3, 0] }}
          transition={{ duration: 6.0, repeat: Infinity, ease: 'easeInOut' }}
          className="col-span-6 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderColor: 'rgba(255,255,255,0.24)',
            color: '#FFFFFF',
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="truncate text-xs font-extrabold">Tenant Isolated · JWT Scoped</span>
        </motion.div>

        {/* 5. Live Team Online Avatars Card */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 5.7, repeat: Infinity, ease: 'easeInOut' }}
          className="col-span-6 flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderColor: 'rgba(255,255,255,0.24)',
            color: '#FFFFFF',
          }}
        >
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            <span className="text-[11px] font-bold">Team online</span>
          </div>
          <div className="flex -space-x-1.5">
            {['AM', 'SP', 'RK'].map((init) => (
              <span
                key={init}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/40 text-[9px] font-extrabold"
                style={{ backgroundColor: 'rgba(255,255,255,0.22)', color: '#FFFFFF' }}
              >
                {init}
              </span>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export function AuthSplitLayout({ title, subtitle, heroNote, children }) {
  const { theme, toggleTheme } = useAuth();
  const reduced = useReducedMotion();
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [industryIdx, setIndustryIdx] = useState(0);
  const isDark = theme === 'dark';

  useEffect(() => {
    if (reduced) return undefined;
    const timer = setInterval(() => {
      setIndustryIdx((prev) => (prev + 1) % INDUSTRIES.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [reduced]);

  const handleMouseMove = (e) => {
    if (reduced) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative flex min-h-[100dvh] flex-col overflow-x-hidden lg:h-[100dvh] lg:overflow-hidden"
      style={{
        background: isDark
          ? 'linear-gradient(135deg, #14101A 0%, #1E1424 55%, #16111D 100%)'
          : 'linear-gradient(135deg, #FC8019 0%, #FF5A2C 52%, #D93829 100%)',
        color: '#FFFFFF',
      }}
    >
      {/* Background Mesh, Dot Grid, Drifting Blobs & Subtle Vignette */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg className="absolute inset-0 h-full w-full opacity-[0.12]">
          <defs>
            <pattern id="auth-bg-dots" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.1" fill="#FFFFFF" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-bg-dots)" />
        </svg>

        <motion.div
          animate={reduced ? undefined : { x: [0, 18, 0], y: [0, -14, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-24 -top-24 h-80 w-80 rounded-full blur-3xl"
          style={{ backgroundColor: '#FFD166', opacity: isDark ? 0.14 : 0.28 }}
        />
        <motion.div
          animate={reduced ? undefined : { x: [0, -16, 0], y: [0, 16, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-24 right-1/4 h-96 w-96 rounded-full blur-3xl"
          style={{ backgroundColor: '#FF3D68', opacity: isDark ? 0.18 : 0.25 }}
        />
        <motion.div
          animate={reduced ? undefined : { x: [0, 10, 0], y: [0, 12, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-10 top-10 h-64 w-64 rounded-full blur-3xl"
          style={{ backgroundColor: '#FC8019', opacity: isDark ? 0.18 : 0.2 }}
        />

        <div
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 52%, rgba(0, 0, 0, 0.22) 100%)',
          }}
        />
      </div>

      {/* Main Content Frame */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-5 py-3.5 sm:px-8 lg:min-h-0 lg:px-10 lg:py-4">
        {/* Always-visible Header */}
        <header className="flex shrink-0 items-center justify-between">
          <Wordmark light />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:scale-105"
            style={{
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderColor: 'rgba(255,255,255,0.28)',
              color: '#FFFFFF',
            }}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        {/* Two Zones */}
        <div className="my-auto grid grid-cols-1 items-center gap-5 py-2 lg:min-h-0 lg:grid-cols-12 lg:gap-8">
          {/* Left Zone: Visual Showcase */}
          <section className="lg:col-span-6 xl:col-span-7">
            <h2
              className="font-display font-extrabold tracking-tight"
              style={{
                color: '#FFFFFF',
                fontSize: 'clamp(1.3rem, 2.2vw, 2.1rem)',
                lineHeight: 1.14,
              }}
            >
              Agency campaign workspaces built for modern teams.
            </h2>
            <p className="mt-1.5 max-w-xl text-xs sm:text-sm" style={{ color: 'rgba(255,255,255,0.9)' }}>
              Orchestrate client campaigns, deliverables, budgets, and live launches in one isolated workspace.
            </p>

            {/* Built For Rotating Industry Ticker + Chips */}
            <div className="mt-3 hidden lg:block">
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'rgba(255,255,255,0.92)' }}>
                <span>Built for teams like</span>
                <span
                  className="inline-flex min-w-[165px] items-center overflow-hidden rounded-full px-3 py-0.5 font-extrabold"
                  style={{ backgroundColor: 'rgba(255,255,255,0.22)', color: '#FFFFFF' }}
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={INDUSTRIES[industryIdx].label}
                      initial={reduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                    >
                      {INDUSTRIES[industryIdx].label}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {INDUSTRIES.map((ind, idx) => {
                  const Icon = ind.icon;
                  const active = idx === industryIdx;
                  return (
                    <span
                      key={ind.short}
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all duration-300"
                      style={{
                        backgroundColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
                        borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.24)',
                        color: active ? '#B84A00' : '#FFFFFF',
                      }}
                    >
                      <Icon className="h-3 w-3" />
                      {ind.short}
                    </span>
                  );
                })}
              </div>
            </div>

            {heroNote && (
              <p
                className="mt-2.5 inline-block rounded-full px-3 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }}
              >
                {heroNote}
              </p>
            )}

            {/* 3 Short One-Line Features */}
            <ul className="mt-2.5 hidden space-y-1.5 lg:block">
              {FEATURE_LINES.map((f) => {
                const Icon = f.icon;
                return (
                  <li key={f.text} className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.94)' }}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{f.text}</span>
                  </li>
                );
              })}
            </ul>

            <FloatingCardsGrid parallax={parallax} />

            <p className="mt-2.5 hidden text-[11px] font-bold tracking-wide opacity-85 lg:block">
              Campaigns · Deliverables · Budgets · Live updates
            </p>
          </section>

          {/* Right Zone: Glass Card with Thin Gradient Border */}
          <main className="lg:col-span-6 xl:col-span-5">
            <div
              className="mx-auto w-full max-w-[460px] rounded-[24px] p-[1px] shadow-2xl"
              style={{
                background: isDark
                  ? 'linear-gradient(135deg, rgba(255,149,51,0.45), rgba(255,255,255,0.12), rgba(255,61,104,0.35))'
                  : 'linear-gradient(135deg, rgba(255,255,255,0.75), rgba(255,255,255,0.28), rgba(255,209,102,0.6))',
              }}
            >
              <div
                className="rounded-[23px] p-5 backdrop-blur-xl sm:p-6 lg:max-h-[calc(100dvh-6.2rem)] lg:overflow-y-auto"
                style={{
                  backgroundColor: isDark ? 'rgba(24, 20, 32, 0.92)' : 'rgba(255, 255, 255, 0.95)',
                  color: 'var(--text)',
                }}
              >
                <div className="mb-3.5 flex items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl" style={{ color: 'var(--text-strong)' }}>
                      {title}
                    </h1>
                    {subtitle && (
                      <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
                        {subtitle}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    <Wordmark compact />
                  </div>
                </div>
                {children}
              </div>
            </div>
          </main>
        </div>

        <footer className="hidden shrink-0 text-[11px] opacity-80 lg:block">
          TenantOS · Agency Campaign Management &amp; Multi-Tenant SaaS
        </footer>
      </div>
    </div>
  );
}
