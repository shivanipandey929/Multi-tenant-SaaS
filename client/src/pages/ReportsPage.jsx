import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3, Clock, Download, Printer } from 'lucide-react';
import { fetchRecords, fetchWorkspaceSummary, getExportCsvUrl } from '../api/workspaceApi';
import { extractErrorMessage } from '../api/client';
import {
  PRIORITY_COLORS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  STATUS_COLORS,
} from '../constants/project';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { formatDate } from '../utils/format';
import { useChartTokens } from '../utils/useChartTokens';
import { usePageTitle } from '../utils/usePageTitle';

export function ReportsPage() {
  usePageTitle('Reports');
  const { tenant } = useAuth();
  const chartTokens = useChartTokens();

  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');

  const summaryQuery = useQuery({
    queryKey: ['workspace-summary', tenant?._id],
    queryFn: fetchWorkspaceSummary,
    enabled: Boolean(tenant?._id),
  });

  const recordsQuery = useQuery({
    queryKey: ['reports-records', tenant?._id, { status, priority, dueFrom, dueTo }],
    queryFn: () =>
      fetchRecords({
        status,
        priority,
        dueFrom,
        dueTo,
        limit: 100,
        sortBy: 'dueDate',
        sortOrder: 'asc',
      }),
    enabled: Boolean(tenant?._id),
  });

  const summary = summaryQuery.data;
  const records = recordsQuery.data?.data || [];
  const exportUrl = getExportCsvUrl({ status, priority, dueFrom, dueTo });

  const analytics = useMemo(() => {
    const now = new Date();
    let totalEstimatedHours = 0;
    let completedCount = 0;
    let overdueCount = 0;
    let progressSum = 0;

    const statusMap = Object.fromEntries(PROJECT_STATUSES.map((s) => [s, 0]));
    const priorityMap = Object.fromEntries(
      PROJECT_PRIORITIES.map((p) => [p, { count: 0, hours: 0 }])
    );

    records.forEach((r) => {
      const hrs = Number(r.estimatedHours) || 0;
      totalEstimatedHours += hrs;
      progressSum += Number(r.progress) || 0;
      if (r.status === 'Completed') completedCount += 1;
      if (r.status !== 'Completed' && r.dueDate && new Date(r.dueDate) < now) {
        overdueCount += 1;
      }
      if (Object.prototype.hasOwnProperty.call(statusMap, r.status)) {
        statusMap[r.status] += 1;
      }
      if (Object.prototype.hasOwnProperty.call(priorityMap, r.priority)) {
        priorityMap[r.priority].count += 1;
        priorityMap[r.priority].hours += hrs;
      }
    });

    const statusPie = PROJECT_STATUSES.map((name) => ({
      name,
      value: statusMap[name],
      color: STATUS_COLORS[name] || 'var(--primary)',
    })).filter((item) => item.value > 0);

    const priorityBars = PROJECT_PRIORITIES.map((name) => ({
      name,
      projects: priorityMap[name].count,
      hours: priorityMap[name].hours,
      color: PRIORITY_COLORS[name] || 'var(--primary)',
    }));

    const avgProgress = records.length > 0 ? Math.round(progressSum / records.length) : 0;
    const completionRate =
      records.length > 0 ? Math.round((completedCount / records.length) * 100) : 0;

    return {
      totalProjects: records.length,
      completedCount,
      overdueCount,
      totalEstimatedHours,
      avgProgress,
      completionRate,
      statusPie,
      priorityBars,
    };
  }, [records]);

  const fieldStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  const tooltipStyle = {
    backgroundColor: chartTokens.tooltipBg,
    border: `1px solid ${chartTokens.tooltipBorder}`,
    borderRadius: '12px',
    color: chartTokens.tooltipText,
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Live campaign completion, budget pacing, and channel breakdown for{' '}
            <span className="font-semibold" style={{ color: 'var(--text-strong)' }}>
              {tenant?.name}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-micro inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-2)]"
            style={fieldStyle}
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
          <a
            href={exportUrl}
            className="btn-micro inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-5 py-2 text-sm font-bold text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Filters */}
      <div
        className="grid grid-cols-1 gap-3 rounded-2xl border p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4 print:hidden"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <select
          aria-label="Report status filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        >
          <option value="">All Statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Report priority filter"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        >
          <option value="">All Priorities</option>
          {PROJECT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Report due date from"
          value={dueFrom}
          onChange={(e) => setDueFrom(e.target.value)}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        />

        <input
          type="date"
          aria-label="Report due date to"
          value={dueTo}
          onChange={(e) => setDueTo(e.target.value)}
          className="min-h-[42px] rounded-xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)]"
          style={fieldStyle}
        />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Filtered Projects',
            value: analytics.totalProjects,
            sub: `${summary?.totalRecords ?? analytics.totalProjects} total in workspace`,
          },
          {
            label: 'Completion Rate',
            value: `${analytics.completionRate}%`,
            sub: `${analytics.completedCount} completed · Avg progress ${analytics.avgProgress}%`,
          },
          {
            label: 'Estimated Hours',
            value: `${analytics.totalEstimatedHours}h`,
            sub: 'Total planned effort across filtered projects',
          },
          {
            label: 'Overdue Projects',
            value: analytics.overdueCount,
            sub: analytics.overdueCount > 0 ? 'Needs immediate attention' : 'All on schedule',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="card-elevated rounded-2xl border p-5 shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--muted)' }}
            >
              {kpi.label}
            </p>
            <p className="mt-2 font-display text-3xl font-extrabold">{kpi.value}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
              {kpi.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Visual Charts */}
      {records.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Status Pie Chart */}
          <div
            className="card-elevated rounded-2xl border p-5 shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h2 className="font-display text-base font-bold">Campaigns by Status</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              Live distribution of filtered campaigns across workflow stages.
            </p>
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="relative h-56 w-full">
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-2xl font-extrabold tabular-nums">
                    {analytics.totalProjects}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Total
                  </span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.statusPie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={4}
                      cornerRadius={6}
                    >
                      {analytics.statusPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {analytics.statusPie.map((entry) => {
                  const pct =
                    analytics.totalProjects > 0
                      ? Math.round((entry.value / analytics.totalProjects) * 100)
                      : 0;
                  return (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: entry.color }}
                        />
                        {entry.name}
                      </span>
                      <span style={{ color: 'var(--muted)' }}>
                        <strong style={{ color: 'var(--text-strong)' }}>{entry.value}</strong> ({pct}
                        %)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Priority & Estimated Hours Bar Chart */}
          <div
            className="card-elevated rounded-2xl border p-5 shadow-card"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h2 className="font-display text-base font-bold">
              Estimated Hours &amp; Campaigns by Priority
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              Planned effort (hours) vs campaign count for each priority tier.
            </p>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.priorityBars} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="repOrangeCoral" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FC8019" />
                      <stop offset="100%" stopColor="#FF5200" />
                    </linearGradient>
                    <linearGradient id="repTeal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#12B5A6" />
                      <stop offset="100%" stopColor="#3BA55D" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.grid} />
                  <XAxis dataKey="name" tick={{ fill: chartTokens.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: chartTokens.axis, fontSize: 12 }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="hours" name="Estimated Hours" radius={[10, 10, 0, 0]} fill="url(#repOrangeCoral)" />
                  <Bar dataKey="projects" name="Campaigns" radius={[10, 10, 0, 0]} fill="url(#repTeal)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {recordsQuery.isLoading ? (
        <div
          className="h-48 animate-pulse rounded-2xl border p-6"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        />
      ) : recordsQuery.isError ? (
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
            Unable to load report data
          </div>
          <p className="mt-1 text-sm">{extractErrorMessage(recordsQuery.error)}</p>
        </div>
      ) : records.length === 0 ? (
        <div
          className="animate-page-enter rounded-2xl border p-12 text-center shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <BarChart3 className="mx-auto h-10 w-10" style={{ color: 'var(--muted)' }} />
          <h3 className="mt-3 font-display text-lg font-bold tracking-tight">No matching campaigns</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            Adjust the report filters to include campaigns.
          </p>
        </div>
      ) : (
        <div
          className="animate-page-enter overflow-x-auto rounded-2xl border shadow-card"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                <th className="px-5 py-3.5">Campaign</th>
                <th className="px-4 py-3.5">Channel</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Priority</th>
                <th className="px-4 py-3.5">Assignee</th>
                <th className="px-4 py-3.5">Budget / Spent</th>
                <th className="px-4 py-3.5">Progress</th>
                <th className="px-5 py-3.5">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {records.map((r) => (
                <tr key={r._id} className="table-row-hover">
                  <td className="px-5 py-3.5 font-semibold">
                    <div>{r.title}</div>
                    {r.clientName ? (
                      <div className="text-xs font-normal" style={{ color: 'var(--muted)' }}>
                        {r.clientName}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    {r.channel || 'Instagram'}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <PriorityBadge priority={r.priority} />
                  </td>
                  <td className="px-4 py-3.5" style={{ color: 'var(--muted)' }}>
                    {r.assignedTo?.name || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums" style={{ color: 'var(--muted)' }}>
                    ${Number(r.spent || 0).toLocaleString()} / ${Number(r.budget || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2 w-20 overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--surface-2)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${r.progress ?? 0}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                      <span className="text-xs font-bold tabular-nums">{r.progress ?? 0}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5" style={{ color: 'var(--muted)' }}>
                    {formatDate(r.dueDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
