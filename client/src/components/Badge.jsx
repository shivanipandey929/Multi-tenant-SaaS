import { getDueStatus } from '../utils/format';

const STATUS_TOKEN_MAP = {
  Planned: { bg: 'var(--primary-soft)', color: 'var(--primary)', border: 'var(--border-strong)' },
  'In Progress': { bg: 'var(--info-soft)', color: 'var(--info)', border: 'var(--info)' },
  Completed: { bg: 'var(--success-soft)', color: 'var(--success)', border: 'var(--success)' },
  'On Hold': { bg: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--warning)' },
};

const PRIORITY_TOKEN_MAP = {
  Low: { bg: 'var(--surface-2)', color: 'var(--muted)', border: 'var(--border)' },
  Medium: { bg: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--warning)' },
  High: { bg: 'var(--danger-soft)', color: 'var(--danger)', border: 'var(--danger)' },
};

export function StatusBadge({ status }) {
  const t = STATUS_TOKEN_MAP[status] || STATUS_TOKEN_MAP.Planned;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight transition-colors"
      style={{
        backgroundColor: t.bg,
        color: t.color,
        borderColor: t.border,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const t = PRIORITY_TOKEN_MAP[priority] || PRIORITY_TOKEN_MAP.Medium;
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight transition-colors"
      style={{
        backgroundColor: t.bg,
        color: t.color,
        borderColor: t.border,
      }}
    >
      {priority}
    </span>
  );
}

export function DueBadge({ dueDate, status }) {
  const info = getDueStatus(dueDate, status);
  if (!info) return null;

  if (info.kind === 'overdue') {
    return (
      <span
        className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-tight"
        style={{
          backgroundColor: 'var(--danger-soft)',
          color: 'var(--danger)',
          borderColor: 'var(--danger)',
        }}
      >
        Overdue · {info.label}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-tight"
      style={{
        backgroundColor: 'var(--warning-soft)',
        color: 'var(--warning)',
        borderColor: 'var(--warning)',
      }}
    >
      Due today
    </span>
  );
}

export function TagChip({ tag }) {
  return (
    <span
      className="inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors"
      style={{
        backgroundColor: 'var(--surface-2)',
        color: 'var(--primary)',
        borderColor: 'var(--border)',
      }}
    >
      {tag}
    </span>
  );
}
