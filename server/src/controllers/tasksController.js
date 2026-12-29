const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { canModifyRecord } = require('../utils/permissions');
const { createNotification } = require('../utils/notificationHelper');
const { withTransaction } = require('../utils/transaction');
const { emitTenantEvent } = require('../realtime/socketServer');
const {
  createTaskSchema,
  updateTaskSchema,
  isValidObjectId,
} = require('../validation/recordSchemas');
const { AppError } = require('../utils/errors');

async function recalculateProjectProgress(projectId, tenantId, session = null) {
  const opts = session ? { session } : {};
  const [total, completed] = await Promise.all([
    Task.countDocuments({ projectId, tenantId }, opts),
    Task.countDocuments({ projectId, tenantId, completed: true }, opts),
  ]);

  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
  await Project.findOneAndUpdate(
    { _id: projectId, tenantId },
    { $set: { progress } },
    opts
  );

  return { progress, total, completed };
}

async function listTasks(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) throw new AppError(400, 'Invalid project ID', 'INVALID_ID');

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId }).select('_id').lean();
    if (!project) throw new AppError(404, 'Project not found', 'NOT_FOUND');

    const tasks = await Task.find({ projectId: id, tenantId })
      .sort({ createdAt: 1 })
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name')
      .lean();

    return res.json({ data: tasks });
  } catch (err) {
    return next(err);
  }
}

async function createTask(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) throw new AppError(400, 'Invalid project ID', 'INVALID_ID');

    const validated = createTaskSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) throw new AppError(404, 'Project not found', 'NOT_FOUND');

    if (!canModifyRecord(req.user, project, 'edit')) {
      throw new AppError(403, 'You do not have permission to add tasks to this project', 'FORBIDDEN');
    }

    if (validated.assignedTo) {
      const assignee = await User.findOne({
        _id: validated.assignedTo,
        tenantId,
        isActive: true,
      })
        .select('_id')
        .lean();
      if (!assignee) {
        throw new AppError(400, 'Selected assignee does not belong to this organization', 'INVALID_ASSIGNEE');
      }
    }

    const { taskId, progress } = await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [created] = await Task.create(
        [
          {
            tenantId,
            projectId: project._id,
            title: validated.title,
            assignedTo: validated.assignedTo || null,
            createdBy: req.user.userId,
          },
        ],
        opts
      );

      const stats = await recalculateProjectProgress(project._id, tenantId, session);

      await Activity.create(
        [
          {
            tenantId,
            userId: req.user.userId,
            action: 'task_added',
            projectId: project._id,
            projectTitle: project.title,
            details: `Added task "${created.title}"`,
            timestamp: new Date(),
          },
        ],
        opts
      );

      if (created.assignedTo) {
        await createNotification({
          tenantId,
          userId: created.assignedTo,
          actorId: req.user.userId,
          type: 'assigned',
          title: 'Task assigned to you',
          message: `You were assigned "${created.title}" in ${project.title}.`,
          projectId: project._id,
        });
      }

      return { taskId: created._id, progress: stats.progress };
    });

    const populated = await Task.findOne({ _id: taskId, tenantId })
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name')
      .lean();

    emitTenantEvent(tenantId, 'deliverable:created', {
      campaignId: String(project._id),
      deliverable: populated,
      progress,
      actorName: req.user.name,
      message: `${req.user.name} added deliverable "${populated.title}" to "${project.title}"`,
    });

    return res.status(201).json({
      data: populated,
      progress,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateTask(req, res, next) {
  try {
    const { id, taskId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(taskId)) {
      throw new AppError(400, 'Invalid identifier', 'INVALID_ID');
    }

    const validated = updateTaskSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) throw new AppError(404, 'Project not found', 'NOT_FOUND');

    const existingTask = await Task.findOne({ _id: taskId, projectId: id, tenantId });
    if (!existingTask) throw new AppError(404, 'Task not found', 'NOT_FOUND');

    const isTaskAssignee =
      existingTask.assignedTo && String(existingTask.assignedTo) === String(req.user.userId);

    if (!canModifyRecord(req.user, project, 'edit') && !isTaskAssignee) {
      throw new AppError(403, 'You do not have permission to update this task', 'FORBIDDEN');
    }

    if (Object.prototype.hasOwnProperty.call(validated, 'assignedTo') && validated.assignedTo) {
      const assignee = await User.findOne({
        _id: validated.assignedTo,
        tenantId,
        isActive: true,
      })
        .select('_id')
        .lean();
      if (!assignee) {
        throw new AppError(400, 'Selected assignee does not belong to this organization', 'INVALID_ASSIGNEE');
      }
    }

    const previousAssignee = existingTask.assignedTo ? String(existingTask.assignedTo) : null;

    const { updated, progress } = await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      const doc = await Task.findOneAndUpdate(
        { _id: taskId, projectId: id, tenantId },
        { $set: validated },
        { new: true, ...opts }
      )
        .populate('assignedTo', 'name email role avatarUrl')
        .populate('createdBy', 'name')
        .lean();

      const stats = await recalculateProjectProgress(project._id, tenantId, session);

      let details = `Updated task "${doc.title}"`;
      if (validated.completed !== undefined) {
        details = `${validated.completed ? 'Completed' : 'Reopened'} task "${doc.title}"`;
      }

      await Activity.create(
        [
          {
            tenantId,
            userId: req.user.userId,
            action: 'task_updated',
            projectId: project._id,
            projectTitle: project.title,
            details,
            timestamp: new Date(),
          },
        ],
        opts
      );

      const nextAssignee = doc.assignedTo?._id ? String(doc.assignedTo._id) : null;
      if (nextAssignee && nextAssignee !== previousAssignee) {
        await createNotification({
          tenantId,
          userId: nextAssignee,
          actorId: req.user.userId,
          type: 'assigned',
          title: 'Task assigned to you',
          message: `You were assigned "${doc.title}" in ${project.title}.`,
          projectId: project._id,
        });
      }

      return { updated: doc, progress: stats.progress };
    });

    emitTenantEvent(tenantId, 'deliverable:updated', {
      campaignId: String(project._id),
      deliverable: updated,
      progress,
      actorName: req.user.name,
      message: `${req.user.name} ${updated.completed ? 'completed' : 'updated'} "${updated.title}"`,
    });

    return res.json({
      data: updated,
      progress,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteTask(req, res, next) {
  try {
    const { id, taskId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(taskId)) {
      throw new AppError(400, 'Invalid identifier', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) throw new AppError(404, 'Project not found', 'NOT_FOUND');

    if (!canModifyRecord(req.user, project, 'edit')) {
      throw new AppError(403, 'You do not have permission to delete tasks on this project', 'FORBIDDEN');
    }

    const deleted = await Task.findOne({ _id: taskId, projectId: id, tenantId });
    if (!deleted) throw new AppError(404, 'Task not found', 'NOT_FOUND');

    const progress = await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      await Task.findOneAndDelete({ _id: taskId, projectId: id, tenantId }, opts);
      const stats = await recalculateProjectProgress(project._id, tenantId, session);

      await Activity.create(
        [
          {
            tenantId,
            userId: req.user.userId,
            action: 'task_deleted',
            projectId: project._id,
            projectTitle: project.title,
            details: `Removed task "${deleted.title}"`,
            timestamp: new Date(),
          },
        ],
        opts
      );

      return stats.progress;
    });

    emitTenantEvent(tenantId, 'deliverable:deleted', {
      campaignId: String(project._id),
      deletedId: taskId,
      progress,
      actorName: req.user.name,
      message: `${req.user.name} removed deliverable "${deleted.title}"`,
    });

    return res.json({
      deletedId: taskId,
      progress,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  recalculateProjectProgress,
};
