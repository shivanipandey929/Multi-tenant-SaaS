const mongoose = require('mongoose');
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { getTenant, listTenantMembers } = require('../integration/tenant.adapter');
const { PROJECT_STATUSES, PROJECT_PRIORITIES, CAMPAIGN_CHANNELS } = require('../constants/project');
const { getOnlineUserIds } = require('../realtime/socketServer');
const { listActivityQuerySchema, isValidObjectId } = require('../validation/recordSchemas');
const { AppError } = require('../utils/errors');

function computeTrend(current, previous) {
  if (previous === 0 && current === 0) {
    return { current, previous, deltaPercent: 0, direction: 'flat' };
  }
  if (previous === 0) {
    return { current, previous, deltaPercent: 100, direction: 'up' };
  }
  const deltaPercent = Math.round(((current - previous) / previous) * 100);
  const direction = deltaPercent > 0 ? 'up' : deltaPercent < 0 ? 'down' : 'flat';
  return { current, previous, deltaPercent: Math.abs(deltaPercent), direction };
}

function toDayKey(date) {
  return date.toISOString().slice(0, 10);
}

async function computeTrendsAndSeries(tenantId, days = 30) {
  const safeDays = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const sevenDaysAhead = new Date(startOfToday);
  sevenDaysAhead.setDate(sevenDaysAhead.getDate() + 7);
  sevenDaysAhead.setHours(23, 59, 59, 999);

  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const fourteenDaysAgo = new Date(now);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

  const rangeStart = new Date(startOfToday);
  rangeStart.setDate(rangeStart.getDate() - (safeDays - 1));

  const activeScope = { tenantId, isArchived: { $ne: true } };

  const [
    overdueCount,
    dueSoonCount,
    createdLast7,
    createdPrev7,
    completedLast7,
    completedPrev7,
    inProgressLast7,
    inProgressPrev7,
    overduePrev7,
    duePrev7,
    created30Agg,
    completed30Agg,
  ] = await Promise.all([
    Project.countDocuments({
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null, $lt: startOfToday },
    }),
    Project.countDocuments({
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $gte: startOfToday, $lte: sevenDaysAhead },
    }),
    Project.countDocuments({ ...activeScope, createdAt: { $gte: sevenDaysAgo } }),
    Project.countDocuments({ ...activeScope, createdAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo } }),
    Project.countDocuments({
      ...activeScope,
      status: 'Completed',
      completedAt: { $gte: sevenDaysAgo },
    }),
    Project.countDocuments({
      ...activeScope,
      status: 'Completed',
      completedAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo },
    }),
    Project.countDocuments({
      ...activeScope,
      status: 'In Progress',
      updatedAt: { $gte: sevenDaysAgo },
    }),
    Project.countDocuments({
      ...activeScope,
      status: 'In Progress',
      updatedAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo },
    }),
    Project.countDocuments({
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null, $lt: sevenDaysAgo },
    }),
    Project.countDocuments({
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $gte: sevenDaysAgo, $lt: startOfToday },
    }),
    Project.aggregate([
      { $match: { isArchived: { $ne: true }, createdAt: { $gte: rangeStart } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Project.aggregate([
      {
        $match: {
          isArchived: { $ne: true },
          status: 'Completed',
          completedAt: { $gte: rangeStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const createdMap = new Map(created30Agg.map((r) => [r._id, r.count]));
  const completedMap = new Map(completed30Agg.map((r) => [r._id, r.count]));
  const createdVsCompleted30d = [];
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - i);
    const key = toDayKey(d);
    createdVsCompleted30d.push({
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      created: createdMap.get(key) || 0,
      completed: completedMap.get(key) || 0,
    });
  }

  return {
    createdVsCompleted30d,
    trends: {
      totalRecords: computeTrend(createdLast7, createdPrev7),
      inProgress: computeTrend(inProgressLast7, inProgressPrev7),
      completed: computeTrend(completedLast7, completedPrev7),
      overdue: computeTrend(overdueCount, overduePrev7),
      dueSoon: computeTrend(dueSoonCount, duePrev7),
    },
  };
}

async function computeMemberWorkload(tenantId) {
  const [teamMembers, memberWorkloadAgg] = await Promise.all([
    listTenantMembers(tenantId),
    Project.aggregate([
      { $match: { isArchived: { $ne: true }, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          active: { $sum: { $cond: [{ $ne: ['$status', 'Completed'] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
    ]),
  ]);

  const workloadLookup = new Map(memberWorkloadAgg.map((w) => [String(w._id), w]));
  return teamMembers.map((m) => {
    const stats = workloadLookup.get(String(m._id)) || { active: 0, completed: 0, total: 0 };
    return {
      userId: m._id,
      name: m.name,
      avatarUrl: m.avatarUrl || null,
      active: stats.active,
      completed: stats.completed,
      total: stats.total,
    };
  });
}

async function getWorkspaceSummary(req, res, next) {
  try {
    const tenantId = req.user.tenantId;
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const sevenDaysAhead = new Date(startOfToday);
    sevenDaysAhead.setDate(sevenDaysAhead.getDate() + 7);
    sevenDaysAhead.setHours(23, 59, 59, 999);

    const twoDaysAhead = new Date(startOfToday);
    twoDaysAhead.setDate(twoDaysAhead.getDate() + 2);
    twoDaysAhead.setHours(23, 59, 59, 999);

    const heatmapEnd = new Date(startOfToday);
    heatmapEnd.setDate(heatmapEnd.getDate() + 34);
    heatmapEnd.setHours(23, 59, 59, 999);

    const activeScope = { tenantId, isArchived: { $ne: true } };

    const overdueFilter = {
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null, $lt: startOfToday },
    };

    const dueSoonFilter = {
      ...activeScope,
      status: { $ne: 'Completed' },
      dueDate: { $gte: startOfToday, $lte: sevenDaysAhead },
    };

    const [
      tenant,
      totalRecords,
      statusGroups,
      priorityGroups,
      channelGroups,
      budgetAgg,
      topBudgetCampaigns,
      overBudgetCampaigns,
      due48hCampaigns,
      heatmapCampaigns,
      upcomingTimeline,
      overdueCount,
      overdueProjectsRaw,
      dueSoonCount,
      dueSoonProjects,
      recentActivities,
      myAssignedProjects,
      assignedProjectsCount,
      teamMembers,
      trendsData,
      memberWorkload,
    ] = await Promise.all([
      getTenant(tenantId),
      Project.countDocuments(activeScope),
      Project.aggregate([
        { $match: { isArchived: { $ne: true } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Project.aggregate([
        { $match: { isArchived: { $ne: true } } },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Project.aggregate([
        { $match: { isArchived: { $ne: true } } },
        { $group: { _id: '$channel', count: { $sum: 1 }, budget: { $sum: '$budget' }, spent: { $sum: '$spent' } } },
      ]),
      Project.aggregate([
        { $match: { isArchived: { $ne: true } } },
        {
          $group: {
            _id: null,
            totalBudget: { $sum: '$budget' },
            totalSpent: { $sum: '$spent' },
          },
        },
      ]),
      Project.find({ ...activeScope, budget: { $gt: 0 } })
        .sort({ budget: -1 })
        .limit(5)
        .select('title clientName channel budget spent status')
        .lean(),
      Project.find({
        ...activeScope,
        $expr: { $and: [{ $gt: ['$budget', 0] }, { $gt: ['$spent', '$budget'] }] },
      })
        .sort({ updatedAt: -1 })
        .limit(6)
        .select('title clientName channel budget spent status dueDate')
        .lean(),
      Project.find({
        ...activeScope,
        status: { $ne: 'Completed' },
        dueDate: { $gte: startOfToday, $lte: twoDaysAhead },
      })
        .sort({ dueDate: 1 })
        .limit(6)
        .populate('assignedTo', 'name avatarUrl')
        .lean(),
      Project.find({
        ...activeScope,
        dueDate: { $gte: startOfToday, $lte: heatmapEnd },
      })
        .select('dueDate status')
        .lean(),
      Project.find({
        ...activeScope,
        $or: [{ startDate: { $ne: null } }, { dueDate: { $ne: null } }],
      })
        .sort({ dueDate: 1, startDate: 1 })
        .limit(8)
        .select('title clientName channel status progress startDate dueDate')
        .lean(),
      Project.countDocuments(overdueFilter),
      Project.find(overdueFilter)
        .sort({ dueDate: 1 })
        .limit(6)
        .populate('assignedTo', 'name email role avatarUrl')
        .lean(),
      Project.countDocuments(dueSoonFilter),
      Project.find(dueSoonFilter)
        .sort({ dueDate: 1 })
        .limit(6)
        .populate('assignedTo', 'name email role avatarUrl')
        .lean(),
      Activity.find({ tenantId })
        .sort({ timestamp: -1 })
        .limit(12)
        .populate('userId', 'name role avatarUrl')
        .lean(),
      Project.find({
        ...activeScope,
        assignedTo: req.user.userId,
      })
        .sort({ dueDate: 1, updatedAt: -1 })
        .limit(6)
        .populate('createdBy', 'name')
        .lean(),
      Project.countDocuments({ ...activeScope, assignedTo: { $ne: null } }),
      listTenantMembers(tenantId),
      computeTrendsAndSeries(tenantId, days),
      computeMemberWorkload(tenantId),
    ]);

    if (!tenant) {
      throw new AppError(404, 'Organization workspace not found', 'NOT_FOUND');
    }

    const byStatus = PROJECT_STATUSES.reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {});
    statusGroups.forEach((group) => {
      if (Object.prototype.hasOwnProperty.call(byStatus, group._id)) {
        byStatus[group._id] = group.count;
      }
    });

    const byPriority = PROJECT_PRIORITIES.reduce((acc, priority) => {
      acc[priority] = 0;
      return acc;
    }, {});
    priorityGroups.forEach((group) => {
      if (Object.prototype.hasOwnProperty.call(byPriority, group._id)) {
        byPriority[group._id] = group.count;
      }
    });

    const byChannel = CAMPAIGN_CHANNELS.reduce((acc, ch) => {
      acc[ch] = 0;
      return acc;
    }, {});
    channelGroups.forEach((group) => {
      if (Object.prototype.hasOwnProperty.call(byChannel, group._id)) {
        byChannel[group._id] = group.count;
      }
    });

    const totalBudget = budgetAgg[0]?.totalBudget || 0;
    const totalSpent = budgetAgg[0]?.totalSpent || 0;
    const budgetUsedPercentage =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

    const heatmapCounts = new Map();
    heatmapCampaigns.forEach((c) => {
      if (c.dueDate) {
        const key = toDayKey(new Date(c.dueDate));
        heatmapCounts.set(key, (heatmapCounts.get(key) || 0) + 1);
      }
    });
    const deadlineHeatmap = [];
    for (let i = 0; i < 35; i += 1) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() + i);
      const key = toDayKey(d);
      deadlineHeatmap.push({
        date: key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        weekday: d.getDay(),
        count: heatmapCounts.get(key) || 0,
      });
    }

    const completedCount = byStatus.Completed || 0;
    const activeCount = totalRecords - completedCount;
    const liveCount = byStatus.Live || 0;
    const completionPercentage =
      totalRecords > 0 ? Math.round((completedCount / totalRecords) * 100) : 0;

    const overdueProjects = overdueProjectsRaw.map((proj) => {
      const due = new Date(proj.dueDate);
      const diffDays = Math.max(1, Math.ceil((startOfToday.getTime() - due.getTime()) / 86400000));
      return { ...proj, daysLate: diffDays };
    });

    const onboardingSteps = {
      createdFirstProject: totalRecords > 0,
      invitedTeammate: teamMembers.length > 1,
      assignedProject: assignedProjectsCount > 0,
      completedProject: completedCount > 0,
    };
    const completedStepsCount = Object.values(onboardingSteps).filter(Boolean).length;

    return res.json({
      data: {
        tenant,
        totalRecords,
        activeCount,
        liveCount,
        inProgressCount: byStatus['In Progress'] || 0,
        completedCount,
        completionPercentage,
        byStatus,
        byPriority,
        byChannel,
        totalBudget,
        totalSpent,
        budgetUsedPercentage,
        topBudgetCampaigns,
        overBudgetCampaigns,
        due48hCampaigns,
        deadlineHeatmap,
        upcomingTimeline,
        onlineUserIds: getOnlineUserIds(tenantId),
        teamMembers,
        overdueCount,
        overdueProjects,
        dueSoonCount,
        dueSoonProjects,
        recentActivities,
        myAssignedProjects,
        createdVsCompleted30d: trendsData.createdVsCompleted30d,
        memberWorkload,
        trends: trendsData.trends,
        days,
        onboarding: {
          ...onboardingSteps,
          completedSteps: completedStepsCount,
          totalSteps: 4,
          isComplete: completedStepsCount === 4,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getWorkspaceTrends(req, res, next) {
  try {
    const data = await computeTrendsAndSeries(req.user.tenantId);
    return res.json({ data });
  } catch (err) {
    return next(err);
  }
}

async function getWorkspaceWorkload(req, res, next) {
  try {
    const data = await computeMemberWorkload(req.user.tenantId);
    return res.json({ data });
  } catch (err) {
    return next(err);
  }
}

async function getMyWork(req, res, next) {
  try {
    const tenantId = req.user.tenantId;
    const userId = req.user.userId;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [projects, tasks] = await Promise.all([
      Project.find({
        tenantId,
        isArchived: { $ne: true },
        assignedTo: userId,
      })
        .sort({ dueDate: 1, updatedAt: -1 })
        .populate('createdBy', 'name')
        .lean(),
      Task.find({
        tenantId,
        assignedTo: userId,
      })
        .sort({ completed: 1, createdAt: -1 })
        .populate('projectId', 'title status priority dueDate isArchived')
        .lean(),
    ]);

    const activeTasks = tasks.filter((t) => t.projectId && !t.projectId.isArchived);

    const groups = {
      overdue: [],
      dueToday: [],
      upcoming: [],
      noDueDate: [],
    };

    projects.forEach((p) => {
      if (!p.dueDate) {
        groups.noDueDate.push(p);
        return;
      }
      const due = new Date(p.dueDate);
      if (p.status !== 'Completed' && due < startOfToday) {
        groups.overdue.push(p);
      } else if (due >= startOfToday && due <= endOfToday) {
        groups.dueToday.push(p);
      } else {
        groups.upcoming.push(p);
      }
    });

    return res.json({
      data: {
        projects,
        groupedProjects: groups,
        tasks: activeTasks,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getWorkspaceActivity(req, res, next) {
  try {
    const query = listActivityQuerySchema.parse(req.query);
    const tenantId = req.user.tenantId;
    const filter = { tenantId };

    if (query.userId) {
      if (!isValidObjectId(query.userId)) {
        throw new AppError(400, 'Invalid user filter', 'INVALID_FILTER');
      }
      filter.userId = new mongoose.Types.ObjectId(query.userId);
    }
    if (query.action) {
      filter.action = query.action;
    }
    if (query.from || query.to) {
      filter.timestamp = {};
      if (query.from) filter.timestamp.$gte = query.from;
      if (query.to) {
        const end = new Date(query.to);
        end.setHours(23, 59, 59, 999);
        filter.timestamp.$lte = end;
      }
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      Activity.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(query.limit)
        .populate('userId', 'name email role avatarUrl')
        .lean(),
      Activity.countDocuments(filter),
    ]);

    return res.json({
      data: items,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getWorkspaceMembers(req, res, next) {
  try {
    const members = await listTenantMembers(req.user.tenantId);
    return res.json({ data: members });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getWorkspaceSummary,
  getWorkspaceTrends,
  getWorkspaceWorkload,
  getMyWork,
  getWorkspaceActivity,
  getWorkspaceMembers,
};
