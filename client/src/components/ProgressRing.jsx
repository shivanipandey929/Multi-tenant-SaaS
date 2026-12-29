import { motion, useReducedMotion } from 'framer-motion';

export function ProgressRing({ value = 0, size = 44, strokeWidth = 4, color = 'var(--accent)' }) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="var(--surface-2)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={reduced ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduced ? 0 : 0.65, ease: 'easeOut' }}
        />
      </svg>
      <span
        className="absolute text-[10px] font-extrabold tabular-nums"
        style={{ color: 'var(--text-strong)' }}
      >
        {clamped}%
      </span>
    </div>
  );
}
