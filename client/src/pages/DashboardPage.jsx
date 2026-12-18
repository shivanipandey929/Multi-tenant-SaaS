import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  BarChart,
  Bar,
  Cell,
  CartesianGrid,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity as ActivityIcon,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  Layers,
  Minus,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { fetchWorkspaceSummary } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PRIORITY_COLORS, PROJECT_STATUSES, STATUS_COLORS } from '../constants/project';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Avatar } from '../components/Avatar';
import { DueBadge, PriorityBadge, StatusBadge } from '../components/Badge';
import { EmptyChartIllustration, EmptyProjectsIllustration } from '../components/Illustrations';
import { formatDate, formatRelativeTime } from '../utils/format';
import { useChartTokens } from '../utils/useChartTokens';
import { usePageTitle } from '../utils/usePageTitle';

const ACTION_TOKEN_MAP = {
  created: { text: 'Created', bg: 'var(--success-soft)', color: 'var(--success)' },
  updated: { text: 'Updated', bg: 'var(--primary-soft)', color: 'var(--primary)' },
  status_changed: { text: 'Status', bg: 'var(--info-soft)', color: 'var(--info)' },
  deleted: { text: 'Deleted', bg: 'var(--danger-soft)', color: 'var(--danger)' },
  task_added: { text: 'Task added', bg: 'var(--primary-soft)', color: 'var(--primary)' },
  task_updated: { text: 'Task updated', bg: 'var(--info-soft)', color: 'var(--info)' },
  task_deleted: { text: 'Task removed', bg: 'var(--danger-soft)', color: 'var(--danger)' },
  comment_added: { text: 'Commented', bg: 'var(--warning-soft)', color: 'var(--warning)' },
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function TrendBadge({ trend, invertGood = false }) {
  if (!trend || trend.direction === 'flat') {
    return (
      <span
        className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
        style={{ backgroundColor: 'var(--surface-2)', color: 'var(--muted)' }}
      >
        <Minus className="h-3 w-3" />
        0%
      </span>
    );
  }
  const isUp = trend.direction === 'up';
  const isPositive = invertGood ? !isUp : isUp;
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{
        backgroundColor: isPositive ? 'var(--success-soft)' : 'var(--danger-soft)',
        color: isPositive ? 'var(--success)' : 'var(--danger)',
      }}
    >
      {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {trend.deltaPercent}%
    </span>
  );
}

function CustomChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className="rounded-xl border px-3.5 py-2.5 text-xs shadow-cardHover"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        color: 'var(--text)',
      }}
    >
      {label && (
        <p className="mb-1.5 font-display font-bold" style={{ color: 'var(--text-strong)' }}>
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--muted)' }}>
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.color || 'var(--primary)' }}
              />
              {entry.name}
            </span>
            <span className="font-display font-bold tabular-nums" style={{ color: 'var(--text-strong)' }}>
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const DashboardCharts = memo(function DashboardCharts({
  data,
  chartTokens,
  statusChartData,
  priorityChartData,
  hasPriorityData,
  has30dData,
}) {
  const tooltipStyle = {
    borderRadius: '12px',
    backgroundColor: chartTokens.tooltipBg,
    border: `1px solid ${chartTokens.tooltipBorder}`,
    color: chartTokens.tooltipText,
    fontSize: '12px',
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Created vs Completed 30 Days */}
      <div
        className="card-elevated rounded-2xl border p-6 shadow-card lg:col-span-7"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Created vs Completed (30 Days)</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Daily delivery velocity across your workspace
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartTokens.primary }} />
              Created
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartTokens.accent }} />
              Completed
            </span>
          </div>
        </div>
        <div className="mt-4 h-60 w-full">
          {!has30dData ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyChartIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No 30-day activity yet</p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                Created and completed project trends appear here automatically.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.createdVsCompleted30d}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartTokens.primary} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={chartTokens.primary} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartTokens.accent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={chartTokens.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis
                  dataKey="label"
                  minTickGap={24}
                  tick={{ fontSize: 11, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke={chartTokens.primary}
                  strokeWidth={2.5}
                  activeDot={{ r: 5 }}
                  fill="url(#createdGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke={chartTokens.accent}
                  strokeWidth={2.5}
                  activeDot={{ r: 5 }}
                  fill="url(#completedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Priority Split Donut */}
      <div
        className="card-elevated rounded-2xl border p-6 shadow-card lg:col-span-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="font-display text-base font-bold">Priority Split</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Distribution across High, Medium, and Low
          </p>
        </div>

        <div className="relative mt-4 h-48 w-full">
          {!hasPriorityData ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyChartIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No priority data yet</p>
            </div>
          ) : (
            <>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-extrabold tabular-nums">
                  {priorityChartData.reduce((sum, p) => sum + p.value, 0)}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Total
                </span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={4}
                  >
                    {priorityChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {priorityChartData.map((item) => (
            <div
              key={item.name}
              className="rounded-xl px-3 py-2 text-center"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              <div
                className="flex items-center justify-center gap-1.5 text-[11px] font-bold"
                style={{ color: 'var(--muted)' }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </div>
              <p className="mt-0.5 font-display text-base font-extrabold">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Projects by Status */}
      <div
        className="card-elevated rounded-2xl border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="font-display text-base font-bold">Projects by Status</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Current stage breakdown
          </p>
        </div>
        <div className="mt-4 h-56 w-full">
          {data?.totalRecords === 0 ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyProjectsIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No projects created yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} margin={{ top: 20, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis
                  dataKey="status"
                  tick={{ fontSize: 12, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--primary-soft)', radius: 8 }}
                  content={<CustomChartTooltip />}
                />
                <Bar dataKey="count" name="Projects" radius={[10, 10, 0, 0]} maxBarSize={56}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    style={{ fill: chartTokens.axis, fontSize: 12, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Workload per Team Member */}
      <div
        className="card-elevated rounded-2xl border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Workload per Team Member</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Active vs completed projects per teammate
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartTokens.primary }} />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartTokens.completed }} />
              Completed
            </span>
          </div>
        </div>
        <div className="mt-4 h-56 w-full">
          {!(data?.memberWorkload || []).some((m) => m.total > 0) ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyChartIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No assigned projects yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.memberWorkload}
                margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: chartTokens.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--primary-soft)', radius: 8 }}
                  content={<CustomChartTooltip />}
                />
                <Bar
                  dataKey="active"
                  name="Active"
                  stackId="a"
                  fill={chartTokens.primary}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  stackId="a"
                  fill={chartTokens.completed}
                  radius={[8, 8, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
});

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { tenant, user, isAdmin } = useAuth();
  const chartTokens = useChartTokens();
  const [selectedKpi, setSelectedKpi] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['workspace-summary', tenant?._id],
    queryFn: fetchWorkspaceSummary,
    enabled: Boolean(tenant?._id),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div
          className="h-24 animate-pulse rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border shadow-card"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div
            className="h-80 animate-pulse rounded-2xl border shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          />
          <div
            className="h-80 animate-pulse rounded-2xl border shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--danger-soft)',
          borderColor: 'var(--danger)',
          color: 'var(--danger)',
        }}
      >
        <div className="flex items-center gap-2 font-display text-base font-bold">
          <AlertCircle className="h-5 w-5" />
          Failed to load workspace summary
        </div>
        <p className="mt-1 text-sm">{extractErrorMessage(error)}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Retry
        </button>
      </div>
    );
  }

  const firstName = (user?.name || 'there').split(' ')[0];
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const dueThisWeek = data?.dueSoonCount ?? 0;
  const overdueTotal = data?.overdueCount ?? 0;
  const contextLine =
    data?.totalRecords === 0
      ? 'Start by creating your first project or inviting your team.'
      : overdueTotal > 0
      ? `${dueThisWeek} project${dueThisWeek === 1 ? '' : 's'} due this week • ${overdueTotal} overdue`
      : dueThisWeek > 0
      ? `${dueThisWeek} project${dueThisWeek === 1 ? '' : 's'} due this week`
      : 'All active deadlines are on schedule.';

  const byStatus = data?.byStatus || {};
  const byPriority = data?.byPriority || {};
  const trends = data?.trends || {};

  const statusChartData = PROJECT_STATUSES.map((status) => ({
    status,
    count: byStatus[status] || 0,
    color: STATUS_COLORS[status],
  }));

  const priorityChartData = ['High', 'Medium', 'Low'].map((priority) => ({
    name: priority,
    value: byPriority[priority] || 0,
    color: PRIORITY_COLORS[priority],
  }));

  const hasPriorityData = priorityChartData.some((d) => d.value > 0);
  const has30dData = (data?.createdVsCompleted30d || []).some(
    (d) => d.created > 0 || d.completed > 0
  );

  const cards = [
    {
      key: 'total',
      label: 'Total Projects',
      value: data?.totalRecords ?? 0,
      trend: trends.totalRecords,
      subtext: 'vs previous 7 days',
      to: '/records',
      icon: FolderKanban,
      bg: 'var(--primary-soft)',
      fg: 'var(--primary)',
    },
    {
      key: 'inProgress',
      label: 'In Progress',
      value: data?.inProgressCount ?? 0,
      trend: trends.inProgress,
      subtext: 'Active workstreams',
      to: '/records?status=In+Progress',
      icon: Layers,
      bg: 'var(--info-soft)',
      fg: 'var(--info)',
    },
    {
      key: 'completed',
      label: 'Completed',
      value: data?.completedCount ?? 0,
      trend: trends.completed,
      subtext: `${data?.completionPercentage ?? 0}% completion rate`,
      badge: `${data?.completionPercentage ?? 0}%`,
      to: '/records?status=Completed',
      icon: CheckCircle2,
      bg: 'var(--success-soft)',
      fg: 'var(--success)',
    },
    {
      key: 'overdue',
      label: 'Overdue',
      value: overdueTotal,
      trend: trends.overdue,
      invertGood: true,
      subtext: overdueTotal > 0 ? 'Needs immediate focus' : 'Zero overdue items',
      highlight: overdueTotal > 0,
      to: '/records?quickFilter=overdue',
      icon: AlertTriangle,
      bg: overdueTotal > 0 ? 'var(--danger-soft)' : 'var(--surface-2)',
      fg: overdueTotal > 0 ? 'var(--danger)' : 'var(--muted)',
    },
    {
      key: 'dueSoon',
      label: 'Due in 7 Days',
      value: dueThisWeek,
      trend: trends.dueSoon,
      subtext: 'Upcoming deadlines',
      to: '/records',
      icon: CalendarClock,
      bg: 'var(--warning-soft)',
      fg: 'var(--warning)',
    },
  ];

  const onboarding = data?.onboarding;
  const onboardingItems = [
    {
      key: 'createdFirstProject',
      done: onboarding?.createdFirstProject,
      label: 'Create your first project',
      to: '/records/new',
    },
    {
      key: 'invitedTeammate',
      done: onboarding?.invitedTeammate,
      label: 'Invite a teammate',
      to: isAdmin ? '/team' : '/records',
    },
    {
      key: 'assignedProject',
      done: onboarding?.assignedProject,
      label: 'Assign a project to someone',
      to: '/records',
    },
    {
      key: 'completedProject',
      done: onboarding?.completedProject,
      label: 'Mark one project completed',
      to: '/records',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div
        className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-6 shadow-card sm:flex-row sm:items-center"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          borderLeft: '4px solid var(--primary)',
        }}
      >
        <div>
          <p
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--primary)' }}
          >
            {todayLabel} · {data?.tenant?.name || tenant?.name}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: 'var(--muted)' }}>
            {contextLine}
          </p>
        </div>

        <Link
          to="/records"
          className="btn-micro group inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl border px-4 py-2.5 text-sm font-semibold hover:bg-[var(--surface-2)] sm:self-auto"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-strong)',
          }}
        >
          Open Projects
          <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Onboarding Checklist */}
      {onboarding && !onboarding.isComplete && (
        <div
          className="rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Workspace Setup Checklist</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {onboarding.completedSteps} of {onboarding.totalSteps} steps completed
                </p>
              </div>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full sm:w-48"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${(onboarding.completedSteps / onboarding.totalSteps) * 100}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {onboardingItems.map((step) => (
              <Link
                key={step.key}
                to={step.to}
                className="flex min-h-[48px] items-center gap-3 rounded-xl border p-3.5 text-sm font-semibold transition-all hover:bg-[var(--surface-hover)]"
                style={{
                  backgroundColor: step.done ? 'var(--success-soft)' : 'var(--surface-2)',
                  borderColor: step.done ? 'var(--success)' : 'var(--border)',
                  color: step.done ? 'var(--success)' : 'var(--text)',
                }}
              >
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--success)' }} />
                ) : (
                  <Circle className="h-5 w-5 shrink-0" style={{ color: 'var(--muted)' }} />
                )}
                <span className={step.done ? 'line-through opacity-85' : ''}>{step.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => setSelectedKpi(card)}
              className="card-interactive group rounded-2xl border p-5 text-left shadow-card focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: card.highlight ? 'var(--danger)' : 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--muted)' }}
                >
                  {card.label}
                </span>
                <div
                  className="rounded-xl p-2 transition-transform group-hover:scale-105"
                  style={{ backgroundColor: card.bg, color: card.fg }}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <p
                    className="font-display text-3xl font-extrabold tracking-tight tabular-nums"
                    style={{ color: card.highlight ? 'var(--danger)' : 'var(--text-strong)' }}
                  >
                    <AnimatedNumber value={card.value} />
                  </p>
                  {card.badge && (
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-bold"
                      style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>
                <TrendBadge trend={card.trend} invertGood={card.invertGood} />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  {card.subtext}
                </p>
                <span
                  className="text-[11px] font-semibold opacity-0 transition-opacity group-hover:opacity-100"
                  style={{ color: 'var(--primary)' }}
                >
                  Details →
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts */}
      <DashboardCharts
        data={data}
        chartTokens={chartTokens}
        statusChartData={statusChartData}
        priorityChartData={priorityChartData}
        hasPriorityData={hasPriorityData}
        has30dData={has30dData}
      />

      {/* 4 Actionable Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Overdue */}
        <div
          className="card-elevated rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="mb-4 flex items-center justify-between border-b pb-3.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Overdue Projects</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Past due date
                </p>
              </div>
            </div>
            <Link
              to="/records?quickFilter=overdue"
              className="link-underline text-xs font-bold"
              style={{ color: 'var(--accent)' }}
            >
              View all
            </Link>
          </div>

          {!data?.overdueProjects?.length ? (
            <div
              className="rounded-xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <p className="text-sm font-semibold">Nothing overdue</p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                Projects past their due date appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.overdueProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/records/${project._id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{project.title}</p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      {project.assignedTo?.name || 'Unassigned'} · Due {formatDate(project.dueDate)}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--danger)' }}
                  >
                    {project.daysLate}d late
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Due in 7 Days */}
        <div
          className="card-elevated rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="mb-4 flex items-center gap-3 border-b pb-3.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
            >
              <CalendarClock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">Due in 7 Days</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Upcoming deadlines
              </p>
            </div>
          </div>

          {!data?.dueSoonProjects?.length ? (
            <div
              className="rounded-xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <p className="text-sm font-semibold">Clear week ahead</p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                No projects due within the next 7 days.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.dueSoonProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/records/${project._id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-hover)]"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{project.title}</p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      {project.assignedTo?.name || 'Unassigned'} · Due {formatDate(project.dueDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <DueBadge dueDate={project.dueDate} status={project.status} />
                    <PriorityBadge priority={project.priority} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* My Assigned Projects */}
        <div
          className="card-elevated rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="mb-4 flex items-center justify-between border-b pb-3.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">My Assigned Projects</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Assigned to {user?.name}
                </p>
              </div>
            </div>
            <Link
              to={`/records?assignedTo=${user?._id || ''}`}
              className="link-underline text-xs font-bold"
              style={{ color: 'var(--accent)' }}
            >
              View all
            </Link>
          </div>

          {!data?.myAssignedProjects?.length ? (
            <div
              className="flex flex-col items-center rounded-xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyProjectsIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No projects assigned to you</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {data.myAssignedProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/records/${project._id}`}
                  className="flex items-center justify-between gap-3 rounded-xl py-3 transition-colors hover:bg-[var(--surface-2)] sm:px-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{project.title}</p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      Due {formatDate(project.dueDate)} · {project.progress ?? 0}% complete
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <StatusBadge status={project.status} />
                    <PriorityBadge priority={project.priority} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div
          className="card-elevated rounded-2xl border p-6 shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="mb-4 flex items-center gap-3 border-b pb-3.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <ActivityIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">Recent Activity</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Live workspace timeline
              </p>
            </div>
          </div>

          {!data?.recentActivities?.length ? (
            <div
              className="rounded-xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                Activity appears here as your team updates projects, tasks, and comments.
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {data.recentActivities.map((item) => {
                const meta = ACTION_TOKEN_MAP[item.action] || ACTION_TOKEN_MAP.updated;
                const canLink = item.action !== 'deleted' && item.projectId;
                const actorName = item.userId?.name || 'Team member';

                return (
                  <div key={item._id} className="flex items-start justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Avatar
                        name={actorName}
                        avatarUrl={item.userId?.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold">{actorName}</span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{ backgroundColor: meta.bg, color: meta.color }}
                          >
                            {meta.text}
                          </span>
                          {canLink ? (
                            <Link
                              to={`/records/${item.projectId}`}
                              className="truncate text-xs font-bold hover:underline"
                              style={{ color: 'var(--primary)' }}
                            >
                              {item.projectTitle}
                            </Link>
                          ) : (
                            <span
                              className="truncate text-xs font-semibold"
                              style={{ color: 'var(--muted)' }}
                            >
                              {item.projectTitle}
                            </span>
                          )}
                        </div>
                        {item.details && (
                          <p
                            className="mt-0.5 truncate text-xs"
                            style={{ color: 'var(--muted)' }}
                          >
                            {item.details}
                          </p>
                        )}
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 text-[11px]"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {/* KPI Card Quick-View Pop-up Modal */}
      {selectedKpi && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 backdrop-blur-sm sm:items-center sm:p-4"
          style={{ backgroundColor: 'var(--overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedKpi.label} details`}
          onClick={() => setSelectedKpi(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border p-6 shadow-cardHover sm:rounded-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--primary)' }}
                >
                  Workspace Metric Breakdown
                </p>
                <h3 className="mt-0.5 font-display text-xl font-extrabold">
                  {selectedKpi.label}: {selectedKpi.value}
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {selectedKpi.subtext}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedKpi(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl p-2 hover:bg-[var(--surface-2)]"
                style={{ color: 'var(--muted)' }}
                aria-label="Close metric popup"
              >
                <X className="mx-auto h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              {selectedKpi.key === 'overdue' && (data?.overdueProjects?.length > 0 ? (
                data.overdueProjects.map((p) => (
                  <Link
                    key={p._id}
                    to={`/records/${p._id}`}
                    onClick={() => setSelectedKpi(null)}
                    className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold hover:bg-[var(--surface)]"
                  >
                    <span className="truncate">{p.title}</span>
                    <span className="font-bold" style={{ color: 'var(--danger)' }}>{p.daysLate}d late</span>
                  </Link>
                ))
              ) : (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No overdue projects right now.</p>
              ))}

              {selectedKpi.key === 'dueSoon' && (data?.dueSoonProjects?.length > 0 ? (
                data.dueSoonProjects.map((p) => (
                  <Link
                    key={p._id}
                    to={`/records/${p._id}`}
                    onClick={() => setSelectedKpi(null)}
                    className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold hover:bg-[var(--surface)]"
                  >
                    <span className="truncate">{p.title}</span>
                    <span style={{ color: 'var(--muted)' }}>{formatDate(p.dueDate)}</span>
                  </Link>
                ))
              ) : (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>No deadlines in the next 7 days.</p>
              ))}

              {selectedKpi.key !== 'overdue' && selectedKpi.key !== 'dueSoon' && (
                <div className="grid grid-cols-2 gap-2">
                  {PROJECT_STATUSES.map((st) => (
                    <div
                      key={st}
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <span style={{ color: 'var(--muted)' }}>{st}</span>
                      <span className="font-display font-bold">{byStatus[st] || 0}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedKpi(null)}
                className="min-h-[40px] rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-[var(--surface-2)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                Close
              </button>
              <Link
                to={selectedKpi.to}
                onClick={() => setSelectedKpi(null)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--primary)' }}
              >
                Open in Projects
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
