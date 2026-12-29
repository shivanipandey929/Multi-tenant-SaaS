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
          fill={light ? 'rgba(255,255,255,0.2)' : 'var(--brand)'}
        />
        <rect x="8" y="9" width="13" height="10" rx="3" fill="#FFFFFF" />
        <rect
          x="15"
          y="17"
          width="13"
          height="10"
          rx="3"
          fill="#FFFFFF"
          fillOpacity="0.68"
        />
        <circle cx="25.5" cy="11.5" r="3.5" fill={light ? '#FFD166' : '#FFFFFF'} />
      </svg>
      {!compact && (
        <span
          className="font-display text-lg font-extrabold tracking-tight"
          style={{ color: light ? '#FFFFFF' : 'var(--text-strong)' }}
        >
          Tenant<span style={{ color: light ? '#FFE8D6' : 'var(--brand-text)' }}>OS</span>
        </span>
      )}
    </div>
  );
}
