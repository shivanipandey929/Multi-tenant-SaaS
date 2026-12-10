const Notification = require('../models/Notification');
const Project = require('../models/Project');

/**
 * Create a notification for a tenant user, ignoring self-notifications unless forced.
 */
async function createNotification({
  tenantId,
  userId,
  actorId = null,
  type,
  title,
  message,
  projectId = null,
  dedupeKey = null,
}) {
  if (!userId) return null;
  if (actorId && String(actorId) === String(userId)) return null;

  try {
    return await Notification.create({
      tenantId,
      userId,
      actorId,
      type,
      title,
      message,
      projectId,
      dedupeKey,
    });
  } catch (err) {
    // Ignore duplicate key error when dedupeKey already exists for today
    if (err && err.code === 11000) {
      return null;
    }
    throw err;
  }
}

/**
 * Ensure due_soon (within 48 hours) and overdue notifications exist for the
 * logged-in user's assigned or created incomplete projects in the current tenant.
 */
async function syncDeadlineNotificationsForUser({ tenantId, userId }) {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const dayStamp = now.toISOString().slice(0, 10);

  const relevantProjects = await Project.find({
    tenantId,
    status: { $ne: 'Completed' },
    dueDate: { $ne: null, $lte: in48Hours },
    $or: [{ assignedTo: userId }, { createdBy: userId }],
  })
    .select('_id title dueDate')
    .lean();

  if (relevantProjects.length === 0) return;

  await Promise.all(
    relevantProjects.map((project) => {
      const due = new Date(project.dueDate);
      const isOverdue = due < startOfToday;
      const type = isOverdue ? 'overdue' : 'due_soon';
      const dedupeKey = `${type}:${project._id}:${userId}:${dayStamp}`;

      return createNotification({
        tenantId,
        userId,
        type,
        title: isOverdue ? 'Project overdue' : 'Project due within 48h',
        message: isOverdue
          ? `"${project.title}" passed its due date.`
          : `"${project.title}" is due soon.`,
        projectId: project._id,
        dedupeKey,
      });
    })
  );
}

module.exports = {
  createNotification,
  syncDeadlineNotificationsForUser,
};
