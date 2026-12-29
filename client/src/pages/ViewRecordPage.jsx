import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Activity as ActivityIcon,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Hourglass,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Square,
  Trash2,
  UserCheck,
  UserCircle2,
  Paperclip,
  Download,
  DollarSign,
  X,
} from 'lucide-react';
import {
  createComment,
  createTask,
  deleteCampaignAttachment,
  deleteComment,
  deleteRecord,
  deleteTask,
  fetchComments,
  fetchRecordActivities,
  fetchRecordById,
  fetchTasks,
  fetchWorkspaceMembers,
  getAttachmentUrl,
  updateComment,
  updateProjectStatus,
  updateRecord,
  updateTask,
  uploadCampaignAttachment,
} from '../api/workspaceApi';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../constants/project';
import { triggerCompletionCelebration } from '../utils/celebrate';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Avatar';
import { ChannelBadge, DueBadge, PriorityBadge, StatusBadge, TagChip } from '../components/Badge';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { EmptyCommentsIllustration, EmptyTasksIllustration } from '../components/Illustrations';
import { formatDate, formatDateTime, formatRelativeTime } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Deliverables' },
  { id: 'comments', label: 'Comments' },
  { id: 'activity', label: 'Activity' },
  { id: 'budget', label: 'Budget' },
];

export function ViewRecordPage() {
  const { id } = useParams();
  const { tenant, user, isAdmin, canEditRecord, canDeleteRecord } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('overview');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');

  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');
  const [spentDraft, setSpentDraft] = useState('');

  const recordQuery = useQuery({
    queryKey: ['record', tenant?._id, id],
    queryFn: () => fetchRecordById(id),
    enabled: Boolean(tenant?._id && id),
  });

  usePageTitle(recordQuery.data?.title || 'Project Details');

  const membersQuery = useQuery({
    queryKey: ['workspace-members', tenant?._id],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(tenant?._id),
  });

  const tasksQuery = useQuery({
    queryKey: ['project-tasks', tenant?._id, id],
    queryFn: () => fetchTasks(id),
    enabled: Boolean(tenant?._id && id),
  });

  const commentsQuery = useQuery({
    queryKey: ['project-comments', tenant?._id, id],
    queryFn: () => fetchComments(id),
    enabled: Boolean(tenant?._id && id),
  });

  const activitiesQuery = useQuery({
    queryKey: ['project-activities', tenant?._id, id],
    queryFn: () => fetchRecordActivities(id),
    enabled: Boolean(tenant?._id && id),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteRecord(id),
    onSuccess: () => {
      navigate('/records');
      queryClient.removeQueries({ queryKey: ['record', tenant?._id, id] });
      queryClient.removeQueries({ queryKey: ['record-activities', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      showToast('Campaign moved to archive');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to archive project'), 'error'),
  });

  const inlineStatusMutation = useMutation({
    mutationFn: (nextStatus) => updateProjectStatus(id, nextStatus),
    onSuccess: (updated) => {
      queryClient.setQueryData(['record', tenant?._id, id], updated);
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      if (updated.status === 'Completed') {
        triggerCompletionCelebration();
      }
      showToast(`Status updated to ${updated.status}`);
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to update status'), 'error'),
  });

  const inlineUpdateMutation = useMutation({
    mutationFn: (payload) => updateRecord(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['record', tenant?._id, id], updated);
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      setIsEditingTitle(false);
      showToast('Project updated');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to update project'), 'error'),
  });

  const addTaskMutation = useMutation({
    mutationFn: (payload) => createTask(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['project-tasks', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      queryClient.setQueryData(['record', tenant?._id, id], (old) =>
        old ? { ...old, progress: res.progress } : old
      );
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setNewTaskTitle('');
      setNewTaskAssignee('');
      showToast('Task added');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to add task'), 'error'),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ taskId, completed }) => updateTask(id, taskId, { completed }),
    onMutate: async ({ taskId, completed }) => {
      const taskKey = ['project-tasks', tenant?._id, id];
      await queryClient.cancelQueries({ queryKey: taskKey });
      const prevTasks = queryClient.getQueryData(taskKey);
      queryClient.setQueryData(taskKey, (old) =>
        (old || []).map((t) => (t._id === taskId ? { ...t, completed } : t))
      );
      return { prevTasks };
    },
    onSuccess: (res) => {
      queryClient.setQueryData(['record', tenant?._id, id], (old) =>
        old ? { ...old, progress: res.progress } : old
      );
      queryClient.invalidateQueries({ queryKey: ['project-tasks', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevTasks) {
        queryClient.setQueryData(['project-tasks', tenant?._id, id], ctx.prevTasks);
      }
      showToast(extractErrorMessage(err, 'Failed to update task'), 'error');
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId) => deleteTask(id, taskId),
    onSuccess: (res) => {
      queryClient.setQueryData(['record', tenant?._id, id], (old) =>
        old ? { ...old, progress: res.progress } : old
      );
      queryClient.invalidateQueries({ queryKey: ['project-tasks', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      showToast('Task removed');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to delete task'), 'error'),
  });

  const addCommentMutation = useMutation({
    mutationFn: (body) => createComment(id, { body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-comments', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      setNewComment('');
      showToast('Comment posted');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to post comment'), 'error'),
  });

  const editCommentMutation = useMutation({
    mutationFn: ({ commentId, body }) => updateComment(id, commentId, { body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-comments', tenant?._id, id] });
      setEditingCommentId(null);
      setEditingCommentBody('');
      showToast('Comment updated');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to update comment'), 'error'),
  });

  const removeCommentMutation = useMutation({
    mutationFn: (commentId) => deleteComment(id, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-comments', tenant?._id, id] });
      showToast('Comment deleted');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to delete comment'), 'error'),
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: (file) => uploadCampaignAttachment(id, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['record', tenant?._id, id] });
      queryClient.invalidateQueries({ queryKey: ['project-activities', tenant?._id, id] });
      showToast('Attachment uploaded');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to upload attachment'), 'error'),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId) => deleteCampaignAttachment(id, attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['record', tenant?._id, id] });
      showToast('Attachment removed');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'Failed to remove attachment'), 'error'),
  });

  if (recordQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div
          className="h-6 w-32 animate-pulse rounded-lg"
          style={{ backgroundColor: 'var(--surface-2)' }}
        />
        <div
          className="h-80 animate-pulse rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        />
      </div>
    );
  }

  if (recordQuery.isError) {
    return (
      <div
        className="mx-auto max-w-3xl rounded-2xl border border-l-4 p-6 shadow-card"
        style={{
          backgroundColor: 'var(--danger-soft)',
          borderColor: 'var(--danger)',
          color: 'var(--danger)',
        }}
      >
        <div className="flex items-center gap-2 font-display font-bold">
          <AlertCircle className="h-5 w-5" />
          Project not found
        </div>
        <p className="mt-1 text-sm">{extractErrorMessage(recordQuery.error)}</p>
        <Link
          to="/records"
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Back to Projects
        </Link>
      </div>
    );
  }

  const record = recordQuery.data;
  const allowEdit = canEditRecord(record);
  const allowDelete = canDeleteRecord(record);
  const tasks = tasksQuery.data || [];
  const comments = commentsQuery.data || [];
  const activities = activitiesQuery.data || [];
  const members = membersQuery.data || [];

  const fieldStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/records"
          className="group inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold"
          style={{ color: 'var(--primary)' }}
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
          <span className="link-underline">Back to Projects</span>
        </Link>

        <div className="flex items-center gap-2">
          {allowEdit && (
            <Link
              to={`/records/${record._id}/edit`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold shadow-sm hover:bg-[var(--surface-2)]"
              style={fieldStyle}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
          )}
          {allowDelete && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Archive className="h-4 w-4" />
              Archive
            </button>
          )}
        </div>
      </div>

      {/* Main Detail Card */}
      <div
        className="rounded-2xl border p-6 shadow-card sm:p-8"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              {tenant?.name}
            </p>
            {isEditingTitle && allowEdit ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="min-h-[42px] flex-1 rounded-xl border px-3 py-1.5 font-display text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                  style={fieldStyle}
                  autoFocus
                />
                <button
                  type="button"
                  disabled={inlineUpdateMutation.isPending || titleDraft.trim().length < 2}
                  onClick={() => inlineUpdateMutation.mutate({ title: titleDraft.trim() })}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(false)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold"
                  style={fieldStyle}
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold">{record.title}</h1>
                {allowEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(record.title);
                      setIsEditingTitle(true);
                    }}
                    className="rounded-lg p-1.5 transition-colors hover:bg-[var(--surface-2)]"
                    style={{ color: 'var(--muted)' }}
                    aria-label="Edit project title"
                    title="Edit title inline"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            {record.tags?.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {record.tags.map((tag) => (
                  <TagChip key={tag} tag={tag} />
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ChannelBadge channel={record.channel || 'Instagram'} />
            <DueBadge dueDate={record.dueDate} status={record.status} />
            {allowEdit ? (
              <>
                <select
                  aria-label="Quick change status"
                  value={record.status}
                  disabled={inlineStatusMutation.isPending}
                  onChange={(e) => inlineStatusMutation.mutate(e.target.value)}
                  className="min-h-[36px] rounded-full border px-3 py-1 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                  style={fieldStyle}
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Quick change priority"
                  value={record.priority}
                  disabled={inlineUpdateMutation.isPending}
                  onChange={(e) => inlineUpdateMutation.mutate({ priority: e.target.value })}
                  className="min-h-[36px] rounded-full border px-3 py-1 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
                  style={fieldStyle}
                >
                  {PROJECT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <StatusBadge status={record.status} />
                <PriorityBadge priority={record.priority} />
              </>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
            <span style={{ color: 'var(--muted)' }}>
              Completion Progress ({tasks.filter((t) => t.completed).length}/{tasks.length} tasks)
            </span>
            <span style={{ color: 'var(--text-strong)' }}>{record.progress ?? 0}%</span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${record.progress ?? 0}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          className="mt-6 flex gap-2 overflow-x-auto border-b pb-px"
          style={{ borderColor: 'var(--border)' }}
        >
          {TABS.map((tab) => {
            const count =
              tab.id === 'tasks'
                ? tasks.length
                : tab.id === 'comments'
                ? comments.length
                : tab.id === 'activity'
                ? activities.length
                : null;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-4 py-2 text-sm font-bold transition-colors ${
                  active ? '' : 'hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
                }`}
                style={{
                  backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                  borderBottomColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--text-strong)' : 'var(--muted)',
                }}
              >
                {tab.label}
                {count !== null && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--surface-2)', color: 'var(--primary)' }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="mt-6 space-y-6">
            {(record.clientName || record.goal) && (
              <div
                className="grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:grid-cols-2"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Client
                  </p>
                  <p className="mt-1 text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                    {record.clientName || 'Internal Brand'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Campaign Goal
                  </p>
                  <p className="mt-1 text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {record.goal || 'No KPI goal specified'}
                  </p>
                </div>
              </div>
            )}

            <div>
              <h2
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                Campaign Brief
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                {record.description || 'No brief provided for this campaign.'}
              </p>
            </div>

            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: UserCheck,
                  label: 'Assignee',
                  value: record.assignedTo?.name || 'Unassigned',
                },
                {
                  icon: Calendar,
                  label: 'Start Date',
                  value: formatDate(record.startDate),
                },
                {
                  icon: Calendar,
                  label: 'Due Date',
                  value: formatDate(record.dueDate),
                  accentIcon: true,
                },
                {
                  icon: Hourglass,
                  label: 'Estimated Hours',
                  value:
                    record.estimatedHours !== null && record.estimatedHours !== undefined
                      ? `${record.estimatedHours} hrs`
                      : '—',
                },
                {
                  icon: UserCircle2,
                  label: 'Created By',
                  value: record.createdBy?.name || 'Team member',
                  sub: formatDateTime(record.createdAt),
                },
                {
                  icon: Clock,
                  label: 'Last Updated',
                  value: formatDateTime(record.updatedAt),
                },
              ].map((cell) => {
                const Icon = cell.icon;
                return (
                  <div
                    key={cell.label}
                    className="rounded-xl p-4"
                    style={{ backgroundColor: 'var(--surface-2)' }}
                  >
                    <dt
                      className="flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Icon
                        className="h-3.5 w-3.5"
                        style={{ color: cell.accentIcon ? 'var(--accent)' : 'var(--primary)' }}
                      />
                      {cell.label}
                    </dt>
                    <dd className="mt-1 text-sm font-bold">
                      {cell.value}
                      {cell.sub && (
                        <span
                          className="block text-xs font-normal"
                          style={{ color: 'var(--muted)' }}
                        >
                          {cell.sub}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {/* Attachments (5MB max, tenant-scoped) */}
            <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  <Paperclip className="h-3.5 w-3.5" />
                  Creative Assets &amp; Briefs ({record.attachments?.length || 0})
                </h2>
                {allowEdit && (
                  <label className="btn-micro inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold hover:bg-[var(--surface-2)]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}>
                    <Plus className="h-3.5 w-3.5" />
                    {uploadAttachmentMutation.isPending ? 'Uploading...' : 'Attach File (max 5MB)'}
                    <input
                      type="file"
                      className="hidden"
                      accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          showToast('File must be 5MB or smaller', 'error');
                          return;
                        }
                        uploadAttachmentMutation.mutate(file);
                      }}
                    />
                  </label>
                )}
              </div>

              {(record.attachments || []).length === 0 ? (
                <p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>
                  No creative briefs or assets attached yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {(record.attachments || []).map((att) => (
                    <div
                      key={att._id}
                      className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                      style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold">{att.originalName}</p>
                        <p style={{ color: 'var(--muted)' }}>
                          {Math.max(1, Math.round(att.size / 1024))} KB
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={getAttachmentUrl(record._id, att._id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 font-bold hover:bg-[var(--surface)]"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--primary)' }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Open
                        </a>
                        {allowEdit && (
                          <button
                            type="button"
                            onClick={() => deleteAttachmentMutation.mutate(att._id)}
                            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg hover:bg-[var(--danger-soft)]"
                            style={{ color: 'var(--danger)' }}
                            aria-label={`Remove ${att.originalName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TASKS */}
        {activeTab === 'tasks' && (
          <div className="mt-6 space-y-5">
            {allowEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTaskTitle.trim()) return;
                  addTaskMutation.mutate({
                    title: newTaskTitle.trim(),
                    assignedTo: newTaskAssignee || null,
                  });
                }}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a deliverable..."
                  className="min-h-[44px] flex-1 rounded-xl border px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
                  style={fieldStyle}
                />
                <select
                  aria-label="Deliverable assignee"
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  className="min-h-[44px] rounded-xl border px-3 py-2.5 text-base focus:outline-none sm:text-sm"
                  style={fieldStyle}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={addTaskMutation.isPending || !newTaskTitle.trim()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="h-4 w-4" />
                  Add Task
                </button>
              </form>
            )}

            {tasks.length === 0 ? (
              <div
                className="flex flex-col items-center rounded-2xl border border-dashed p-8 text-center"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
              >
                <EmptyTasksIllustration className="h-20 w-20" />
                <p className="mt-3 text-sm font-bold">No subtasks yet</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Add checklist items to track progress automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y rounded-2xl border" style={{ borderColor: 'var(--border)' }}>
                {tasks.map((task) => {
                  const canToggle =
                    allowEdit || String(task.assignedTo?._id || '') === String(user?._id);

                  return (
                    <div
                      key={task._id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <button
                        type="button"
                        disabled={!canToggle}
                        onClick={() =>
                          toggleTaskMutation.mutate({
                            taskId: task._id,
                            completed: !task.completed,
                          })
                        }
                        className="flex min-h-[40px] min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
                      >
                        {task.completed ? (
                          <CheckSquare className="h-5 w-5 shrink-0" style={{ color: 'var(--success)' }} />
                        ) : (
                          <Square className="h-5 w-5 shrink-0" style={{ color: 'var(--muted)' }} />
                        )}
                        <span
                          className={`truncate text-sm font-semibold ${
                            task.completed ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        {task.assignedTo?.name && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                          >
                            {task.assignedTo.name}
                          </span>
                        )}
                        {allowEdit && (
                          <button
                            type="button"
                            onClick={() => deleteTaskMutation.mutate(task._id)}
                            className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[var(--danger-soft)]"
                            style={{ color: 'var(--danger)' }}
                            aria-label={`Delete task ${task.title}`}
                          >
                            <Trash2 className="mx-auto h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: COMMENTS */}
        {activeTab === 'comments' && (
          <div className="mt-6 space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newComment.trim()) return;
                addCommentMutation.mutate(newComment.trim());
              }}
              className="space-y-2.5"
            >
              {members.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                    @Mention:
                  </span>
                  {members.slice(0, 6).map((m) => (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() =>
                        setNewComment((prev) =>
                          `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${m.name.split(/\s+/)[0]} `
                        )
                      }
                      className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold hover:bg-[var(--surface-2)]"
                      style={{ borderColor: 'var(--border)', color: 'var(--primary)' }}
                    >
                      @{m.name.split(/\s+/)[0]}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                rows={3}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment or @mention a teammate..."
                className="block w-full rounded-xl border px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm"
                style={fieldStyle}
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addCommentMutation.isPending || !newComment.trim()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Send className="h-4 w-4" />
                  Post Comment
                </button>
              </div>
            </form>

            {comments.length === 0 ? (
              <div
                className="flex flex-col items-center rounded-2xl border border-dashed p-8 text-center"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
              >
                <EmptyCommentsIllustration className="h-20 w-20" />
                <p className="mt-3 text-sm font-bold">No comments yet</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                  Start the conversation with your teammates.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {comments.map((comment) => {
                  const isOwn = String(comment.authorId?._id) === String(user?._id);
                  const canDeleteComment = isOwn || isAdmin;
                  const isEditing = editingCommentId === comment._id;

                  return (
                    <div
                      key={comment._id}
                      className="rounded-2xl border p-4"
                      style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={comment.authorId?.name || 'Member'}
                            avatarUrl={comment.authorId?.avatarUrl}
                            size="sm"
                          />
                          <div>
                            <p className="text-xs font-bold">{comment.authorId?.name || 'Member'}</p>
                            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                              {formatRelativeTime(comment.createdAt)}
                              {comment.editedAt ? ' (edited)' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {isOwn && !isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(comment._id);
                                setEditingCommentBody(comment.body);
                              }}
                              className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[var(--surface)]"
                              style={{ color: 'var(--muted)' }}
                              aria-label="Edit comment"
                            >
                              <Pencil className="mx-auto h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDeleteComment && (
                            <button
                              type="button"
                              onClick={() => removeCommentMutation.mutate(comment._id)}
                              className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[var(--danger-soft)]"
                              style={{ color: 'var(--danger)' }}
                              aria-label="Delete comment"
                            >
                              <Trash2 className="mx-auto h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="mt-3 space-y-2">
                          <textarea
                            rows={2}
                            value={editingCommentBody}
                            onChange={(e) => setEditingCommentBody(e.target.value)}
                            className="block w-full rounded-xl border px-3 py-2 text-base sm:text-sm"
                            style={fieldStyle}
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCommentId(null)}
                              className="min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold"
                              style={{ color: 'var(--muted)' }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                editCommentMutation.mutate({
                                  commentId: comment._id,
                                  body: editingCommentBody.trim(),
                                })
                              }
                              className="min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold text-white"
                              style={{ backgroundColor: 'var(--primary)' }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2.5 whitespace-pre-wrap text-sm">{comment.body}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ACTIVITY */}
        {activeTab === 'activity' && (
          <div className="mt-6">
            {activities.length === 0 ? (
              <div
                className="rounded-2xl border border-dashed p-8 text-center"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
              >
                <MessageSquare className="mx-auto h-7 w-7" style={{ color: 'var(--muted)' }} />
                <p className="mt-2 text-sm font-semibold">No activity recorded yet.</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {activities.map((act) => (
                  <div key={act._id} className="flex items-start justify-between gap-3 py-3">
                    <div className="flex items-start gap-3">
                      <Avatar
                        name={act.userId?.name || 'Member'}
                        avatarUrl={act.userId?.avatarUrl}
                        size="sm"
                      />
                      <div>
                        <p className="text-sm font-semibold">
                          <span>{act.userId?.name || 'Team member'}</span>{' '}
                          <span className="font-normal" style={{ color: 'var(--muted)' }}>
                            {act.action.replace('_', ' ')}
                          </span>
                        </p>
                        {act.details && (
                          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                            {act.details}
                          </p>
                        )}
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 text-xs"
                      style={{ color: 'var(--muted)' }}
                    >
                      <ActivityIcon className="h-3 w-3" />
                      {formatRelativeTime(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: BUDGET */}
        {activeTab === 'budget' && (
          <div className="mt-6 space-y-5">
            {(() => {
              const budget = Number(record.budget) || 0;
              const spent = Number(record.spent) || 0;
              const remaining = budget - spent;
              const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
              const overBudget = budget > 0 && spent > budget;
              return (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                        Allocated Budget
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                        ${budget.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                        Spent to Date
                      </p>
                      <p
                        className="mt-1 font-display text-2xl font-extrabold tabular-nums"
                        style={{ color: overBudget ? 'var(--danger)' : 'var(--text-strong)' }}
                      >
                        ${spent.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                        {remaining < 0 ? 'Over Budget By' : 'Remaining'}
                      </p>
                      <p
                        className="mt-1 font-display text-2xl font-extrabold tabular-nums"
                        style={{ color: remaining < 0 ? 'var(--danger)' : 'var(--success)' }}
                      >
                        ${Math.abs(remaining).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span style={{ color: 'var(--muted)' }}>Budget Utilization</span>
                      <span style={{ color: overBudget ? 'var(--danger)' : 'var(--text-strong)' }}>
                        {budget > 0 ? `${Math.round((spent / budget) * 100)}%` : 'No budget set'}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: overBudget ? 'var(--danger)' : 'var(--brand-gradient)',
                        }}
                      />
                    </div>
                  </div>

                  {allowEdit && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Number(spentDraft);
                        if (Number.isNaN(val) || val < 0) return;
                        inlineUpdateMutation.mutate({ spent: val });
                      }}
                      className="flex flex-wrap items-end gap-3 border-t pt-4"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div>
                        <label htmlFor="quick-spent" className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                          Update Spent Amount ($)
                        </label>
                        <input
                          id="quick-spent"
                          type="number"
                          min="0"
                          step="100"
                          value={spentDraft}
                          onChange={(e) => setSpentDraft(e.target.value)}
                          placeholder={String(spent)}
                          className="mt-1 min-h-[40px] rounded-xl border px-3 py-1.5 text-sm"
                          style={fieldStyle}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={inlineUpdateMutation.isPending || spentDraft === ''}
                        className="btn-micro inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <DollarSign className="h-3.5 w-3.5" />
                        Save Spend
                      </button>
                    </form>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={confirmOpen}
        heading="Archive Campaign"
        title={record.title}
        description={`Move "${record.title}" to the archive? An admin can restore it anytime from the Archive page.`}
        confirmLabel="Archive Campaign"
        isDeleting={deleteMutation.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
