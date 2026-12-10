const env = require('../config/env');
const Tenant = require('../models/Tenant');
const Project = require('../models/Project');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { PROJECT_STATUSES } = require('../constants/project');
const { AppError } = require('../utils/errors');

function requireInternalServiceKey(req, res, next) {
  const key = req.headers['x-service-api-key'];
  if (!key || key !== env.internalApiKey) {
    return next(new AppError(401, 'Valid x-service-api-key header is required', 'INVALID_SERVICE_KEY'));
  }
  return next();
}

/**
 * Module 4 (Analytics) read-only internal endpoint.
 * Returns per-tenant aggregate counts ONLY; never exposes project/task/comment contents.
 */
async function getInternalTenantMetrics(req, res, next) {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [tenants, statusAgg, overdueAgg, memberAgg, activityAgg] = await Promise.all([
      Tenant.find({}).select('_id name slug status isActive createdAt').sort({ createdAt: 1 }).lean(),
      Project.aggregate(
        [
          { $match: { isArchived: { $ne: true } } },
          {
            $group: {
              _id: { tenantId: '$tenantId', status: '$status' },
              count: { $sum: 1 },
            },
          },
        ],
        { skipTenantCheck: true }
      ),
      Project.aggregate(
        [
          {
            $match: {
              isArchived: { $ne: true },
              status: { $ne: 'Completed' },
              dueDate: { $ne: null, $lt: startOfToday },
            },
          },
          { $group: { _id: '$tenantId', count: { $sum: 1 } } },
        ],
        { skipTenantCheck: true }
      ),
      User.aggregate(
        [
          { $match: { isActive: true } },
          { $group: { _id: '$tenantId', count: { $sum: 1 } } },
        ],
        { skipTenantCheck: true }
      ),
      Activity.aggregate(
        [{ $group: { _id: '$tenantId', lastActivityAt: { $max: '$timestamp' } } }],
        { skipTenantCheck: true }
      ),
    ]);

    const statusByTenant = new Map();
    statusAgg.forEach((row) => {
      const tid = String(row._id.tenantId);
      if (!statusByTenant.has(tid)) {
        statusByTenant.set(
          tid,
          PROJECT_STATUSES.reduce((acc, s) => ({ ...acc, [s]: 0 }), {})
        );
      }
      const map = statusByTenant.get(tid);
      if (Object.prototype.hasOwnProperty.call(map, row._id.status)) {
        map[row._id.status] = row.count;
      }
    });

    const overdueMap = new Map(overdueAgg.map((r) => [String(r._id), r.count]));
    const memberMap = new Map(memberAgg.map((r) => [String(r._id), r.count]));
    const activityMap = new Map(activityAgg.map((r) => [String(r._id), r.lastActivityAt]));

    const metrics = tenants.map((t) => {
      const tid = String(t._id);
      const projectsByStatus =
        statusByTenant.get(tid) ||
        PROJECT_STATUSES.reduce((acc, s) => ({ ...acc, [s]: 0 }), {});
      const totalActiveProjects = Object.values(projectsByStatus).reduce((a, b) => a + b, 0);

      return {
        tenantId: t._id,
        tenantName: t.name,
        slug: t.slug,
        status: t.status || (t.isActive === false ? 'suspended' : 'active'),
        totalActiveProjects,
        projectsByStatus,
        overdueCount: overdueMap.get(tid) || 0,
        activeMembersCount: memberMap.get(tid) || 0,
        lastActivityAt: activityMap.get(tid) || null,
      };
    });

    return res.json({ data: metrics });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireInternalServiceKey,
  getInternalTenantMetrics,
};
