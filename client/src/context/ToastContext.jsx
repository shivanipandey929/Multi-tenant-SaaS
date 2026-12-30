import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const isAuthPage =
    typeof window !== 'undefined' &&
    ['/login', '/register', '/forgot-password', '/reset-password'].some((p) =>
      window.location.pathname.startsWith(p)
    );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 ${
          isAuthPage ? 'top-4 sm:right-20 sm:top-5' : 'bottom-20 sm:bottom-14 sm:right-5'
        }`}
      >
        {toasts.map((toast) => {
          const isError = toast.type === 'error';
          return (
            <div
              key={toast.id}
              className="toast-card pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-card backdrop-blur-md transition-all"
              style={{
                backgroundColor: isError ? 'var(--danger-soft)' : 'var(--surface)',
                borderColor: isError ? 'var(--danger)' : 'var(--border-strong)',
                borderLeftWidth: '4px',
                borderLeftColor: isError ? 'var(--danger)' : 'var(--success)',
                color: isError ? 'var(--danger)' : 'var(--text-strong)',
              }}
            >
              {isError ? (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--danger)' }} />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--success)' }} />
              )}
              <p className="flex-1 text-sm font-semibold leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="btn-micro min-h-[32px] min-w-[32px] rounded-lg p-1 opacity-80 hover:bg-white/10 hover:opacity-100"
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
