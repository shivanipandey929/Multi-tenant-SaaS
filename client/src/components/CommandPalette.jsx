import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  CheckSquare,
  FolderKanban,
  Kanban,
  Keyboard,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { fetchRecords } from '../api/workspaceApi';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Badge';

export function CommandPalette({ isOpen, onClose, onOpenShortcuts }) {
  const navigate = useNavigate();
  const { tenant, isAdmin, theme, toggleTheme } = useAuth();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setDebounced('');
    }
  }, [isOpen]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 180);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const recordsQuery = useQuery({
    queryKey: ['command-palette-records', tenant?._id, debounced],
    queryFn: () => fetchRecords({ search: debounced, limit: 6 }),
    enabled: Boolean(isOpen && tenant?._id),
  });

  if (!isOpen) return null;

  const commands = [
    { id: 'new-project', label: 'Create New Campaign', icon: Plus, action: () => navigate('/records/new') },
    { id: 'dashboard', label: 'Go to Dashboard', icon: LayoutDashboard, action: () => navigate('/') },
    { id: 'projects', label: 'Go to Campaigns List', icon: FolderKanban, action: () => navigate('/records') },
    { id: 'kanban', label: 'Open Kanban Board', icon: Kanban, action: () => navigate('/board') },
    { id: 'my-work', label: 'Go to My Work', icon: CheckSquare, action: () => navigate('/my-work') },
    { id: 'activity', label: 'Go to Activity Timeline', icon: Activity, action: () => navigate('/activity') },
    { id: 'archive', label: 'Go to Archive', icon: Archive, action: () => navigate('/archive') },
    { id: 'reports', label: 'Go to Reports', icon: BarChart3, action: () => navigate('/reports') },
    ...(isAdmin ? [{ id: 'team', label: 'Go to Team Directory', icon: Users, action: () => navigate('/team') }] : []),
    { id: 'notifications', label: 'View Notifications', icon: Bell, action: () => navigate('/notifications') },
    { id: 'settings', label: 'Go to Settings', icon: Settings, action: () => navigate('/settings') },
    {
      id: 'theme',
      label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
      icon: theme === 'dark' ? Sun : Moon,
      action: () => toggleTheme(),
    },
    { id: 'shortcuts', label: 'Keyboard Shortcuts Help', icon: Keyboard, action: () => onOpenShortcuts?.() },
  ].filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  const projects = recordsQuery.data?.data || [];

  const runAndClose = (fn) => {
    fn();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 backdrop-blur-md sm:items-start sm:p-4 sm:pt-20"
      style={{ backgroundColor: 'var(--overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Global search and command palette"
      onClick={onClose}
    >
      <div
        className="modal-panel w-full max-w-xl overflow-hidden rounded-t-2xl border sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="h-5 w-5 shrink-0" style={{ color: 'var(--primary)' }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects or jump to a page..."
            aria-label="Search projects or commands"
            className="w-full bg-transparent text-base focus:outline-none sm:text-sm"
            style={{ color: 'var(--text)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-lg p-1.5 hover:bg-[var(--surface-2)]"
            style={{ color: 'var(--muted)' }}
            aria-label="Close search"
          >
            <X className="mx-auto h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {projects.length > 0 && (
            <div className="mb-2">
              <p
                className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                Projects
              </p>
              {projects.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => runAndClose(() => navigate(`/records/${p._id}`))}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--surface-2)]"
                >
                  <span className="truncate text-sm font-semibold">{p.title}</span>
                  <StatusBadge status={p.status} />
                </button>
              ))}
            </div>
          )}

          {commands.length > 0 && (
            <div>
              <p
                className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                Quick Actions
              </p>
              {commands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => runAndClose(cmd.action)}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-[var(--surface-2)]"
                  >
                    <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{cmd.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {projects.length === 0 && commands.length === 0 && (
            <p className="px-4 py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
              No matching projects or commands found.
            </p>
          )}
        </div>

        <div
          className="flex items-center justify-between border-t px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-[11px] sm:pb-2"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          <span>Press Ctrl+K to search · ? for shortcuts</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
