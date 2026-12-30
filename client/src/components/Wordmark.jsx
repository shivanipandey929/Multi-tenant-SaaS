import { motion, useReducedMotion } from 'framer-motion';

export function Wordmark({ light = false, variant = 'default', compact = false }) {
  const reduced = useReducedMotion();
  const isSidebar = variant === 'sidebar';

  const tileFill = isSidebar
    ? 'var(--sidebar-logo-bg)'
    : light
    ? 'rgba(255,255,255,0.22)'
    : 'url(#tenantosLogoGrad)';
  const sqFill = isSidebar ? 'var(--sidebar-logo-fg)' : '#FFFFFF';
  const dotFill = isSidebar
    ? 'var(--sidebar-logo-fg)'
    : light
    ? '#FFD166'
    : '#FFE8D6';

  return (
    <motion.div
      className="group flex select-none items-center gap-2.5"
      whileHover={reduced ? undefined : { y: -1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm transition-transform duration-200 group-hover:scale-105"
      >
        <defs>
          <linearGradient id="tenantosLogoGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FC8019" />
            <stop offset="100%" stopColor="#FF5200" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill={tileFill} />
        <motion.rect
          x="8"
          y="9"
          width="13"
          height="10"
          rx="3"
          fill={sqFill}
          initial={reduced ? false : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        />
        <motion.rect
          x="15"
          y="17"
          width="13"
          height="10"
          rx="3"
          fill={sqFill}
          fillOpacity="0.7"
          initial={reduced ? false : { opacity: 0, x: 4, y: 4 }}
          animate={{ opacity: 0.7, x: 0, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1, ease: 'easeOut' }}
        />
        <motion.circle
          cx="25.5"
          cy="11.5"
          r="3"
          fill={dotFill}
          initial={reduced ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.3, delay: 0.18, type: 'spring' }}
        />
      </motion.svg>
      {!compact && (
        <span
          className="font-display text-lg font-extrabold tracking-tight"
          style={{ color: isSidebar || light ? 'var(--sidebar-text)' : 'var(--text-strong)' }}
        >
          Tenant
          <span
            style={{
              color: isSidebar
                ? 'var(--sidebar-text)'
                : light
                ? '#FFE8D6'
                : 'var(--brand-text)',
            }}
          >
            OS
          </span>
        </span>
      )}
    </motion.div>
  );
}
