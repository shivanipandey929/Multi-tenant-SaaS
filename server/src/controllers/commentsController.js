const Comment = require('../models/Comment');
const Project = require('../models/Project');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { ROLES } = require('../constants/roles');
const { createNotification } = require('../utils/notificationHelper');
const { emitTenantEvent } = require('../realtime/socketServer');
const {
  createCommentSchema,
  updateCommentSchema,
  isValidObjectId,
} = require('../validation/recordSchemas');
const { AppError } = require('../utils/errors');

async function listComments(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) throw new AppError(400, 'Invalid project ID');

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId }).select('_id').lean();
    if (!project) throw new AppError(404, 'Project not found');

    const comments = await Comment.find({ projectId: id, tenantId })
      .sort({ createdAt: 1 })
      .populate('authorId', 'name email role avatarUrl')
      .lean();

    return res.json({ data: comments });
  } catch (err) {
    return next(err);
  }
}

async function createComment(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) throw new AppError(400, 'Invalid project ID');

    const validated = createCommentSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) throw new AppError(404, 'Project not found');

    const created = await Comment.create({
      tenantId,
      projectId: project._id,
      authorId: req.user.userId,
      body: validated.body,
    });

    await Activity.create({
      tenantId,
      userId: req.user.userId,
      action: 'comment_added',
      projectId: project._id,
      projectTitle: project.title,
      details: validated.body.slice(0, 100),
      timestamp: new Date(),
    });

    const recipientIds = new Set();
    if (project.createdBy) recipientIds.add(String(project.createdBy));
    if (project.assignedTo) recipientIds.add(String(project.assignedTo));

    // Parse @mentions against active members of the SAME tenant only
    const mentionMatches = [...validated.body.matchAll(/@([A-Za-z0-9_.-]{2,40})/g)].map((m) =>
      m[1].toLowerCase()
    );
    const mentionedIds = new Set();
    if (mentionMatches.length > 0) {
      const tenantUsers = await User.find({ tenantId, isActive: true }).select('_id name').lean();
      tenantUsers.forEach((u) => {
        const lowerName = u.name.toLowerCase();
        const firstToken = lowerName.split(/\s+/)[0];
        const compactName = lowerName.replace(/\s+/g, '');
        if (
          mentionMatches.some(
            (token) => token === firstToken || token === compactName || lowerName.startsWith(token)
          )
        ) {
          if (String(u._id) !== String(req.user.userId)) {
            mentionedIds.add(String(u._id));
            recipientIds.add(String(u._id));
          }
        }
      });
    }

    recipientIds.delete(String(req.user.userId));

    await Promise.all(
      [...recipientIds].map((recipientId) =>
        createNotification({
          tenantId,
          userId: recipientId,
          actorId: req.user.userId,
          type: 'comment',
          title: mentionedIds.has(recipientId)
            ? `${req.user.name} mentioned you on ${project.title}`
            : `New comment on ${project.title}`,
          message: validated.body.slice(0, 120),
          projectId: project._id,
        })
      )
    );

    const populated = await Comment.findOne({ _id: created._id, tenantId })
      .populate('authorId', 'name email role avatarUrl')
      .lean();

    emitTenantEvent(tenantId, 'comment:added', {
      campaignId: String(project._id),
      comment: populated,
      actorName: req.user.name,
      message: `${req.user.name} commented on "${project.title}"`,
    });

    return res.status(201).json({ data: populated });
  } catch (err) {
    return next(err);
  }
}

async function updateComment(req, res, next) {
  try {
    const { id, commentId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(commentId)) {
      throw new AppError(400, 'Invalid identifier');
    }

    const validated = updateCommentSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    const project = await Project.findOne({ _id: id, tenantId }).select('_id').lean();
    if (!project) throw new AppError(404, 'Project not found');

    const existing = await Comment.findOne({ _id: commentId, projectId: id, tenantId });
    if (!existing) throw new AppError(404, 'Comment not found');

    if (String(existing.authorId) !== String(req.user.userId)) {
      throw new AppError(403, 'You can only edit your own comments');
    }

    const updated = await Comment.findOneAndUpdate(
      { _id: commentId, projectId: id, tenantId },
      { $set: { body: validated.body, editedAt: new Date() } },
      { new: true }
    )
      .populate('authorId', 'name email role avatarUrl')
      .lean();

    return res.json({ data: updated });
  } catch (err) {
    return next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    const { id, commentId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(commentId)) {
      throw new AppError(400, 'Invalid identifier');
    }

    const tenantId = req.user.tenantId;

    const project = await Project.findOne({ _id: id, tenantId }).select('_id').lean();
    if (!project) throw new AppError(404, 'Project not found');

    const existing = await Comment.findOne({ _id: commentId, projectId: id, tenantId });
    if (!existing) throw new AppError(404, 'Comment not found');

    const isAuthor = String(existing.authorId) === String(req.user.userId);
    const isAdmin = req.user.role === ROLES.TENANT_ADMIN;

    if (!isAuthor && !isAdmin) {
      throw new AppError(403, 'You do not have permission to delete this comment');
    }

    await Comment.findOneAndDelete({ _id: commentId, projectId: id, tenantId });

    return res.json({ deletedId: commentId });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listComments,
  createComment,
  updateComment,
  deleteComment,
};
