import { getDueStatus } from '../utils/format';

const STATUS_TOKEN_MAP = {
  Planned: { bg: 'var(--primary-soft)', color: 'var(--primary)', border: 'var(--border)' },
  'In Progress': { bg: 'var(--info-soft)', color: 'var(--info)', border: 'var(--info-soft)' },
  Completed: { bg: 'var(--success-soft)', color: 'var(--success)', border: 'var(--success-soft)' },
  'On Hold': { bg: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--warning-soft)' },
};

const PRIORITY_TOKEN_MAP = {
  Low: { bg: 'var(--surface-2)', color: 'var(--muted)' },
  Medium: { bg: 'var(--warning-soft)', color: 'var(--warning)' },
  High: { bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

export function StatusBadge({ status }) {
  const t = STATUS_TOKEN_MAP[status] || STATUS_TOKEN_MAP.Planned;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight"
      style={{
        backgroundColor: t.bg,
        color: t.color,
        borderColor: t.border,
      }}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const t = PRIORITY_TOKEN_MAP[priority] || PRIORITY_TOKEN_MAP.Medium;
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{
        backgroundColor: t.bg,
        color: t.color,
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
        className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
        style={{
          backgroundColor: 'var(--danger-soft)',
          color: 'var(--danger)',
        }}
      >
        Overdue · {info.label}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{
        backgroundColor: 'var(--warning-soft)',
        color: 'var(--warning)',
      }}
    >
      Due today
    </span>
  );
}

export function TagChip({ tag }) {
  return (
    <span
      className="inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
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
