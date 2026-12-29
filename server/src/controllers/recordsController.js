const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const User = require('../models/User');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const { ROLES } = require('../constants/roles');
const { AppError } = require('../utils/errors');
const { escapeRegex } = require('../utils/regex');
const { canModifyRecord } = require('../utils/permissions');
const { createNotification } = require('../utils/notificationHelper');
const { withTransaction } = require('../utils/transaction');
const { emitTenantEvent } = require('../realtime/socketServer');
const {
  createRecordSchema,
  replaceRecordSchema,
  patchRecordSchema,
  updateStatusSchema,
  listRecordsQuerySchema,
  bulkRecordsSchema,
  isValidObjectId,
} = require('../validation/recordSchemas');

async function validateTenantAssignee(assignedTo, tenantId) {
  if (!assignedTo) return null;
  const user = await User.findOne({
    _id: assignedTo,
    tenantId,
    isActive: true,
  })
    .select('_id')
    .lean();

  if (!user) {
    throw new AppError(
      400,
      'Selected assignee does not belong to this organization',
      'INVALID_ASSIGNEE'
    );
  }
  return user._id;
}

async function recordActivity(
  { tenantId, userId, action, projectId, projectTitle, details = '' },
  session = null
) {
  const doc = {
    tenantId,
    userId,
    action,
    projectId,
    projectTitle,
    details,
    timestamp: new Date(),
  };
  if (session) {
    await Activity.create([doc], { session });
  } else {
    await Activity.create(doc);
  }
}

function buildRecordFilter(query, reqUser) {
  const filter = { tenantId: reqUser.tenantId };

  filter.isArchived = query.archived === 'true' ? true : { $ne: true };

  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: 'i' };
    filter.$or = [{ title: regex }, { clientName: regex }];
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.priority) {
    filter.priority = query.priority;
  }
  if (query.channel) {
    filter.channel = query.channel;
  }
  if (query.tag) {
    filter.tags = query.tag;
  }
  if (query.assignedTo) {
    if (query.assignedTo === 'unassigned') {
      filter.assignedTo = null;
    } else if (isValidObjectId(query.assignedTo)) {
      filter.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
    } else {
      throw new AppError(400, 'Invalid assignee filter', 'INVALID_FILTER');
    }
  }

  if (query.dueFrom || query.dueTo) {
    filter.dueDate = {};
    if (query.dueFrom) filter.dueDate.$gte = query.dueFrom;
    if (query.dueTo) {
      const end = new Date(query.dueTo);
      end.setHours(23, 59, 59, 999);
      filter.dueDate.$lte = end;
    }
  }

  if (query.quickFilter === 'mine') {
    const uid = new mongoose.Types.ObjectId(reqUser.userId);
    const mineOr = [{ assignedTo: uid }, { createdBy: uid }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: mineOr }];
      delete filter.$or;
    } else {
      filter.$or = mineOr;
    }
  } else if (query.quickFilter === 'overdue') {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    filter.status = { $ne: 'Completed' };
    filter.dueDate = { $ne: null, $lt: startOfToday };
  } else if (query.quickFilter === 'high_priority') {
    filter.priority = { $in: ['High', 'Critical'] };
  } else if (query.quickFilter === 'over_budget') {
    filter.$expr = { $and: [{ $gt: ['$budget', 0] }, { $gt: ['$spent', '$budget'] }] };
  }

  return filter;
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

async function listRecords(req, res, next) {
  try {
    const query = listRecordsQuerySchema.parse(req.query);
    const filter = buildRecordFilter(query, req.user);

    const sortDir = query.sortOrder === 'asc' ? 1 : -1;
    const sort = { [query.sortBy]: sortDir, _id: sortDir };
    const skip = (query.page - 1) * query.limit;

    const [records, total] = await Promise.all([
      Project.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .populate('assignedTo', 'name email role avatarUrl')
        .populate('createdBy', 'name email role avatarUrl')
        .populate('archivedBy', 'name email')
        .lean(),
      Project.countDocuments(filter),
    ]);

    return res.json({
      data: records,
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

async function exportRecordsCsv(req, res, next) {
  try {
    const query = listRecordsQuerySchema.parse(req.query);
    const filter = buildRecordFilter(query, req.user);

    const sortDir = query.sortOrder === 'asc' ? 1 : -1;
    const sort = { [query.sortBy]: sortDir, _id: sortDir };

    const records = await Project.find(filter)
      .sort(sort)
      .limit(500)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name')
      .lean();

    const headers = [
      'Campaign',
      'Client',
      'Channel',
      'Status',
      'Priority',
      'Budget',
      'Spent',
      'Progress (%)',
      'Tags',
      'Assignee',
      'Start Date',
      'Due Date',
      'Estimated Hours',
      'Goal',
      'Created By',
      'Updated At',
    ];

    const rows = records.map((r) => [
      escapeCsvCell(r.title),
      escapeCsvCell(r.clientName || ''),
      escapeCsvCell(r.channel || 'Instagram'),
      escapeCsvCell(r.status),
      escapeCsvCell(r.priority),
      escapeCsvCell(r.budget ?? 0),
      escapeCsvCell(r.spent ?? 0),
      escapeCsvCell(r.progress ?? 0),
      escapeCsvCell((r.tags || []).join('; ')),
      escapeCsvCell(r.assignedTo?.name || 'Unassigned'),
      escapeCsvCell(r.startDate ? new Date(r.startDate).toISOString().slice(0, 10) : ''),
      escapeCsvCell(r.dueDate ? new Date(r.dueDate).toISOString().slice(0, 10) : ''),
      escapeCsvCell(r.estimatedHours ?? ''),
      escapeCsvCell(r.goal || ''),
      escapeCsvCell(r.createdBy?.name || ''),
      escapeCsvCell(r.updatedAt ? new Date(r.updatedAt).toISOString() : ''),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tenantos-campaigns.csv"');
    return res.send(csvContent);
  } catch (err) {
    return next(err);
  }
}

async function createRecord(req, res, next) {
  try {
    const validated = createRecordSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    await validateTenantAssignee(validated.assignedTo, tenantId);

    const completedAt = validated.status === 'Completed' ? new Date() : null;
    const progress = validated.status === 'Completed' ? 100 : 0;

    const createdId = await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [created] = await Project.create(
        [
          {
            ...validated,
            completedAt,
            progress,
            tenantId,
            createdBy: req.user.userId,
          },
        ],
        opts
      );

      await recordActivity(
        {
          tenantId,
          userId: req.user.userId,
          action: 'created',
          projectId: created._id,
          projectTitle: created.title,
          details: `${created.status} • ${created.priority} priority`,
        },
        session
      );

      if (created.assignedTo) {
        await createNotification({
          tenantId,
          userId: created.assignedTo,
          actorId: req.user.userId,
          type: 'assigned',
          title: 'Assigned to new project',
          message: `You were assigned to "${created.title}".`,
          projectId: created._id,
        });
      }

      return created._id;
    });

    const populated = await Project.findOne({ _id: createdId, tenantId })
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name email role avatarUrl')
      .lean();

    emitTenantEvent(tenantId, 'campaign:created', {
      campaign: populated,
      actorName: req.user.name,
      message: `${req.user.name} created campaign "${populated.title}"`,
    });

    return res.status(201).json({ data: populated });
  } catch (err) {
    return next(err);
  }
}

async function getRecordById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const record = await Project.findOne({
      _id: id,
      tenantId: req.user.tenantId,
    })
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name email role avatarUrl')
      .populate('archivedBy', 'name email')
      .lean();

    if (!record) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    return res.json({ data: record });
  } catch (err) {
    return next(err);
  }
}

async function applyProjectUpdate(existing, validated, reqUser) {
  const tenantId = reqUser.tenantId;
  const effectiveStart =
    validated.startDate !== undefined ? validated.startDate : existing.startDate;
  const effectiveDue =
    validated.dueDate !== undefined ? validated.dueDate : existing.dueDate;

  if (effectiveStart && effectiveDue && new Date(effectiveDue) < new Date(effectiveStart)) {
    throw new AppError(400, 'Due date cannot be before start date', 'VALIDATION_ERROR', {
      dueDate: 'Due date cannot be before start date',
    });
  }

  if (Object.prototype.hasOwnProperty.call(validated, 'assignedTo')) {
    await validateTenantAssignee(validated.assignedTo, tenantId);
  }

  const previousStatus = existing.status;
  const previousAssignee = existing.assignedTo ? String(existing.assignedTo) : null;

  const updateFields = { ...validated };
  if (validated.status && validated.status !== previousStatus) {
    updateFields.completedAt = validated.status === 'Completed' ? new Date() : null;
    const taskCount = await Task.countDocuments({ projectId: existing._id, tenantId });
    if (taskCount === 0) {
      updateFields.progress = validated.status === 'Completed' ? 100 : 0;
    }
  }

  const updated = await withTransaction(async (session) => {
    const doc = await Project.findOneAndUpdate(
      { _id: existing._id, tenantId },
      { $set: updateFields },
      { new: true, runValidators: true, ...(session ? { session } : {}) }
    )
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name email role avatarUrl')
      .lean();

    const statusChanged = Boolean(validated.status && validated.status !== previousStatus);
    const nonStatusKeys = Object.keys(validated).filter((k) => k !== 'status');

    if (statusChanged) {
      await recordActivity(
        {
          tenantId,
          userId: reqUser.userId,
          action: 'status_changed',
          projectId: doc._id,
          projectTitle: doc.title,
          details: `${previousStatus} → ${doc.status}`,
        },
        session
      );
    }

    if (nonStatusKeys.length > 0 || !statusChanged) {
      await recordActivity(
        {
          tenantId,
          userId: reqUser.userId,
          action: 'updated',
          projectId: doc._id,
          projectTitle: doc.title,
          details: statusChanged ? 'Updated project details' : '',
        },
        session
      );
    }

    const nextAssignee = doc.assignedTo?._id ? String(doc.assignedTo._id) : null;
    if (nextAssignee && nextAssignee !== previousAssignee) {
      await createNotification({
        tenantId,
        userId: nextAssignee,
        actorId: reqUser.userId,
        type: 'assigned',
        title: 'Project assigned to you',
        message: `You were assigned to "${doc.title}".`,
        projectId: doc._id,
      });
    }

    return doc;
  });

  const statusChanged = Boolean(validated.status && validated.status !== previousStatus);
  emitTenantEvent(tenantId, statusChanged ? 'campaign:status_changed' : 'campaign:updated', {
    campaign: updated,
    actorName: reqUser.name,
    previousStatus,
    message: statusChanged
      ? `${reqUser.name} moved "${updated.title}" to ${updated.status}`
      : `${reqUser.name} updated "${updated.title}"`,
  });

  return updated;
}

async function updateRecordHandler(req, res, next, isPartial) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const schema = isPartial ? patchRecordSchema : replaceRecordSchema;
    const validated = schema.parse(req.body);
    const tenantId = req.user.tenantId;

    const existing = await Project.findOne({ _id: id, tenantId });
    if (!existing) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, existing, 'edit')) {
      throw new AppError(403, 'You do not have permission to edit this project', 'FORBIDDEN');
    }

    const updated = await applyProjectUpdate(existing, validated, req.user);
    return res.json({ data: updated });
  } catch (err) {
    return next(err);
  }
}

function replaceRecord(req, res, next) {
  return updateRecordHandler(req, res, next, false);
}

function patchRecord(req, res, next) {
  return updateRecordHandler(req, res, next, true);
}

async function updateRecordStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }
    const { status } = updateStatusSchema.parse(req.body);

    const existing = await Project.findOne({ _id: id, tenantId: req.user.tenantId });
    if (!existing) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }
    if (!canModifyRecord(req.user, existing, 'edit')) {
      throw new AppError(403, 'You do not have permission to update this project', 'FORBIDDEN');
    }

    const updated = await applyProjectUpdate(existing, { status }, req.user);
    return res.json({ data: updated });
  } catch (err) {
    return next(err);
  }
}

/**
 * Soft delete: moves project into Archive (isArchived=true).
 */
async function deleteRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const existing = await Project.findOne({ _id: id, tenantId });
    if (!existing) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, existing, 'delete')) {
      throw new AppError(403, 'Only Tenant Admins can archive projects', 'FORBIDDEN');
    }

    await withTransaction(async (session) => {
      await Project.findOneAndUpdate(
        { _id: id, tenantId },
        {
          $set: {
            isArchived: true,
            archivedAt: new Date(),
            archivedBy: req.user.userId,
          },
        },
        session ? { session } : {}
      );

      await recordActivity(
        {
          tenantId,
          userId: req.user.userId,
          action: 'archived',
          projectId: existing._id,
          projectTitle: existing.title,
          details: 'Moved to Archive',
        },
        session
      );
    });

    emitTenantEvent(tenantId, 'campaign:archived', {
      campaignId: id,
      title: existing.title,
      actorName: req.user.name,
      message: `${req.user.name} archived "${existing.title}"`,
    });

    return res.json({
      message: 'Campaign moved to archive',
      archivedId: id,
    });
  } catch (err) {
    return next(err);
  }
}

async function restoreRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const existing = await Project.findOne({ _id: id, tenantId });
    if (!existing) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, existing, 'delete')) {
      throw new AppError(403, 'Only Tenant Admins can restore archived projects', 'FORBIDDEN');
    }

    const restored = await withTransaction(async (session) => {
      const doc = await Project.findOneAndUpdate(
        { _id: id, tenantId },
        {
          $set: {
            isArchived: false,
            archivedAt: null,
            archivedBy: null,
          },
        },
        { new: true, ...(session ? { session } : {}) }
      )
        .populate('assignedTo', 'name email role avatarUrl')
        .populate('createdBy', 'name email role avatarUrl')
        .lean();

      await recordActivity(
        {
          tenantId,
          userId: req.user.userId,
          action: 'restored',
          projectId: doc._id,
          projectTitle: doc.title,
          details: 'Restored from Archive',
        },
        session
      );

      return doc;
    });

    emitTenantEvent(tenantId, 'campaign:restored', {
      campaign: restored,
      actorName: req.user.name,
      message: `${req.user.name} restored "${restored.title}"`,
    });

    return res.json({ data: restored });
  } catch (err) {
    return next(err);
  }
}

async function permanentDeleteRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const existing = await Project.findOne({ _id: id, tenantId });
    if (!existing) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, existing, 'delete')) {
      throw new AppError(403, 'Only Tenant Admins can permanently delete projects', 'FORBIDDEN');
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      await Promise.all([
        Project.findOneAndDelete({ _id: id, tenantId }, opts),
        Task.deleteMany({ projectId: id, tenantId }, opts),
        Comment.deleteMany({ projectId: id, tenantId }, opts),
      ]);

      await recordActivity(
        {
          tenantId,
          userId: req.user.userId,
          action: 'permanently_deleted',
          projectId: existing._id,
          projectTitle: existing.title,
          details: `${existing.status} • ${existing.priority} priority`,
        },
        session
      );
    });

    return res.json({
      message: 'Project permanently deleted',
      deletedId: id,
    });
  } catch (err) {
    return next(err);
  }
}

async function bulkRecordsAction(req, res, next) {
  try {
    const validated = bulkRecordsSchema.parse(req.body);
    const tenantId = req.user.tenantId;
    const uniqueIds = [...new Set(validated.ids)];

    const records = await Project.find({
      _id: { $in: uniqueIds },
      tenantId,
    });

    if (records.length !== uniqueIds.length) {
      throw new AppError(404, 'One or more selected projects were not found', 'NOT_FOUND');
    }

    if (validated.action === 'archive' || validated.action === 'delete') {
      if (req.user.role !== ROLES.TENANT_ADMIN) {
        throw new AppError(403, 'Only Tenant Admins can archive projects', 'FORBIDDEN');
      }

      await withTransaction(async (session) => {
        await Project.updateMany(
          { _id: { $in: uniqueIds }, tenantId },
          {
            $set: {
              isArchived: true,
              archivedAt: new Date(),
              archivedBy: req.user.userId,
            },
          },
          session ? { session } : {}
        );

        await Promise.all(
          records.map((rec) =>
            recordActivity(
              {
                tenantId,
                userId: req.user.userId,
                action: 'archived',
                projectId: rec._id,
                projectTitle: rec.title,
                details: 'Bulk archived',
              },
              session
            )
          )
        );
      });

      return res.json({ message: `${records.length} projects archived`, count: records.length });
    }

    const forbidden = records.some((rec) => !canModifyRecord(req.user, rec, 'edit'));
    if (forbidden) {
      throw new AppError(
        403,
        'You do not have permission to modify one or more selected projects',
        'FORBIDDEN'
      );
    }

    if (validated.action === 'status') {
      if (!validated.status) {
        throw new AppError(400, 'Status is required for bulk status update', 'VALIDATION_ERROR');
      }

      const completedAt = validated.status === 'Completed' ? new Date() : null;
      await withTransaction(async (session) => {
        await Project.updateMany(
          { _id: { $in: uniqueIds }, tenantId },
          { $set: { status: validated.status, completedAt } },
          session ? { session } : {}
        );

        await Promise.all(
          records
            .filter((rec) => rec.status !== validated.status)
            .map((rec) =>
              recordActivity(
                {
                  tenantId,
                  userId: req.user.userId,
                  action: 'status_changed',
                  projectId: rec._id,
                  projectTitle: rec.title,
                  details: `${rec.status} → ${validated.status}`,
                },
                session
              )
            )
        );
      });

      return res.json({ message: `Updated ${records.length} projects`, count: records.length });
    }

    if (validated.action === 'assign') {
      await validateTenantAssignee(validated.assignedTo, tenantId);

      await withTransaction(async (session) => {
        await Project.updateMany(
          { _id: { $in: uniqueIds }, tenantId },
          { $set: { assignedTo: validated.assignedTo || null } },
          session ? { session } : {}
        );

        await Promise.all(
          records.map(async (rec) => {
            await recordActivity(
              {
                tenantId,
                userId: req.user.userId,
                action: 'updated',
                projectId: rec._id,
                projectTitle: rec.title,
                details: 'Updated assignee',
              },
              session
            );
            if (
              validated.assignedTo &&
              String(rec.assignedTo || '') !== String(validated.assignedTo)
            ) {
              await createNotification({
                tenantId,
                userId: validated.assignedTo,
                actorId: req.user.userId,
                type: 'assigned',
                title: 'Project assigned to you',
                message: `You were assigned to "${rec.title}".`,
                projectId: rec._id,
              });
            }
          })
        );
      });

      return res.json({ message: `Assigned ${records.length} projects`, count: records.length });
    }

    throw new AppError(400, 'Unsupported bulk action', 'INVALID_ACTION');
  } catch (err) {
    return next(err);
  }
}

async function listRecordActivities(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid record ID', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId }).select('_id').lean();
    if (!project) {
      throw new AppError(404, 'Record not found', 'NOT_FOUND');
    }

    const activities = await Activity.find({ projectId: id, tenantId })
      .sort({ timestamp: -1 })
      .limit(40)
      .populate('userId', 'name role avatarUrl')
      .lean();

    return res.json({ data: activities });
  } catch (err) {
    return next(err);
  }
}

function getAttachmentsDir(tenantId, projectId) {
  return path.resolve(__dirname, '../../uploads/attachments', String(tenantId), String(projectId));
}

async function uploadAttachment(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid campaign ID', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      throw new AppError(404, 'Campaign not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, project, 'edit')) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      throw new AppError(403, 'You do not have permission to upload attachments', 'FORBIDDEN');
    }

    if (!req.file) {
      throw new AppError(400, 'Please choose a file to upload (max 5MB)', 'FILE_REQUIRED');
    }

    const attachment = {
      originalName: req.file.originalname.slice(0, 200),
      filename: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user.userId,
      createdAt: new Date(),
    };

    const updated = await Project.findOneAndUpdate(
      { _id: id, tenantId },
      { $push: { attachments: attachment } },
      { new: true }
    )
      .populate('assignedTo', 'name email role avatarUrl')
      .populate('createdBy', 'name email role avatarUrl')
      .lean();

    await recordActivity({
      tenantId,
      userId: req.user.userId,
      action: 'updated',
      projectId: project._id,
      projectTitle: project.title,
      details: `Attached "${attachment.originalName}"`,
    });

    emitTenantEvent(tenantId, 'campaign:updated', {
      campaign: updated,
      actorName: req.user.name,
      message: `${req.user.name} attached "${attachment.originalName}" to "${project.title}"`,
    });

    return res.status(201).json({ data: updated.attachments });
  } catch (err) {
    return next(err);
  }
}

async function downloadAttachment(req, res, next) {
  try {
    const { id, attachmentId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(attachmentId)) {
      throw new AppError(400, 'Invalid identifier', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId }).select('attachments').lean();
    if (!project) {
      throw new AppError(404, 'Campaign not found', 'NOT_FOUND');
    }

    const item = (project.attachments || []).find((a) => String(a._id) === String(attachmentId));
    if (!item) {
      throw new AppError(404, 'Attachment not found', 'NOT_FOUND');
    }

    const filePath = path.join(getAttachmentsDir(tenantId, id), path.basename(item.filename));
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, 'Attachment file missing', 'NOT_FOUND');
    }

    res.setHeader('Content-Type', item.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(item.originalName)}"`);
    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}

async function deleteAttachment(req, res, next) {
  try {
    const { id, attachmentId } = req.params;
    if (!isValidObjectId(id) || !isValidObjectId(attachmentId)) {
      throw new AppError(400, 'Invalid identifier', 'INVALID_ID');
    }

    const tenantId = req.user.tenantId;
    const project = await Project.findOne({ _id: id, tenantId });
    if (!project) {
      throw new AppError(404, 'Campaign not found', 'NOT_FOUND');
    }

    if (!canModifyRecord(req.user, project, 'edit')) {
      throw new AppError(403, 'You do not have permission to remove attachments', 'FORBIDDEN');
    }

    const item = (project.attachments || []).find((a) => String(a._id) === String(attachmentId));
    if (!item) {
      throw new AppError(404, 'Attachment not found', 'NOT_FOUND');
    }

    const filePath = path.join(getAttachmentsDir(tenantId, id), path.basename(item.filename));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    const updated = await Project.findOneAndUpdate(
      { _id: id, tenantId },
      { $pull: { attachments: { _id: attachmentId } } },
      { new: true }
    )
      .select('attachments')
      .lean();

    return res.json({ data: updated.attachments });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRecords,
  exportRecordsCsv,
  createRecord,
  getRecordById,
  replaceRecord,
  patchRecord,
  updateRecordStatus,
  deleteRecord,
  restoreRecord,
  permanentDeleteRecord,
  bulkRecordsAction,
  listRecordActivities,
  uploadAttachment,
  downloadAttachment,
  deleteAttachment,
};
