export function EmptyProjectsIllustration({ className = 'h-24 w-24' }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="var(--primary-soft)" />
      <rect
        x="28"
        y="34"
        width="64"
        height="52"
        rx="12"
        fill="var(--surface)"
        stroke="var(--primary)"
        strokeWidth="2.5"
      />
      <rect x="38" y="47" width="28" height="6" rx="3" fill="var(--text-strong)" />
      <rect x="38" y="59" width="44" height="5" rx="2.5" fill="var(--border-strong)" />
      <rect x="38" y="69" width="34" height="5" rx="2.5" fill="var(--border-strong)" />
      <circle cx="86" cy="36" r="12" fill="var(--accent)" />
      <path d="M86 31V41M81 36H91" stroke="var(--primary-contrast)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyChartIllustration({ className = 'h-20 w-20' }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="var(--surface-2)" stroke="var(--border-strong)" strokeWidth="2" />
      <rect x="26" y="54" width="10" height="22" rx="4" fill="var(--border-strong)" />
      <rect x="44" y="40" width="10" height="36" rx="4" fill="var(--primary)" />
      <rect x="62" y="28" width="10" height="48" rx="4" fill="var(--accent)" />
    </svg>
  );
}

export function EmptyTasksIllustration({ className = 'h-20 w-20' }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="var(--primary-soft)" />
      <rect
        x="26"
        y="26"
        width="48"
        height="48"
        rx="12"
        fill="var(--surface)"
        stroke="var(--primary)"
        strokeWidth="2.5"
      />
      <path
        d="M36 44L41 49L50 39"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="55" y="42" width="12" height="4" rx="2" fill="var(--text-strong)" />
      <circle cx="41" cy="60" r="4" stroke="var(--border-strong)" strokeWidth="2.5" />
      <rect x="51" y="58" width="16" height="4" rx="2" fill="var(--border-strong)" />
    </svg>
  );
}

export function EmptyCommentsIllustration({ className = 'h-20 w-20' }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="var(--accent-soft)" />
      <path
        d="M26 36C26 30.4772 30.4772 26 36 26H64C69.5228 26 74 30.4772 74 36V56C74 61.5228 69.5228 66 64 66H44L32 76V66H36C30.4772 66 26 61.5228 26 56V36Z"
        fill="var(--surface)"
        stroke="var(--primary)"
        strokeWidth="2.5"
      />
      <circle cx="42" cy="46" r="3" fill="var(--accent)" />
      <circle cx="50" cy="46" r="3" fill="var(--primary)" />
      <circle cx="58" cy="46" r="3" fill="var(--border-strong)" />
    </svg>
  );
}

export function NotFoundIllustration({ className = 'h-32 w-32' }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <circle cx="70" cy="70" r="60" fill="var(--primary-soft)" />
      <rect
        x="34"
        y="42"
        width="72"
        height="56"
        rx="14"
        fill="var(--surface)"
        stroke="var(--primary)"
        strokeWidth="3"
      />
      <circle cx="58" cy="66" r="6" fill="var(--primary)" />
      <circle cx="82" cy="66" r="6" fill="var(--accent)" />
      <path d="M56 83C61 78 79 78 84 83" stroke="var(--text-strong)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
