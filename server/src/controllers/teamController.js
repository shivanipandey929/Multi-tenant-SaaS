const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const { ROLES, ROLE_LABELS } = require('../constants/roles');
const { addTeamMemberSchema, updateTeamMemberSchema } = require('../auth/authSchemas');
const { isValidObjectId } = require('../validation/recordSchemas');
const { AppError } = require('../utils/errors');

function formatMember(member, workloadMap = new Map()) {
  const stats = workloadMap.get(String(member._id)) || {
    activeProjectsCount: 0,
    totalAssignedCount: 0,
  };

  return {
    _id: member._id,
    tenantId: member.tenantId,
    name: member.name,
    email: member.email,
    role: member.role,
    roleLabel: ROLE_LABELS[member.role] || member.role,
    avatarUrl: member.avatarUrl || null,
    isActive: member.isActive !== false,
    activeProjectsCount: stats.activeProjectsCount,
    totalAssignedCount: stats.totalAssignedCount,
    createdAt: member.createdAt,
  };
}

async function listTeamMembers(req, res, next) {
  try {
    const tenantId = req.user.tenantId;

    const [members, workloadRows] = await Promise.all([
      User.find({ tenantId })
        .select('tenantId name email role avatarUrl isActive createdAt')
        .sort({ isActive: -1, createdAt: -1 })
        .lean(),
      Project.aggregate([
        { $match: { isArchived: { $ne: true }, assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo',
            totalAssignedCount: { $sum: 1 },
            activeProjectsCount: {
              $sum: {
                $cond: [{ $ne: ['$status', 'Completed'] }, 1, 0],
              },
            },
          },
        },
      ]),
    ]);

    const workloadMap = new Map(
      workloadRows.map((row) => [
        String(row._id),
        {
          activeProjectsCount: row.activeProjectsCount,
          totalAssignedCount: row.totalAssignedCount,
        },
      ])
    );

    return res.json({
      data: members.map((m) => formatMember(m, workloadMap)),
    });
  } catch (err) {
    return next(err);
  }
}

async function addTeamMember(req, res, next) {
  try {
    const validated = addTeamMemberSchema.parse(req.body);

    const existing = await User.findOne(
      { email: validated.email },
      null,
      { skipTenantCheck: true }
    )
      .select('_id')
      .lean();

    if (existing) {
      throw new AppError(409, 'A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(validated.password, 10);
    const created = await User.create({
      tenantId: req.user.tenantId,
      name: validated.name,
      email: validated.email,
      passwordHash,
      role: validated.role,
    });

    return res.status(201).json({
      data: formatMember(created),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateTeamMember(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid member ID');
    }

    const validated = updateTeamMemberSchema.parse(req.body);
    const tenantId = req.user.tenantId;

    const target = await User.findOne({ _id: id, tenantId });
    if (!target) {
      throw new AppError(404, 'Team member not found');
    }

    const isSelf = String(target._id) === String(req.user.userId);
    if (isSelf && validated.isActive === false) {
      throw new AppError(400, 'You cannot deactivate your own account');
    }

    const demotingOrDeactivatingAdmin =
      target.role === ROLES.TENANT_ADMIN &&
      ((validated.role && validated.role !== ROLES.TENANT_ADMIN) ||
        validated.isActive === false);

    if (demotingOrDeactivatingAdmin) {
      const otherActiveAdmins = await User.countDocuments({
        tenantId,
        role: ROLES.TENANT_ADMIN,
        isActive: true,
        _id: { $ne: new mongoose.Types.ObjectId(id) },
      });

      if (otherActiveAdmins === 0) {
        throw new AppError(400, 'Organization must have at least one active Tenant Admin');
      }
    }

    const updated = await User.findOneAndUpdate(
      { _id: id, tenantId },
      { $set: validated },
      { new: true }
    )
      .select('tenantId name email role avatarUrl isActive createdAt')
      .lean();

    return res.json({
      data: formatMember(updated),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTeamMembers,
  addTeamMember,
  updateTeamMember,
};
