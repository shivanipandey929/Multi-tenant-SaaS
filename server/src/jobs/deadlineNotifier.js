const cron = require('node-cron');
const Project = require('../models/Project');
const Tenant = require('../models/Tenant');
const { runWithTenantContext } = require('../utils/tenantContextStore');
const { createNotification } = require('../utils/notificationHelper');

let scheduledTask = null;

/**
 * Sweep active tenants and create due_soon (within 48h) and overdue notifications
 * with daily dedupe keys so users are notified even before opening the bell.
 */
async function runDeadlineNotificationSweep() {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const dayStamp = now.toISOString().slice(0, 10);

  const activeTenants = await Tenant.find({
    isActive: { $ne: false },
    status: { $ne: 'suspended' },
  })
    .select('_id')
    .lean();

  for (const tenant of activeTenants) {
    const tenantId = String(tenant._id);
    await runWithTenantContext({ tenantId }, async () => {
      const dueProjects = await Project.find({
        tenantId,
        isArchived: { $ne: true },
        status: { $ne: 'Completed' },
        dueDate: { $ne: null, $lte: in48Hours },
      })
        .select('_id title dueDate assignedTo createdBy')
        .lean();

      for (const project of dueProjects) {
        const due = new Date(project.dueDate);
        const isOverdue = due < startOfToday;
        const type = isOverdue ? 'overdue' : 'due_soon';

        const recipients = new Set();
        if (project.assignedTo) recipients.add(String(project.assignedTo));
        if (project.createdBy) recipients.add(String(project.createdBy));

        for (const userId of recipients) {
          await createNotification({
            tenantId,
            userId,
            type,
            title: isOverdue ? 'Project overdue' : 'Project due within 48h',
            message: isOverdue
              ? `"${project.title}" passed its due date.`
              : `"${project.title}" is due soon.`,
            projectId: project._id,
            dedupeKey: `${type}:${project._id}:${userId}:${dayStamp}`,
          });
        }
      }
    });
  }
}

function startDeadlineCron() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('*/30 * * * *', () => {
    runDeadlineNotificationSweep().catch((err) => {
      console.error('[Cron] Deadline notification sweep failed:', err.message);
    });
  });
  return scheduledTask;
}

function stopDeadlineCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  runDeadlineNotificationSweep,
  startDeadlineCron,
  stopDeadlineCron,
};
