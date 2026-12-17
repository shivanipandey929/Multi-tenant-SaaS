import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Archive,
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  FolderKanban,
  Kanban,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { fetchNotifications } from '../api/workspaceApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from './Avatar';
import { Wordmark } from './Wordmark';
import { NotificationBell } from './NotificationBell';
import { CommandPalette } from './CommandPalette';
import { ShortcutsModal } from './ShortcutsModal';

function resolveRouteHeader(pathname) {
  if (pathname === '/') return { title: 'Dashboard', section: 'Workspace' };
  if (pathname === '/records/new') return { title: 'New Project', section: 'Projects' };
  if (pathname.endsWith('/edit')) return { title: 'Edit Project', section: 'Projects' };
  if (pathname.startsWith('/records/')) return { title: 'Project Details', section: 'Projects' };
  if (pathname.startsWith('/records')) return { title: 'Projects', section: 'Workspace' };
  if (pathname.startsWith('/board')) return { title: 'Board', section: 'Workspace' };
  if (pathname.startsWith('/my-work')) return { title: 'My Work', section: 'Workspace' };
  if (pathname.startsWith('/activity')) return { title: 'Activity', section: 'Workspace' };
  if (pathname.startsWith('/archive')) return { title: 'Archive', section: 'Workspace' };
  if (pathname.startsWith('/reports')) return { title: 'Reports', section: 'Workspace' };
  if (pathname.startsWith('/team')) return { title: 'Team', section: 'Organisation' };
  if (pathname.startsWith('/notifications')) return { title: 'Notifications', section: 'Organisation' };
  if (pathname.startsWith('/settings')) return { title: 'Settings', section: 'Organisation' };
  return { title: 'TenantOS', section: 'Workspace' };
}

export function Layout() {
  const { user, tenant, isAdmin, theme, toggleTheme, logout } = useAuth();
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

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
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let gPrefix = false;
    let gTimer = null;

    function isEditableTarget(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    }

    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        setShortcutsOpen(false);
        setCommandOpen(false);
        return;
      }

      if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const key = e.key.toLowerCase();

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (gPrefix) {
        gPrefix = false;
        clearTimeout(gTimer);
        if (key === 'd') {
          e.preventDefault();
          navigate('/');
        } else if (key === 'p') {
          e.preventDefault();
          navigate('/records');
        } else if (key === 't' && isAdmin) {
          e.preventDefault();
          navigate('/team');
        }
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
    { to: '/records', label: 'Projects', icon: FolderKanban, end: false },
    { to: '/board', label: 'Board', icon: Kanban, end: true },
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

  const routeInfo = resolveRouteHeader(location.pathname);

  const renderSidebarContent = (isMobileDrawer = false) => {
    const isRail = !isMobileDrawer && collapsed;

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
              className={`group relative flex min-h-[40px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150 hover:bg-white/[0.08] hover:text-white focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] ${
                isRail ? 'justify-center px-2' : ''
              }`}
              style={({ isActive }) => ({
                backgroundColor: isActive ? 'var(--sidebar-pill-bg)' : 'transparent',
                color: isActive ? 'var(--sidebar-text)' : 'var(--sidebar-muted)',
                boxShadow: isActive && !isRail ? 'inset 3px 0 0 var(--highlight)' : undefined,
              })}
            >
              <Icon className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
              {!isRail && <span className="flex-1 truncate">{item.label}</span>}
              {!isRail && item.badge && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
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
      <div className="flex h-full flex-col justify-between overflow-y-auto p-3">
        <div className="space-y-3">
          <div
            className={`flex items-center px-1 pt-1 ${
              isRail ? 'flex-col gap-2 justify-center' : 'justify-between'
            }`}
          >
            <NavLink to="/" className="focus:outline-none">
              <Wordmark light compact={isRail} />
            </NavLink>
            {!isMobileDrawer ? (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
                title={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white md:inline-flex"
              >
                {isRail ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] rounded-xl p-2 text-white hover:bg-white/10"
              >
                <X className="mx-auto h-5 w-5" />
              </button>
            )}
          </div>

          {tenant && (
            <div
              className={`flex items-center gap-2.5 rounded-2xl border p-2.5 ${
                isRail ? 'justify-center' : ''
              }`}
              style={{
                backgroundColor: 'var(--sidebar-surface)',
                borderColor: 'var(--sidebar-border)',
              }}
              title={isRail ? tenant.name : undefined}
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Building2 className="h-4 w-4" />
              </div>
              {!isRail && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{tenant.name}</p>
                  <p className="text-[11px]" style={{ color: 'var(--sidebar-muted)' }}>
                    Active Workspace
                  </p>
                </div>
              )}
            </div>
          )}

          <nav aria-label="Primary sidebar navigation" className="space-y-3">
            {renderGroup('WORKSPACE', workspaceLinks)}
            {renderGroup('ORGANISATION', orgLinks)}
          </nav>
        </div>

        <div className="mt-4 space-y-2 border-t pt-3" style={{ borderColor: 'var(--sidebar-border)' }}>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title={isRail ? 'Keyboard shortcuts (?)' : undefined}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-white/10 ${
              isRail ? 'justify-center px-2' : ''
            }`}
            style={{ color: 'var(--sidebar-muted)' }}
          >
            <Keyboard className="h-4 w-4 shrink-0" />
            {!isRail && <span>Keyboard shortcuts (?)</span>}
          </button>

          <div
            className={`flex items-center gap-2.5 rounded-2xl border p-2 ${
              isRail ? 'flex-col justify-center' : 'justify-between'
            }`}
            style={{
              backgroundColor: 'var(--sidebar-surface)',
              borderColor: 'var(--sidebar-border)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
              {!isRail && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{user?.name}</p>
                  <p className="truncate text-[11px]" style={{ color: 'var(--sidebar-muted)' }}>
                    {user?.roleLabel}
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const bottomNavClass =
    'flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors';

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        Skip to content
      </a>

      <aside
        className={`sticky top-0 hidden h-screen shrink-0 transition-all duration-200 md:block ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
        style={{
          backgroundColor: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
        }}
      >
        {renderSidebarContent(false)}
      </aside>

      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 backdrop-blur-sm"
            style={{ backgroundColor: 'var(--overlay)' }}
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            className="relative z-10 h-full w-72 max-w-[85vw] shadow-cardHover"
            style={{ backgroundColor: 'var(--sidebar-bg)' }}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 border-b backdrop-blur"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border md:hidden"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <Menu className="h-5 w-5" />
              </button>

              {location.pathname !== '/' && (
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  aria-label="Go back"
                  title="Go back"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Back</span>
                </button>
              )}

              <div className="min-w-0">
                <p
                  className="hidden text-[11px] font-bold uppercase tracking-wider sm:block"
                  style={{ color: 'var(--muted)' }}
                >
                  {routeInfo.section}
                </p>
                <p
                  className="truncate font-display text-base font-extrabold sm:text-lg"
                  style={{ color: 'var(--text-strong)' }}
                >
                  {routeInfo.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Open global search"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                <Search className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                <span className="hidden sm:inline">Search</span>
                <kbd
                  className="hidden rounded-full border px-2 py-0.5 text-[10px] font-bold lg:inline"
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  Ctrl+K
                </kbd>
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
                  <Moon className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                )}
              </button>

              <span
                className="hidden h-6 w-px sm:inline-block"
                style={{ backgroundColor: 'var(--border)' }}
                aria-hidden="true"
              />

              <NavLink
                to="/records/new"
                className="hidden min-h-[44px] items-center gap-1.5 rounded-full px-5 py-2 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] sm:inline-flex"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="h-4 w-4" />
                New Project
              </NavLink>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 pb-24 focus:outline-none sm:px-6 md:pb-10 lg:px-8"
        >
          <div className="animate-page-enter">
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
          </div>
        </main>
      </div>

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
            color: isActive ? 'var(--accent)' : 'var(--muted)',
            boxShadow: isActive ? 'inset 0 2px 0 var(--accent)' : undefined,
          })}
        >
          <LayoutDashboard className="h-5 w-5" />
          Dashboard
        </NavLink>
        <NavLink
          to="/records"
          className={bottomNavClass}
          style={({ isActive }) => ({
            color: isActive ? 'var(--accent)' : 'var(--muted)',
            boxShadow: isActive ? 'inset 0 2px 0 var(--accent)' : undefined,
          })}
        >
          <FolderKanban className="h-5 w-5" />
          Projects
        </NavLink>
        <NavLink to="/records/new" className={bottomNavClass} aria-label="New Project">
          <span
            className="btn-micro flex h-9 w-9 items-center justify-center rounded-full text-white shadow"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-5 w-5" />
          </span>
        </NavLink>
        {isAdmin ? (
          <NavLink
            to="/team"
            end
            className={bottomNavClass}
            style={({ isActive }) => ({
              color: isActive ? 'var(--accent)' : 'var(--muted)',
              boxShadow: isActive ? 'inset 0 2px 0 var(--accent)' : undefined,
            })}
          >
            <Users className="h-5 w-5" />
            Team
          </NavLink>
        ) : (
          <NavLink
            to="/my-work"
            end
            className={bottomNavClass}
            style={({ isActive }) => ({
              color: isActive ? 'var(--accent)' : 'var(--muted)',
              boxShadow: isActive ? 'inset 0 2px 0 var(--accent)' : undefined,
            })}
          >
            <CheckSquare className="h-5 w-5" />
            My Work
          </NavLink>
        )}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className={bottomNavClass}
          style={{ color: 'var(--muted)' }}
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
