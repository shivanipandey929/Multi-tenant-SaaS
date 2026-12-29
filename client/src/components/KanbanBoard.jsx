import { memo } from 'react';
import { Link } from 'react-router-dom';
import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide-react';
import { PROJECT_STATUSES } from '../constants/project';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { ChannelBadge, DueBadge, PriorityBadge, TagChip } from './Badge';

const COLUMN_COLORS = {
  Planned: 'var(--chart-planned)',
  'In Progress': 'var(--chart-progress)',
  'In Review': 'var(--chart-review)',
  Live: 'var(--chart-live)',
  Completed: 'var(--chart-completed)',
  'On Hold': 'var(--chart-hold)',
};

function KanbanCard({ project, canEdit, onStatusChange }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: project._id,
    disabled: !canEdit,
    data: { status: project.status },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    backgroundColor: 'var(--surface)',
    borderColor: isDragging ? 'var(--accent)' : 'var(--border)',
    touchAction: canEdit ? 'none' : 'auto',
  };

  const statusIdx = PROJECT_STATUSES.indexOf(project.status);
  const prevStatus = statusIdx > 0 ? PROJECT_STATUSES[statusIdx - 1] : null;
  const nextStatus =
    statusIdx >= 0 && statusIdx < PROJECT_STATUSES.length - 1
      ? PROJECT_STATUSES[statusIdx + 1]
      : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(canEdit ? listeners : {})}
      {...(canEdit ? attributes : {})}
      className={`card-interactive rounded-2xl border p-4 ${
        canEdit ? 'cursor-grab active:cursor-grabbing' : ''
      } ${
        isDragging ? 'z-30 rotate-1 opacity-95 shadow-cardHover ring-2 ring-[var(--accent)]' : 'shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/records/${project._id}`}
          onPointerDown={(e) => e.stopPropagation()}
          className="font-display text-sm font-bold hover:underline"
          style={{ color: 'var(--text-strong)' }}
        >
          {project.title}
        </Link>
        {canEdit && (
          <span
            aria-hidden="true"
            className="rounded-lg p-1"
            style={{ color: 'var(--muted)' }}
            title="Drag card to another column"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <ChannelBadge channel={project.channel || 'Instagram'} />
        <PriorityBadge priority={project.priority} />
        <DueBadge dueDate={project.dueDate} status={project.status} />
      </div>

      {project.tags?.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {project.tags.slice(0, 3).map((tag) => (
            <TagChip key={tag} tag={tag} />
          ))}
        </div>
      )}

      <div
        className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {project.assignedTo ? (
            <Avatar
              name={project.assignedTo.name}
              avatarUrl={project.assignedTo.avatarUrl}
              size="xs"
            />
          ) : (
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold"
              style={{ backgroundColor: 'var(--surface-2)', color: 'var(--muted)' }}
            >
              —
            </div>
          )}
          <span className="truncate text-xs" style={{ color: 'var(--muted)' }}>
            {project.assignedTo?.name || 'Unassigned'}
          </span>
        </div>
        <span className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
          {project.progress ?? 0}%
        </span>
      </div>

      {canEdit && onStatusChange && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="mt-2.5 flex items-center justify-between gap-1.5 border-t pt-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            disabled={!prevStatus}
            onClick={() => prevStatus && onStatusChange(project._id, prevStatus)}
            aria-label={`Move ${project.title} back to ${prevStatus || 'previous'}`}
            title={prevStatus ? `Move to ${prevStatus}` : 'First column'}
            className="btn-micro inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-35"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>

          <select
            aria-label={`Move ${project.title} to status`}
            value={project.status}
            onChange={(e) => {
              if (e.target.value !== project.status) {
                onStatusChange(project._id, e.target.value);
              }
            }}
            className="h-7 flex-1 rounded-lg border px-2 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!nextStatus}
            onClick={() => nextStatus && onStatusChange(project._id, nextStatus)}
            aria-label={`Move ${project.title} forward to ${nextStatus || 'next'}`}
            title={nextStatus ? `Move to ${nextStatus}` : 'Last column'}
            className="btn-micro inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-35"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function KanbanColumn({ status, items, canEditRecord, onStatusChange }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className="flex min-h-[380px] min-w-[280px] shrink-0 snap-start flex-col rounded-2xl border border-t-4 p-3.5 transition-colors xl:min-w-0 xl:shrink"
      style={{
        backgroundColor: isOver ? 'var(--accent-soft)' : 'var(--surface-2)',
        borderColor: isOver ? 'var(--accent)' : 'var(--border)',
        borderTopColor: COLUMN_COLORS[status] || 'var(--primary)',
      }}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <h3 className="font-display text-xs font-extrabold uppercase tracking-wider">
          {status}
        </h3>
        <span
          className="rounded-full border px-2 py-0.5 text-xs font-bold"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--primary)',
          }}
        >
          {items.length}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3">
        {items.length === 0 ? (
          <div
            className="flex flex-1 items-center justify-center rounded-xl border border-dashed p-4 text-center text-xs"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
          >
            Drop campaign here
          </div>
        ) : (
          items.map((project) => (
            <KanbanCard
              key={project._id}
              project={project}
              canEdit={canEditRecord(project)}
              onStatusChange={onStatusChange}
            />
          ))
        )}
      </div>
    </div>
  );
}

export const KanbanBoard = memo(function KanbanBoard({ records, onStatusChange }) {
  const { canEditRecord } = useAuth();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const columns = PROJECT_STATUSES;

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const nextStatus = over.id;
    const currentStatus = active.data?.current?.status;
    if (!PROJECT_STATUSES.includes(nextStatus) || nextStatus === currentStatus) return;
    onStatusChange(active.id, nextStatus);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3">
        {columns.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            items={records.filter((r) => r.status === status)}
            canEditRecord={canEditRecord}
            onStatusChange={onStatusChange}
          />
        ))}
      </div>
    </DndContext>
  );
});
