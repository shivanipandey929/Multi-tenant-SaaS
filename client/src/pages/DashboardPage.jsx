import { memo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  DollarSign,
  Flame,
  FolderKanban,
  Minus,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import { fetchRecords, fetchWorkspaceSummary } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  CAMPAIGN_CHANNELS,
  CHANNEL_COLORS,
  CHANNEL_GRADIENTS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  STATUS_COLORS,
} from '../constants/project';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Avatar } from '../components/Avatar';
import { ChannelBadge, DueBadge, PriorityBadge } from '../components/Badge';
import { CampaignCard, CHANNEL_ICONS } from '../components/CampaignCard';
import { EmptyChartIllustration, EmptyProjectsIllustration } from '../components/Illustrations';
import { formatDate, formatRelativeTime } from '../utils/format';
import { useChartTokens } from '../utils/useChartTokens';
import { usePageTitle } from '../utils/usePageTitle';

const ACTION_TOKEN_MAP = {
  created: { text: 'created', bg: 'var(--success-soft)', color: 'var(--success)' },
  updated: { text: 'updated', bg: 'var(--primary-soft)', color: 'var(--primary)' },
  status_changed: { text: 'moved', bg: 'var(--info-soft)', color: 'var(--info)' },
  archived: { text: 'archived', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  restored: { text: 'restored', bg: 'var(--success-soft)', color: 'var(--success)' },
  deleted: { text: 'deleted', bg: 'var(--danger-soft)', color: 'var(--danger)' },
  task_added: { text: 'added deliverable on', bg: 'var(--primary-soft)', color: 'var(--primary)' },
  task_completed: { text: 'completed deliverable on', bg: 'var(--success-soft)', color: 'var(--success)' },
  task_updated: { text: 'updated deliverable on', bg: 'var(--info-soft)', color: 'var(--info)' },
  task_deleted: { text: 'removed deliverable on', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  comment_added: { text: 'commented on', bg: 'var(--accent-soft)', color: 'var(--accent)' },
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
        className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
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
  channelChartData,
  budgetChartData,
  hasStatusData,
  hasChannelData,
  has30dData,
  days,
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 1. Created vs Completed Area Chart */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-7"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">
              Campaigns Created vs Completed ({days}d)
            </h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Daily launch &amp; delivery velocity
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#FC8019' }} />
              Created
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#12B5A6' }} />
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
              <p className="mt-2 text-sm font-semibold">No activity in the last {days} days</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.createdVsCompleted30d}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FC8019" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#FC8019" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#12B5A6" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#12B5A6" stopOpacity={0} />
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
                  stroke="#FC8019"
                  strokeWidth={2.5}
                  activeDot={{ r: 5 }}
                  fill="url(#createdGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#12B5A6"
                  strokeWidth={2.5}
                  activeDot={{ r: 5 }}
                  fill="url(#completedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 2. Campaigns by Status Donut */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="font-display text-base font-bold">Campaigns by Status</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Live workflow distribution
          </p>
        </div>
        <div className="relative mt-4 h-48 w-full">
          {!hasStatusData ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyChartIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No campaign status data yet</p>
            </div>
          ) : (
            <>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-extrabold tabular-nums">
                  {data?.totalRecords ?? 0}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Total
                </span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={86}
                    paddingAngle={4}
                    cornerRadius={6}
                  >
                    {statusChartData.map((entry) => (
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
          {statusChartData.slice(0, 6).map((item) => {
            const total = data?.totalRecords || 0;
            const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
            return (
              <div
                key={item.name}
                className="rounded-xl px-2.5 py-1.5 text-center"
                style={{ backgroundColor: 'var(--surface-2)' }}
              >
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.name}</span>
                </div>
                <p className="font-display text-sm font-extrabold tabular-nums">
                  {item.value}{' '}
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                    ({pct}%)
                  </span>
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Campaigns by Channel Bar Chart */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="font-display text-base font-bold">Campaigns by Channel</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Distribution across Instagram, YouTube, Email, Paid Ads, Website &amp; Events
          </p>
        </div>
        <div className="mt-4 h-56 w-full">
          {!hasChannelData ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyProjectsIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No channel campaigns yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelChartData} margin={{ top: 20, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis dataKey="channel" tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--primary-soft)', radius: 8 }} content={<CustomChartTooltip />} />
                <Bar dataKey="count" name="Campaigns" radius={[10, 10, 0, 0]} maxBarSize={48}>
                  {channelChartData.map((entry) => (
                    <Cell key={entry.channel} fill={entry.color} />
                  ))}
                  <LabelList dataKey="count" position="top" style={{ fill: chartTokens.axis, fontSize: 12, fontWeight: 700 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 4. Budget vs Spent (Top 5 Campaigns) + Total Gauge */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Budget vs Spent (Top 5)</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Total spent ${(data?.totalSpent || 0).toLocaleString()} of ${(data?.totalBudget || 0).toLocaleString()} ({data?.budgetUsedPercentage ?? 0}%)
            </p>
          </div>
          <span
            className="rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums"
            style={{
              backgroundColor: (data?.budgetUsedPercentage ?? 0) > 100 ? 'var(--danger-soft)' : 'var(--primary-soft)',
              color: (data?.budgetUsedPercentage ?? 0) > 100 ? 'var(--danger)' : 'var(--primary)',
            }}
          >
            {data?.budgetUsedPercentage ?? 0}% used
          </span>
        </div>

        {/* Total Budget Gauge */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface-2)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, data?.budgetUsedPercentage ?? 0)}%`,
              background: (data?.budgetUsedPercentage ?? 0) > 100 ? 'var(--danger)' : 'var(--brand-gradient)',
            }}
          />
        </div>

        <div className="mt-4 h-48 w-full">
          {budgetChartData.length === 0 ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <DollarSign className="h-8 w-8" style={{ color: 'var(--muted)' }} />
              <p className="mt-2 text-sm font-semibold">Add campaign budgets to compare spend</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetChartData} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="orangeCoralBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FC8019" />
                    <stop offset="100%" stopColor="#FF5200" />
                  </linearGradient>
                  <linearGradient id="tealEmeraldBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#12B5A6" />
                    <stop offset="100%" stopColor="#3BA55D" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis dataKey="shortTitle" tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--primary-soft)', radius: 8 }} content={<CustomChartTooltip />} />
                <Bar dataKey="budget" name="Budget ($)" fill="url(#orangeCoralBar)" radius={[10, 10, 0, 0]} maxBarSize={28} />
                <Bar dataKey="spent" name="Spent ($)" fill="url(#tealEmeraldBar)" radius={[10, 10, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 5. Workload per Team Member */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Workload per Team Member</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Active vs completed campaigns per teammate
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#FC8019' }} />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#12B5A6' }} />
              Completed
            </span>
          </div>
        </div>
        <div className="mt-4 h-52 w-full">
          {!(data?.memberWorkload || []).some((m) => m.total > 0) ? (
            <div
              className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}
            >
              <EmptyChartIllustration className="h-16 w-16" />
              <p className="mt-2 text-sm font-semibold">No assigned campaigns yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.memberWorkload} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="workloadActiveGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FC8019" />
                    <stop offset="100%" stopColor="#FF5200" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTokens.axis }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--primary-soft)', radius: 8 }} content={<CustomChartTooltip />} />
                <Bar dataKey="active" name="Active" stackId="a" fill="url(#workloadActiveGrad)" maxBarSize={42} />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#12B5A6" radius={[10, 10, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 6. Deadline Calendar Heatmap (Next 35 Days) */}
      <div
        className="card-elevated rounded-[20px] border p-6 shadow-card lg:col-span-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Deadline Calendar Heatmap</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Next 35 days of scheduled campaign launches &amp; due dates
            </p>
          </div>
          <Link to="/records?view=calendar" className="link-underline text-xs font-bold" style={{ color: 'var(--accent)' }}>
            Full Calendar
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2">
          {(data?.deadlineHeatmap || []).map((cell) => {
            const bg =
              cell.count === 0
                ? 'var(--surface-2)'
                : cell.count === 1
                ? 'var(--primary-soft)'
                : 'var(--accent)';
            const fg = cell.count >= 2 ? '#FFFFFF' : 'var(--text)';
            return (
              <div
                key={cell.date}
                title={`${cell.label}: ${cell.count} campaign(s) due`}
                className="flex h-10 flex-col items-center justify-center rounded-xl border text-[10px] font-bold transition-transform hover:scale-105"
                style={{ backgroundColor: bg, borderColor: 'var(--border)', color: fg }}
              >
                <span className="opacity-80">{cell.label.split(' ')[1]}</span>
                {cell.count > 0 && <span className="text-[9px]">{cell.count}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export function DashboardPage() {
  usePageTitle('Dashboard');
  const { tenant, user, isAdmin } = useAuth();
  const { onlineUserIds } = useSocket();
  const chartTokens = useChartTokens();
  const [days, setDays] = useState(30);
  const [selectedKpi, setSelectedKpi] = useState(null);
  const [selectedChannel, setSelectedChannel] = useState('');
  const [quickChip, setQuickChip] = useState('');
  const [statusChip, setStatusChip] = useState('');
  const [priorityChip, setPriorityChip] = useState('');
  const [sortChip, setSortChip] = useState('createdAt');
  const attentionRef = useRef(null);
  const campaignsRef = useRef(null);

  const scrollRow = (ref, dir) => {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['workspace-summary', tenant?._id, days],
    queryFn: () => fetchWorkspaceSummary(days),
    enabled: Boolean(tenant?._id),
  });

  const feedQuery = useQuery({
    queryKey: ['dashboard-feed', tenant?._id, selectedChannel, quickChip, statusChip, priorityChip, sortChip],
    queryFn: () =>
      fetchRecords({
        channel: selectedChannel || undefined,
        quickFilter: quickChip || undefined,
        status: statusChip || undefined,
        priority: priorityChip || undefined,
        sortBy: sortChip,
        sortOrder: sortChip === 'dueDate' ? 'asc' : 'desc',
        limit: 12,
      }),
    enabled: Boolean(tenant?._id),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-[20px] border shadow-card" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-[20px] border shadow-card" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-l-4 p-6 shadow-card" style={{ backgroundColor: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger)' }}>
        <div className="flex items-center gap-2 font-display text-lg font-bold">
          <AlertCircle className="h-5 w-5" />
          Unable to load dashboard
        </div>
        <p className="mt-1 text-sm">{extractErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="btn-micro mt-4 min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold text-white" style={{ backgroundColor: 'var(--accent)' }}>
          Retry
        </button>
      </div>
    );
  }

  const greetingName = (user?.name || 'there').replace(/_/g, ' ').trim();
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const byStatus = data?.byStatus || {};
  const byChannel = data?.byChannel || {};
  const trends = data?.trends || {};

  const statusChartData = PROJECT_STATUSES.map((status) => ({
    name: status,
    value: byStatus[status] || 0,
    color: STATUS_COLORS[status] || 'var(--primary)',
  })).filter((d) => d.value > 0);

  const channelChartData = CAMPAIGN_CHANNELS.map((ch) => ({
    channel: ch,
    count: byChannel[ch] || 0,
    color: CHANNEL_COLORS[ch] || 'var(--primary)',
  }));

  const budgetChartData = (data?.topBudgetCampaigns || []).map((c) => ({
    ...c,
    shortTitle: c.title.length > 14 ? `${c.title.slice(0, 12)}…` : c.title,
  }));

  const hasStatusData = statusChartData.length > 0;
  const hasChannelData = channelChartData.some((d) => d.count > 0);
  const has30dData = (data?.createdVsCompleted30d || []).some((d) => d.created > 0 || d.completed > 0);
  const sparkData = (data?.createdVsCompleted30d || []).slice(-10);

  const activeTeam = data?.teamMembers || [];
  const mergedOnline = new Set([
    ...(data?.onlineUserIds || []).map(String),
    ...onlineUserIds.map(String),
    String(user?._id || ''),
  ]);

  const attentionBanners = [
    ...(data?.overdueProjects || []).map((c) => ({
      id: `od-${c._id}`,
      campaignId: c._id,
      title: c.title,
      badge: `${c.daysLate}d overdue`,
      subtitle: `${c.channel || 'Instagram'} · ${c.clientName || 'Internal Brand'}`,
      tone: 'danger',
      actionLabel: 'Review',
    })),
    ...(data?.due48hCampaigns || []).map((c) => ({
      id: `48h-${c._id}`,
      campaignId: c._id,
      title: c.title,
      badge: 'Due in 48h',
      subtitle: `${formatDate(c.dueDate)} · ${c.channel || 'Instagram'}`,
      tone: 'warning',
      actionLabel: 'Open',
    })),
    ...(data?.overBudgetCampaigns || []).map((c) => ({
      id: `ob-${c._id}`,
      campaignId: c._id,
      title: c.title,
      badge: 'Over budget',
      subtitle: `$${Number(c.spent || 0).toLocaleString()} / $${Number(c.budget || 0).toLocaleString()}`,
      tone: 'danger',
      actionLabel: 'Check Budget',
    })),
  ];

  const feedCampaigns = feedQuery.data?.data || data?.myAssignedProjects || [];

  const overdueTotal = data?.overdueCount ?? 0;
  const cards = [
    {
      key: 'active',
      label: 'Active Campaigns',
      value: data?.activeCount ?? 0,
      trend: trends.totalRecords,
      subtext: `${data?.totalRecords ?? 0} total in agency`,
      to: '/records',
      icon: FolderKanban,
      color: 'var(--primary)',
      bg: 'var(--primary-soft)',
    },
    {
      key: 'live',
      label: 'Live Now',
      value: data?.liveCount ?? 0,
      trend: trends.inProgress,
      subtext: 'Currently running in market',
      to: '/records?status=Live',
      icon: Radio,
      color: 'var(--accent)',
      bg: 'var(--accent-soft)',
    },
    {
      key: 'overdue',
      label: 'Overdue',
      value: overdueTotal,
      trend: trends.overdue,
      invertGood: true,
      subtext: overdueTotal > 0 ? 'Needs immediate focus' : 'All launches on schedule',
      highlight: overdueTotal > 0,
      to: '/records?quickFilter=overdue',
      icon: AlertTriangle,
      color: overdueTotal > 0 ? 'var(--danger)' : 'var(--muted)',
      bg: overdueTotal > 0 ? 'var(--danger-soft)' : 'var(--surface-2)',
    },
    {
      key: 'budget',
      label: 'Budget Used %',
      value: data?.budgetUsedPercentage ?? 0,
      suffix: '%',
      trend: trends.completed,
      subtext: `$${(data?.totalSpent || 0).toLocaleString()} / $${(data?.totalBudget || 0).toLocaleString()}`,
      to: '/reports',
      icon: DollarSign,
      color: (data?.budgetUsedPercentage ?? 0) > 100 ? 'var(--danger)' : 'var(--success)',
      bg: (data?.budgetUsedPercentage ?? 0) > 100 ? 'var(--danger-soft)' : 'var(--success-soft)',
    },
  ];

  const onboarding = data?.onboarding;
  const onboardingItems = [
    { key: 'createdFirstProject', done: onboarding?.createdFirstProject, label: 'Launch first campaign', to: '/records/new' },
    { key: 'invitedTeammate', done: onboarding?.invitedTeammate, label: 'Invite agency teammate', to: isAdmin ? '/team' : '/records' },
    { key: 'assignedProject', done: onboarding?.assignedProject, label: 'Assign a campaign owner', to: '/records' },
    { key: 'completedProject', done: onboarding?.completedProject, label: 'Complete a campaign', to: '/records' },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting + Date Range Selector */}
      <div
        className="card-luxury relative flex flex-col justify-between gap-4 overflow-hidden rounded-[20px] border p-6 sm:flex-row sm:items-center sm:p-7"
        style={{
          backgroundColor: 'var(--surface-glass)',
          borderColor: 'var(--border-luxury)',
        }}
      >
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5"
          style={{ background: 'var(--brand-gradient)' }}
        />
        <div className="pl-2">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-text)' }}>
            {todayLabel} · {data?.tenant?.name || tenant?.name}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {getGreeting()}, {greetingName}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {attentionBanners.length} campaign{attentionBanners.length === 1 ? '' : 's'} need attention today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border p-1"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            aria-label="Chart date range"
          >
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className="min-h-[34px] rounded-full px-3.5 py-1 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: days === d ? 'var(--brand)' : 'transparent',
                  color: days === d ? 'var(--on-brand)' : 'var(--muted)',
                }}
              >
                {d}d
              </button>
            ))}
          </div>

          <Link
            to="/records"
            className="btn-micro group inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold hover:bg-[var(--surface-2)]"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text-strong)' }}
          >
            All Campaigns
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      {/* What's on your mind? — Circular Channel Icons */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-strong)' }}>
            What&apos;s on your mind?
          </h2>
          {selectedChannel && (
            <button
              type="button"
              onClick={() => setSelectedChannel('')}
              className="text-xs font-bold hover:underline"
              style={{ color: 'var(--brand)' }}
            >
              Clear channel ({selectedChannel})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {CAMPAIGN_CHANNELS.map((ch) => {
            const Icon = CHANNEL_ICONS[ch] || Sparkles;
            const active = selectedChannel === ch;
            const count = byChannel[ch] || 0;
            const chColor = CHANNEL_COLORS[ch] || 'var(--brand)';
            return (
              <button
                key={ch}
                type="button"
                onClick={() => setSelectedChannel((prev) => (prev === ch ? '' : ch))}
                className="card-luxury card-interactive group flex flex-col items-center justify-center gap-2.5 rounded-2xl border p-4 text-center focus:outline-none"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'var(--surface-glass)',
                  borderColor: active ? 'var(--brand)' : 'var(--border-luxury)',
                }}
              >
                <span
                  className="relative flex h-12 w-12 items-center justify-center rounded-2xl border transition-all duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                  style={{
                    background: active ? CHANNEL_GRADIENTS[ch] : 'var(--surface-2)',
                    borderColor: active ? 'var(--brand)' : 'var(--border-luxury)',
                    color: active ? '#FFFFFF' : chColor,
                    boxShadow: active
                      ? `0 10px 22px -8px ${chColor}88`
                      : `0 6px 16px -6px ${chColor}44`,
                  }}
                >
                  <Icon className="h-5 w-5" />
                  <span
                    className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-[22px] items-center justify-center rounded-full border px-1.5 text-[10px] font-extrabold shadow-sm"
                    style={{
                      backgroundColor: active ? 'var(--text-strong)' : 'var(--surface)',
                      borderColor: 'var(--border-luxury)',
                      color: active ? 'var(--surface)' : 'var(--text-strong)',
                    }}
                  >
                    {count}
                  </span>
                </span>
                <span
                  className="text-xs font-bold tracking-tight"
                  style={{ color: active ? 'var(--brand-text)' : 'var(--text-strong)' }}
                >
                  {ch}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Needs Attention Banner Carousel */}
      {attentionBanners.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-strong)' }}>
              Needs attention
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(attentionRef, -1)}
                aria-label="Scroll attention carousel left"
                className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(attentionRef, 1)}
                aria-label="Scroll attention carousel right"
                className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={attentionRef} className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1">
            {attentionBanners.map((item) => (
              <Link
                key={item.id}
                to={`/records/${item.campaignId}`}
                className="card-interactive flex w-[280px] shrink-0 snap-start items-center justify-between gap-3 rounded-2xl border p-4 shadow-card sm:w-[310px]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: item.tone === 'danger' ? 'var(--danger)' : 'var(--warning)',
                }}
              >
                <div className="min-w-0">
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                    style={{
                      backgroundColor: item.tone === 'danger' ? 'var(--danger-soft)' : 'var(--warning-soft)',
                      color: item.tone === 'danger' ? 'var(--danger)' : 'var(--warning)',
                    }}
                  >
                    {item.badge}
                  </span>
                  <p className="mt-1.5 truncate font-display text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                    {item.title}
                  </p>
                  <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
                    {item.subtitle}
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold"
                  style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand)' }}
                >
                  {item.actionLabel}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Team Online Story-Style Avatar Rings */}
      {activeTeam.length > 0 && (
        <div
          className="card-luxury rounded-[20px] border px-6 py-4"
          style={{ backgroundColor: 'var(--surface-glass)', borderColor: 'var(--border-luxury)' }}
        >
          <div className="flex items-center gap-4 overflow-x-auto pb-1">
            <span className="shrink-0 text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Team Online ({mergedOnline.size})
            </span>
            {activeTeam.map((member) => {
              const isOnline = mergedOnline.has(String(member._id));
              return (
                <div key={member._id} className="flex shrink-0 items-center gap-2">
                  <div
                    className="rounded-full p-[2.5px] transition-transform hover:scale-105"
                    style={{
                      background: isOnline ? 'var(--brand-gradient)' : 'var(--border)',
                    }}
                  >
                    <div className="rounded-full p-0.5" style={{ backgroundColor: 'var(--surface)' }}>
                      <Avatar name={member.name} avatarUrl={member.avatarUrl} size="sm" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="max-w-[96px] truncate text-xs font-bold">{member.name}</p>
                    <p className="text-[10px] font-semibold" style={{ color: isOnline ? 'var(--success)' : 'var(--muted)' }}>
                      {isOnline ? 'Online' : 'Offline'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Onboarding Checklist */}
      {onboarding && !onboarding.isComplete && (
        <div className="card-luxury rounded-[20px] border p-6 sm:p-7" style={{ backgroundColor: 'var(--surface-glass)', borderColor: 'var(--border-luxury)' }}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: 'var(--brand-gradient)' }}>
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Agency Setup Checklist</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {onboarding.completedSteps} of {onboarding.totalSteps} steps completed
                </p>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full sm:w-48" style={{ backgroundColor: 'var(--surface-2)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${(onboarding.completedSteps / onboarding.totalSteps) * 100}%`, background: 'var(--brand-gradient)' }}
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
                {step.done ? <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--success)' }} /> : <Circle className="h-5 w-5 shrink-0" style={{ color: 'var(--muted)' }} />}
                <span className={step.done ? 'line-through' : ''}>{step.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 4 KPI Cards with Sparkline */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setSelectedKpi(card)}
              className="card-interactive group rounded-[20px] border p-5 text-left shadow-card focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: card.highlight ? 'var(--danger)' : 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  {card.label}
                </span>
                <div className="rounded-xl p-2" style={{ backgroundColor: card.bg, color: card.color }}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <p className="font-display text-3xl font-extrabold tracking-tight tabular-nums" style={{ color: card.highlight ? 'var(--danger)' : 'var(--text-strong)' }}>
                  <AnimatedNumber value={card.value} suffix={card.suffix || ''} />
                </p>
                <TrendBadge trend={card.trend} invertGood={card.invertGood} />
              </div>
              {sparkData.length > 0 && (
                <div className="mt-2 h-8 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sparkData}>
                      <Area type="monotone" dataKey="created" stroke={card.color} strokeWidth={1.8} fill={card.bg} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                {card.subtext}
              </p>
            </button>
          );
        })}
      </div>

      {/* Your Campaigns Horizontal Carousel + Filter Chip Row */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-strong)' }}>
              Your campaigns
            </h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {selectedChannel ? `Filtered by ${selectedChannel}` : 'Live workspace campaigns'} · Swipe horizontally
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollRow(campaignsRef, -1)}
              aria-label="Scroll campaigns left"
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(campaignsRef, 1)}
              aria-label="Scroll campaigns right"
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link to="/records" className="ml-1 text-xs font-bold hover:underline" style={{ color: 'var(--brand-text)' }}>
              View all
            </Link>
          </div>
        </div>

        {/* Filter Chip Row */}
        <div className="no-scrollbar flex flex-wrap items-center gap-2">
          <select
            aria-label="Sort campaigns"
            value={sortChip}
            onChange={(e) => setSortChip(e.target.value)}
            className="min-h-[36px] rounded-full border px-3.5 text-xs font-bold focus:outline-none"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <option value="createdAt">Sort: Newest</option>
            <option value="dueDate">Sort: Due Date</option>
            <option value="budget">Sort: Budget</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusChip}
            onChange={(e) => setStatusChip(e.target.value)}
            className="min-h-[36px] rounded-full border px-3.5 text-xs font-bold focus:outline-none"
            style={{
              backgroundColor: statusChip ? 'var(--brand)' : 'var(--surface)',
              borderColor: statusChip ? 'var(--brand)' : 'var(--border)',
              color: statusChip ? 'var(--on-brand)' : 'var(--text)',
            }}
          >
            <option value="">Status: All</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s} style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityChip}
            onChange={(e) => setPriorityChip(e.target.value)}
            className="min-h-[36px] rounded-full border px-3.5 text-xs font-bold focus:outline-none"
            style={{
              backgroundColor: priorityChip ? 'var(--brand)' : 'var(--surface)',
              borderColor: priorityChip ? 'var(--brand)' : 'var(--border)',
              color: priorityChip ? 'var(--on-brand)' : 'var(--text)',
            }}
          >
            <option value="">Priority: All</option>
            {PROJECT_PRIORITIES.map((p) => (
              <option key={p} value={p} style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}>
                {p}
              </option>
            ))}
          </select>

          {[
            { key: 'due_week', label: 'Due this week' },
            { key: 'my_projects', label: 'My campaigns' },
            { key: 'over_budget', label: 'Over budget' },
          ].map((chip) => {
            const active = quickChip === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setQuickChip((prev) => (prev === chip.key ? '' : chip.key))}
                className="min-h-[36px] rounded-full border px-4 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--surface)',
                  borderColor: active ? 'var(--brand)' : 'var(--border)',
                  color: active ? 'var(--on-brand)' : 'var(--text)',
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {!feedCampaigns.length ? (
          <div className="rounded-2xl border border-dashed p-8 text-center" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}>
            <EmptyProjectsIllustration className="mx-auto h-16 w-16" />
            <p className="mt-2 text-sm font-semibold">No matching campaigns yet</p>
            <Link
              to="/records/new"
              className="mt-3 inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-bold"
              style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
            >
              Launch a Campaign
            </Link>
          </div>
        ) : (
          <div ref={campaignsRef} className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
            {feedCampaigns.map((camp, idx) => (
              <CampaignCard key={camp._id} campaign={camp} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* Recharts Visualizations */}
      <DashboardCharts
        data={data}
        chartTokens={chartTokens}
        statusChartData={statusChartData}
        channelChartData={channelChartData}
        budgetChartData={budgetChartData}
        hasStatusData={hasStatusData}
        hasChannelData={hasChannelData}
        has30dData={has30dData}
        days={days}
      />

      {/* Actionable Panels: Needs Attention & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Needs Attention (Overdue + Due 48h + Over Budget) */}
        <div className="card-elevated rounded-[20px] border p-6 shadow-card" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="mb-4 flex items-center justify-between border-b pb-3.5" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Needs Attention</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Overdue, due within 48h, or over budget
                </p>
              </div>
            </div>
            <Link to="/records?quickFilter=overdue" className="link-underline text-xs font-bold" style={{ color: 'var(--accent)' }}>
              View overdue
            </Link>
          </div>

          <div className="space-y-2.5">
            {(data?.overdueProjects || []).slice(0, 3).map((c) => (
              <Link key={`od-${c._id}`} to={`/records/${c._id}`} className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-hover)]" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{c.title}</p>
                  <p className="text-xs" style={{ color: 'var(--danger)' }}>{c.daysLate}d overdue · {c.channel}</p>
                </div>
                <PriorityBadge priority={c.priority} />
              </Link>
            ))}

            {(data?.due48hCampaigns || []).slice(0, 2).map((c) => (
              <Link key={`48-${c._id}`} to={`/records/${c._id}`} className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-hover)]" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{c.title}</p>
                  <p className="text-xs" style={{ color: 'var(--warning)' }}>Due within 48h · {formatDate(c.dueDate)}</p>
                </div>
                <ChannelBadge channel={c.channel || 'Instagram'} />
              </Link>
            ))}

            {(data?.overBudgetCampaigns || []).slice(0, 2).map((c) => (
              <Link key={`ob-${c._id}`} to={`/records/${c._id}`} className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-hover)]" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{c.title}</p>
                  <p className="text-xs" style={{ color: 'var(--danger)' }}>
                    Over budget: ${c.spent.toLocaleString()} / ${c.budget.toLocaleString()}
                  </p>
                </div>
                <ChannelBadge channel={c.channel || 'Instagram'} />
              </Link>
            ))}

            {!(data?.overdueProjects?.length || data?.due48hCampaigns?.length || data?.overBudgetCampaigns?.length) && (
              <div className="rounded-xl border border-dashed p-6 text-center" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}>
                <p className="text-sm font-semibold">All campaigns are healthy</p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  Zero overdue, urgent, or over-budget campaigns.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card-elevated rounded-[20px] border p-6 shadow-card" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="mb-4 flex items-center justify-between border-b pb-3.5" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                <ActivityIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Recent Activity</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Live agency timeline
                </p>
              </div>
            </div>
            <Link to="/activity" className="link-underline text-xs font-bold" style={{ color: 'var(--accent)' }}>
              View all
            </Link>
          </div>

          {!data?.recentActivities?.length ? (
            <div className="rounded-xl border border-dashed p-6 text-center" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-strong)' }}>
              <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                Activity appears here as your team updates campaigns, deliverables, and comments.
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {data.recentActivities.slice(0, 7).map((item) => {
                const meta = ACTION_TOKEN_MAP[item.action] || ACTION_TOKEN_MAP.updated;
                const actorName = item.userId?.name || 'Team member';
                return (
                  <div key={item._id} className="flex items-start justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Avatar name={actorName} avatarUrl={item.userId?.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold">{actorName}</span>
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: meta.bg, color: meta.color }}>
                            {meta.text}
                          </span>
                          {item.projectId ? (
                            <Link to={`/records/${item.projectId}`} className="link-underline truncate text-xs font-bold" style={{ color: 'var(--primary)' }}>
                              {item.projectTitle}
                            </Link>
                          ) : (
                            <span className="truncate text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                              {item.projectTitle}
                            </span>
                          )}
                        </div>
                        {item.details && (
                          <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--muted)' }}>
                            {item.details}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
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

      {/* KPI Quick-View Pop-up Modal */}
      {selectedKpi && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 backdrop-blur-md sm:items-center sm:p-4"
          style={{ backgroundColor: 'var(--overlay)' }}
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedKpi(null)}
        >
          <div
            className="modal-panel w-full max-w-md rounded-t-2xl border p-6 sm:rounded-2xl"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--primary)' }}>
                  Campaign Metric Breakdown
                </p>
                <h3 className="mt-0.5 font-display text-xl font-extrabold">
                  {selectedKpi.label}: {selectedKpi.value}{selectedKpi.suffix || ''}
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>{selectedKpi.subtext}</p>
              </div>
              <button type="button" onClick={() => setSelectedKpi(null)} className="min-h-[40px] min-w-[40px] rounded-xl p-2 hover:bg-[var(--surface-2)]" style={{ color: 'var(--muted)' }} aria-label="Close popup">
                <X className="mx-auto h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              {PROJECT_STATUSES.map((st) => (
                <div key={st} className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--muted)' }}>{st}</span>
                  <span className="font-display font-bold">{byStatus[st] || 0}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedKpi(null)} className="btn-micro min-h-[40px] rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-[var(--surface-2)]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}>
                Close
              </button>
              <Link to={selectedKpi.to} onClick={() => setSelectedKpi(null)} className="btn-micro inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white" style={{ backgroundColor: 'var(--primary)' }}>
                Open Campaigns
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
