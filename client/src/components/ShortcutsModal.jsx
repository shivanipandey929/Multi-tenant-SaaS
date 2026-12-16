import { Keyboard, X } from 'lucide-react';

const SHORTCUT_ITEMS = [
  { keys: ['Ctrl', 'K'], label: 'Open global search & command palette' },
  { keys: ['N'], label: 'Create a new project' },
  { keys: ['G', 'D'], label: 'Go to Dashboard' },
  { keys: ['G', 'P'], label: 'Go to Projects' },
  { keys: ['G', 'T'], label: 'Go to Team (Admins)' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
];

export function ShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 backdrop-blur-md sm:items-center sm:p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-panel w-full max-w-md rounded-t-2xl border p-5 sm:rounded-2xl sm:p-6"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <Keyboard className="h-4 w-4" />
            </div>
            <h2 id="shortcuts-modal-title" className="font-display text-base font-bold">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl p-2 hover:bg-[var(--surface-2)]"
            style={{ color: 'var(--muted)' }}
          >
            <X className="mx-auto h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 pb-[env(safe-area-inset-bottom)] sm:pb-0">
          {SHORTCUT_ITEMS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-xl px-3 py-2"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              <span className="text-sm font-medium">{item.label}</span>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k, idx) => (
                  <span key={`${k}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 && (
                      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        then
                      </span>
                    )}
                    <kbd
                      className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-strong)',
                      }}
                    >
                      {k}
                    </kbd>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
