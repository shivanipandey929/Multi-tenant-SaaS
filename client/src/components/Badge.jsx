import { CHANNEL_COLORS } from '../constants/project';

const STATUS_VARS = {
  Planned: { bg: 'var(--status-planned-bg)', color: 'var(--status-planned-fg)' },
  'In Progress': { bg: 'var(--status-progress-bg)', color: 'var(--status-progress-fg)' },
  'In Review': { bg: 'var(--status-review-bg)', color: 'var(--status-review-fg)' },
  Live: { bg: 'var(--status-live-bg)', color: 'var(--status-live-fg)' },
  Completed: { bg: 'var(--status-completed-bg)', color: 'var(--status-completed-fg)' },
  'On Hold': { bg: 'var(--status-hold-bg)', color: 'var(--status-hold-fg)' },
};

const PRIORITY_VARS = {
  Low: { bg: 'var(--status-hold-bg)', color: 'var(--status-hold-fg)' },
  Medium: { bg: 'var(--warning-soft)', color: 'var(--warning)' },
  High: { bg: 'var(--brand-soft)', color: 'var(--brand)' },
  Critical: { bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

export function StatusBadge({ status }) {
  const s = STATUS_VARS[status] || STATUS_VARS.Planned;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const s = PRIORITY_VARS[priority] || PRIORITY_VARS.Medium;
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      {priority}
    </span>
  );
}

export function ChannelBadge({ channel }) {
  const ch = channel || 'Instagram';
  const varName = `--ch-${ch.toLowerCase().replace(/\s+/g, '-')}`;
  const fallback = CHANNEL_COLORS[ch] || 'var(--brand)';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
      style={{
        backgroundColor: 'var(--surface-2)',
        color: `var(${varName}, ${fallback})`,
        borderColor: 'var(--border)',
      }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: `var(${varName}, ${fallback})` }}
      />
      {ch}
    </span>
  );
}

export function DueBadge({ dueDate, status }) {
  if (!dueDate || status === 'Completed') return null;
  const due = new Date(dueDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffDays = Math.round((startOfDue - startOfToday) / 86400000);

  if (diffDays < 0) {
    return (
      <span
        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold"
        style={{
          backgroundColor: 'var(--status-overdue-bg)',
          color: 'var(--status-overdue-fg)',
        }}
      >
        {Math.abs(diffDays)}d overdue
      </span>
    );
  }
  if (diffDays === 0) {
    return (
      <span
        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold"
        style={{
          backgroundColor: 'var(--warning-soft)',
          color: 'var(--warning)',
        }}
      >
        Due today
      </span>
    );
  }
  return null;
}

export function TagChip({ label }) {
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
      style={{
        backgroundColor: 'var(--surface-2)',
        borderColor: 'var(--border)',
        color: 'var(--muted)',
      }}
    >
      #{label}
    </span>
  );
}
