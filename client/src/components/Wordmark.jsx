export function Wordmark({ light = false, compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="11"
          fill={light ? 'var(--sidebar-surface)' : 'var(--primary-deep)'}
        />
        <rect x="8" y="9" width="13" height="10" rx="3" fill="var(--primary-contrast)" />
        <rect
          x="15"
          y="17"
          width="13"
          height="10"
          rx="3"
          fill="var(--primary-soft)"
          fillOpacity="0.88"
        />
        <circle cx="25.5" cy="11.5" r="3.5" fill="var(--accent)" />
      </svg>
      {!compact && (
        <span
          className="font-display text-lg font-extrabold tracking-tight"
          style={{ color: light ? 'var(--sidebar-text)' : 'var(--text-strong)' }}
        >
          Tenant<span style={{ color: 'var(--accent)' }}>OS</span>
        </span>
      )}
    </div>
  );
}
