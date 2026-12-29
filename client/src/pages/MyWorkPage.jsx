import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  Square,
} from 'lucide-react';
import { fetchMyWork, updateTask } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DueBadge, PriorityBadge, StatusBadge } from '../components/Badge';
import { EmptyProjectsIllustration } from '../components/Illustrations';
import { formatDate } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

function ProjectGroup({ title, items, accentColor }) {
  if (!items || items.length === 0) return null;

  return (
    <section
      className="card-elevated rounded-2xl border p-5 shadow-card"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <h2 className="font-display text-base font-bold">{title}</h2>
        </div>
        <span
          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
          style={{ backgroundColor: 'var(--surface-2)', color: 'var(--primary)' }}
        >
          {items.length}
        </span>
      </div>

      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
        {items.map((proj) => (
          <Link
            key={proj._id}
            to={`/records/${proj._id}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[var(--surface-2)]"
          >
            <div className="min-w-0 flex-1">
              <p className="link-underline inline-block max-w-full truncate text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                {proj.title}
              </p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                Due {formatDate(proj.dueDate)} · Progress {proj.progress ?? 0}%
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DueBadge dueDate={proj.dueDate} status={proj.status} />
              <StatusBadge status={proj.status} />
              <PriorityBadge priority={proj.priority} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function MyWorkPage() {
  usePageTitle('My Work');
  const { tenant, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const myWorkQuery = useQuery({
    queryKey: ['my-work', tenant?._id, user?._id],
    queryFn: fetchMyWork,
    enabled: Boolean(tenant?._id),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ projectId, taskId, completed }) => updateTask(projectId, taskId, { completed }),
    onMutate: async ({ taskId, completed }) => {
      const key = ['my-work', tenant?._id, user?._id];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (old) => {
        if (!old) return old;
        return {
          ...old,
          tasks: (old.tasks || []).map((t) => (t._id === taskId ? { ...t, completed } : t)),
        };
      });
      return { prev };
    },
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      queryClient.invalidateQueries({ queryKey: ['project-tasks', tenant?._id, vars.projectId] });
      queryClient.invalidateQueries({ queryKey: ['record', tenant?._id, vars.projectId] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['my-work', tenant?._id, user?._id], ctx.prev);
      showToast(extractErrorMessage(err, 'Failed to update deliverable'), 'error');
    },
  });

  const data = myWorkQuery.data;
  const groups = data?.groupedProjects || { overdue: [], dueToday: [], upcoming: [], noDueDate: [] };
  const tasks = data?.tasks || [];
  const totalProjects = data?.projects?.length || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">My Work</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Showing {totalProjects} campaign{totalProjects === 1 ? '' : 's'} and {tasks.length} deliverable
          {tasks.length === 1 ? '' : 's'} assigned to{' '}
          <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
            {user?.name}
          </span>
          .
        </p>
      </div>

      {myWorkQuery.isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border p-5"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          ))}
        </div>
      ) : myWorkQuery.isError ? (
        <div
          className="rounded-2xl border border-l-4 p-6 shadow-card"
          style={{
            backgroundColor: 'var(--danger-soft)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <AlertCircle className="h-5 w-5" />
            Unable to load My Work
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(myWorkQuery.error)}</p>
          <button
            type="button"
            onClick={() => myWorkQuery.refetch()}
            className="mt-3 min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--danger)' }}
          >
            Retry
          </button>
        </div>
      ) : totalProjects === 0 && tasks.length === 0 ? (
        <div
          className="rounded-2xl border p-12 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <EmptyProjectsIllustration className="mx-auto h-28 w-28" />
          <h3 className="mt-3 font-display text-lg font-bold">Nothing assigned to you yet</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            When campaigns or deliverables are assigned to you, they will be grouped here by due date.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <ProjectGroup title="Overdue" items={groups.overdue} accentColor="var(--danger)" />
            <ProjectGroup title="Due Today" items={groups.dueToday} accentColor="var(--warning)" />
            <ProjectGroup title="Upcoming" items={groups.upcoming} accentColor="var(--primary)" />
            <ProjectGroup title="No Due Date" items={groups.noDueDate} accentColor="var(--muted)" />
          </div>

          <aside
            className="h-fit rounded-2xl border p-5 shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-bold">
                <CalendarClock className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                Assigned Deliverables
              </h2>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--surface-2)', color: 'var(--primary)' }}
              >
                {tasks.filter((t) => !t.completed).length} open
              </span>
            </div>

            {tasks.length === 0 ? (
              <p className="py-6 text-center text-sm" style={{ color: 'var(--muted)' }}>
                No subtasks assigned to you.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {tasks.map((task) => {
                  const projectId = task.projectId?._id || task.projectId;
                  return (
                    <div key={task._id} className="flex items-start gap-2.5 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleTaskMutation.mutate({
                            projectId,
                            taskId: task._id,
                            completed: !task.completed,
                          })
                        }
                        className="mt-0.5 shrink-0"
                        style={{ color: task.completed ? 'var(--success)' : 'var(--muted)' }}
                        aria-label={`Toggle ${task.title}`}
                      >
                        {task.completed ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${task.completed ? 'line-through opacity-60' : ''}`}
                        >
                          {task.title}
                        </p>
                        {task.projectId?.title && (
                          <Link
                            to={`/records/${projectId}`}
                            className="mt-0.5 inline-flex items-center gap-1 text-xs hover:underline"
                            style={{ color: 'var(--primary)' }}
                          >
                            <FolderKanban className="h-3 w-3" />
                            {task.projectId.title}
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
