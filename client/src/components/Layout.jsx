import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  Archive,
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  Home,
  Kanban,
  Keyboard,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { fetchNotifications } from '../api/workspaceApi';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../utils/format';
import { Avatar } from './Avatar';
import { Wordmark } from './Wordmark';
import { NotificationBell } from './NotificationBell';
import { CommandPalette } from './CommandPalette';
import { ShortcutsModal } from './ShortcutsModal';

export function Layout() {
  const { user, tenant, isAdmin, theme, toggleTheme, logout } = useAuth();
  const { connected, latestActivity } = useSocket();
  const reducedMotion = useReducedMotion();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('tenantos_sidebar_collapsed');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return window.innerWidth >= 768 && window.innerWidth < 1024;
    } catch {
      return false;
    }
  });
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const wsRef = useRef(null);
  const profRef = useRef(null);

  const notifQuery = useQuery({
    queryKey: ['notifications', tenant?._id, user?._id],
    queryFn: fetchNotifications,
    enabled: Boolean(tenant?._id && user?._id),
  });
  const unreadCount = notifQuery.data?.unreadCount || 0;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tenantos_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setMobileMoreOpen(false);
    setWorkspaceMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutside(e) {
      if (wsRef.current && !wsRef.current.contains(e.target)) setWorkspaceMenuOpen(false);
      if (profRef.current && !profRef.current.contains(e.target)) setProfileMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    let gPrefix = false;
    let gTimer = null;

    function onKeyDown(e) {
      const tag = e.target?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      const key = e.key.toLowerCase();
      if (gPrefix) {
        gPrefix = false;
        clearTimeout(gTimer);
        if (key === 'd') navigate('/');
        else if (key === 'p') navigate('/records');
        else if (key === 't' && isAdmin) navigate('/team');
        return;
      }

      if (key === 'g') {
        gPrefix = true;
        gTimer = setTimeout(() => {
          gPrefix = false;
        }, 900);
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        navigate('/records/new');
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(gTimer);
    };
  }, [navigate, isAdmin]);

  const handleLogout = async () => {
    await logout();
    showToast('Signed out');
    navigate('/login');
  };

  const workspaceLinks = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/records', label: 'Campaigns', icon: FolderKanban, end: true },
    { to: '/board', label: 'Board', icon: Kanban, end: true },
    { to: '/records?view=calendar', label: 'Calendar', icon: Calendar, end: false, isCalendar: true },
    { to: '/my-work', label: 'My Work', icon: CheckSquare, end: true },
    { to: '/activity', label: 'Activity', icon: Activity, end: true },
    { to: '/archive', label: 'Archive', icon: Archive, end: true },
    { to: '/reports', label: 'Reports', icon: BarChart3, end: true },
  ];

  const orgLinks = [
    ...(isAdmin ? [{ to: '/team', label: 'Team', icon: Users, end: true }] : []),
    {
      to: '/notifications',
      label: 'Notifications',
      icon: Bell,
      end: true,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    { to: '/settings', label: 'Settings', icon: Settings, end: true },
  ];

  const isNavItemActive = (item, routerIsActive) => {
    if (item.isCalendar) {
      return location.pathname === '/records' && location.search.includes('view=calendar');
    }
    if (item.to === '/records') {
      return (
        (location.pathname === '/records' && !location.search.includes('view=calendar')) ||
        location.pathname.startsWith('/records/')
      );
    }
    return routerIsActive;
  };

  const renderSidebarContent = (isMobile = false) => {
    const isRail = !isMobile && collapsed;

    const renderGroup = (title, links) => (
      <div className="space-y-1">
        {!isRail && (
          <p
            className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-widest"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            {title}
          </p>
        )}
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={isRail ? item.label : undefined}
              aria-label={item.label}
              className={`sidebar-nav-item group relative flex min-h-[42px] items-center gap-3 rounded-full px-3.5 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] ${
                isRail ? 'justify-center px-2' : ''
              }`}
              style={({ isActive }) => {
                const active = isNavItemActive(item, isActive);
                return {
                  background: active ? 'var(--sidebar-active-bg)' : 'transparent',
                  color: active ? 'var(--sidebar-active-text)' : 'var(--sidebar-text)',
                  fontWeight: 600,
                  boxShadow: active
                    ? '0 6px 16px -6px rgba(0, 0, 0, 0.2), inset 3px 0 0 var(--sidebar-active-accent)'
                    : undefined,
                };
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isRail && <span className="flex-1 truncate">{item.label}</span>}
              {!isRail && item.badge && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                  style={{
                    backgroundColor: 'var(--sidebar-badge-bg)',
                    color: 'var(--sidebar-badge-text)',
                  }}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
              {isRail && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-full z-40 ml-3 hidden whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-bold shadow-card group-hover:block"
                  style={{
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text-strong)',
                    borderColor: 'var(--border)',
                  }}
                >
                  {item.label}
                </span>
              )}
            </NavLink>
          );
        })}
      </div>
    );

    return (
      <div className="relative flex h-full flex-col overflow-hidden">
        {/* Subtle top dot pattern highlight */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 w-full opacity-20"
        >
          <defs>
            <pattern id="sidebar-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#sidebar-dots)" />
        </svg>

        <div className="sidebar-scroll relative z-10 flex-1 overflow-y-auto p-3">
          <div className="space-y-3">
            <div className={`flex items-center px-1.5 pt-1 ${isRail ? 'flex-col gap-2 justify-center' : 'justify-between'}`}>
              <Wordmark variant="sidebar" compact={isRail} />
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
                title={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
                className="sidebar-nav-item hidden min-h-[34px] min-w-[34px] items-center justify-center rounded-full md:inline-flex"
                style={{ color: 'var(--sidebar-text)' }}
              >
                {isRail ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </div>

            <nav aria-label="Primary sidebar navigation" className="space-y-3">
              {renderGroup('WORKSPACE', workspaceLinks)}
              {renderGroup('ORGANISATION', orgLinks)}
            </nav>
          </div>
        </div>

        <div className="relative z-10 shrink-0 border-t p-3" style={{ borderColor: 'var(--sidebar-border)' }}>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title={isRail ? 'Keyboard shortcuts (?)' : undefined}
            className={`sidebar-nav-item flex min-h-[38px] w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
              isRail ? 'justify-center px-2' : ''
            }`}
            style={{ color: 'var(--sidebar-text)' }}
          >
            <Keyboard className="h-4 w-4 shrink-0" />
            {!isRail && <span>Keyboard shortcuts (?)</span>}
          </button>
        </div>
      </div>
    );
  };

  const bottomNavClass =
    'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors';

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:px-4 focus:py-2 focus:text-sm focus:font-bold"
        style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
      >
        Skip to content
      </a>

      {/* Fixed/Sticky Top Header */}
      <header
        className="z-30 shrink-0 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Logo + Workspace Switcher */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <NavLink to="/" className="shrink-0 focus:outline-none">
              <Wordmark />
            </NavLink>

            {tenant && (
              <div className="relative" ref={wsRef}>
                <button
                  type="button"
                  onClick={() => setWorkspaceMenuOpen((p) => !p)}
                  aria-expanded={workspaceMenuOpen}
                  aria-label="Workspace switcher"
                  className="inline-flex min-h-[40px] max-w-[190px] items-center gap-2 rounded-full border px-3 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[var(--surface-2)] sm:max-w-[260px]"
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-strong)',
                  }}
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--brand)' }} />
                  <span className="truncate">{tenant.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                </button>

                {workspaceMenuOpen && (
                  <div
                    className="absolute left-0 mt-2 w-72 rounded-2xl border p-4 shadow-card"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand)' }}
                      >
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                          {tenant.name}
                        </p>
                        <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
                          Slug: {tenant.slug}
                        </p>
                        <span
                          className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {user?.roleLabel || 'Member'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                      <NavLink
                        to="/settings"
                        className="flex-1 rounded-full border px-3 py-1.5 text-center text-xs font-bold hover:bg-[var(--surface-2)]"
                        style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        Settings
                      </NavLink>
                      {isAdmin && (
                        <NavLink
                          to="/team"
                          className="flex-1 rounded-full border px-3 py-1.5 text-center text-xs font-bold hover:bg-[var(--surface-2)]"
                          style={{ borderColor: 'var(--border)', color: 'var(--brand)' }}
                        >
                          Team
                        </NavLink>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Center: Large Rounded Global Search with Inner Depth */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open global search"
            className="hidden h-11 flex-1 max-w-md items-center justify-between gap-2 rounded-full border px-4 text-sm transition-all hover:border-[var(--border-strong)] lg:flex"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border-luxury)',
              color: 'var(--muted)',
              boxShadow: 'var(--shadow-inset-search)',
            }}
          >
            <span className="inline-flex items-center gap-2.5 truncate">
              <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--brand)' }} />
              <span>Search campaigns, deliverables, or jump...</span>
            </span>
            <kbd
              className="rounded-full border px-2 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              Ctrl+K
            </kbd>
          </button>

          {/* Right: Live Status, Mobile Search, Notifications, Theme, Profile, CTA */}
          <div className="flex shrink-0 items-center gap-2">
            <span
              className="hidden items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold sm:inline-flex"
              style={{
                backgroundColor: connected ? 'var(--success-soft)' : 'var(--surface-2)',
                borderColor: 'var(--border-luxury)',
                color: connected ? 'var(--success)' : 'var(--muted)',
              }}
              title={connected ? 'Socket.IO real-time sync active' : 'Reconnecting'}
            >
              <span
                className={`h-2 w-2 rounded-full ${connected ? 'animate-pulse' : ''}`}
                style={{
                  backgroundColor: connected ? 'var(--success)' : 'var(--muted)',
                  boxShadow: connected ? '0 0 0 3px var(--success-soft)' : undefined,
                }}
              />
              {connected ? 'Live' : 'Sync'}
            </span>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search"
              className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)] lg:hidden"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <Search className="h-4 w-4" style={{ color: 'var(--brand)' }} />
            </button>

            <NotificationBell />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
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

            {/* Profile Dropdown */}
            <div className="relative" ref={profRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((p) => !p)}
                aria-label="Profile menu"
                aria-expanded={profileMenuOpen}
                className="flex min-h-[44px] items-center gap-2 rounded-full border py-1 pl-1.5 pr-2.5 transition-colors hover:bg-[var(--surface-2)]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <Avatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
                <span
                  title={user?.name}
                  className="hidden max-w-[160px] truncate text-xs font-bold xl:inline"
                >
                  {user?.name}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" style={{ color: 'var(--muted)' }} />
              </button>

              {profileMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl border p-2 shadow-card"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <div className="border-b px-3 py-2" style={{ borderColor: 'var(--border)' }}>
                    <p className="truncate text-xs font-bold" style={{ color: 'var(--text-strong)' }}>
                      {user?.name}
                    </p>
                    <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                      {user?.email}
                    </p>
                  </div>
                  <NavLink
                    to="/settings"
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-2)]"
                  >
                    <Settings className="h-4 w-4" />
                    Settings & Theme
                  </NavLink>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShortcutsOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--surface-2)]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Keyboard Shortcuts
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold hover:bg-[var(--danger-soft)]"
                    style={{ color: 'var(--danger)' }}
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>

            {location.pathname !== '/records/new' && (
              <NavLink
                to="/records/new"
                className="btn-micro cta-glow hidden min-h-[44px] items-center gap-1.5 rounded-full px-5 py-2 text-sm font-bold sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                New Campaign
              </NavLink>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop & Tablet Fixed Left Sidebar with Internal Scroll */}
        <aside
          className={`hidden h-full shrink-0 overflow-hidden border-r transition-all duration-200 md:flex md:flex-col ${
            collapsed ? 'w-[76px]' : 'w-[248px]'
          }`}
          style={{
            background: 'var(--sidebar-bg)',
            borderColor: 'var(--sidebar-border)',
            color: 'var(--sidebar-text)',
          }}
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Scrollable Main Content + Fixed Bottom Live Bar */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 overflow-y-auto px-4 py-6 pb-24 focus:outline-none sm:px-6 md:pb-8 lg:px-8"
          >
            <div className="mx-auto w-full max-w-7xl">
              {location.pathname !== '/' && location.pathname.startsWith('/records/') && (
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="mb-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors hover:bg-[var(--surface-2)]"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}

              <motion.div
                key={location.pathname + location.search}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <Suspense
                  fallback={
                    <div className="space-y-4">
                      <div
                        className="h-24 animate-pulse rounded-2xl border"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      />
                      <div
                        className="h-64 animate-pulse rounded-2xl border"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      />
                    </div>
                  }
                >
                  <Outlet />
                </Suspense>
              </motion.div>
            </div>
          </main>

          {/* Slim Live Activity Bar (Desktop, non-overlapping) */}
          <footer
            aria-label="Live workspace activity bar"
            className="z-20 hidden shrink-0 items-center justify-between gap-4 border-t px-6 py-2.5 backdrop-blur-md md:flex"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand)' }}
              >
                <Radio className="h-3.5 w-3.5" />
              </span>
              <p className="truncate text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {latestActivity ? (
                  <>
                    <span className="font-bold">{latestActivity.message}</span>
                    <span className="ml-2 font-normal" style={{ color: 'var(--muted)' }}>
                      {formatRelativeTime(latestActivity.timestamp)}
                    </span>
                  </>
                ) : (
                  <span style={{ color: 'var(--muted)' }}>
                    {connected
                      ? `Connected to ${tenant?.name || 'workspace'} live stream — updates appear here instantly`
                      : 'Connecting to live campaign stream...'}
                  </span>
                )}
              </p>
            </div>
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              {connected ? 'Socket.IO Live' : 'Offline'}
            </span>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Sheet "More" Menu */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end md:hidden"
          style={{ backgroundColor: 'var(--overlay)' }}
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-card"
            style={{
              background: 'var(--sidebar-bg)',
              borderColor: 'var(--sidebar-border)',
              color: 'var(--sidebar-text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold" style={{ color: 'var(--sidebar-text)' }}>
                More Workspace Tools
              </h2>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="sidebar-nav-item flex h-10 w-10 items-center justify-center rounded-full"
                style={{ color: 'var(--sidebar-text)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { to: '/records?view=calendar', label: 'Calendar', icon: Calendar },
                { to: '/my-work', label: 'My Work', icon: CheckSquare },
                { to: '/archive', label: 'Archive', icon: Archive },
                { to: '/reports', label: 'Reports', icon: BarChart3 },
                ...(isAdmin ? [{ to: '/team', label: 'Team', icon: Users }] : []),
                { to: '/notifications', label: 'Notifications', icon: Bell },
                { to: '/settings', label: 'Settings', icon: Settings },
                { to: '/records/new', label: 'New Campaign', icon: Plus },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="sidebar-nav-item flex min-h-[44px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold"
                    style={{
                      backgroundColor: 'var(--sidebar-surface)',
                      borderColor: 'var(--sidebar-border)',
                      color: 'var(--sidebar-text)',
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--sidebar-text)' }} />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Nav (Home, Campaigns, Board, Activity, More) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <NavLink
          to="/"
          end
          className={bottomNavClass}
          style={({ isActive }) => ({
            color: isActive ? 'var(--brand)' : 'var(--muted)',
          })}
        >
          <Home className="h-5 w-5" />
          Home
        </NavLink>
        <NavLink
          to="/records"
          className={bottomNavClass}
          style={({ isActive }) => ({
            color: isActive ? 'var(--brand)' : 'var(--muted)',
          })}
        >
          <FolderKanban className="h-5 w-5" />
          Campaigns
        </NavLink>
        <NavLink
          to="/board"
          end
          className={bottomNavClass}
          style={({ isActive }) => ({
            color: isActive ? 'var(--brand)' : 'var(--muted)',
          })}
        >
          <Kanban className="h-5 w-5" />
          Board
        </NavLink>
        <NavLink
          to="/activity"
          end
          className={bottomNavClass}
          style={({ isActive }) => ({
            color: isActive ? 'var(--brand)' : 'var(--muted)',
          })}
        >
          <Activity className="h-5 w-5" />
          Activity
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={bottomNavClass}
          style={{ color: mobileMoreOpen ? 'var(--brand)' : 'var(--muted)' }}
        >
          <MoreHorizontal className="h-5 w-5" />
          More
        </button>
      </nav>

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
