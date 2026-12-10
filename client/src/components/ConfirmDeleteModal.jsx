import { AlertTriangle, X } from 'lucide-react';

export function ConfirmDeleteModal({
  isOpen,
  title = 'Confirm action',
  description = 'Are you sure you want to continue? This action cannot be undone.',
  confirmLabel = 'Delete Project',
  heading = 'Delete Project',
  isDeleting = false,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{ backgroundColor: 'var(--overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => !isDeleting && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border p-6 shadow-cardHover sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-modal-title" className="font-display text-base font-bold">
                {heading}
              </h3>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="min-h-[44px] min-w-[44px] rounded-xl p-2 transition-colors hover:bg-[var(--surface-2)]"
            style={{ color: 'var(--muted)' }}
            aria-label="Close modal"
          >
            <X className="mx-auto h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {description}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2 pb-[env(safe-area-inset-bottom)] sm:flex-row sm:justify-end sm:pb-0">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all hover:bg-[var(--surface-2)] active:scale-[0.98] disabled:opacity-50"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isDeleting ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
