const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const { sanitizeUser } = require('../auth/authController');
const { signAuthToken, getCookieOptions } = require('../auth/authMiddleware');
const { updateProfileSchema, updateOrganizationSchema } = require('../auth/authSchemas');
const { isValidObjectId } = require('../validation/recordSchemas');
const { AppError } = require('../utils/errors');

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function getTenantAvatarDir(tenantId) {
  return path.join(env.uploadsPath, 'avatars', String(tenantId));
}

function safeUnlinkAvatar(tenantId, filename) {
  if (!filename) return;
  const fullPath = path.join(getTenantAvatarDir(tenantId), path.basename(filename));
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Ignore file cleanup errors
  }
}

async function updateProfile(req, res, next) {
  try {
    const validated = updateProfileSchema.parse(req.body);
    const tenantId = req.user.tenantId;
    const userId = req.user.userId;

    const user = await User.findOne({ _id: userId, tenantId }).select('+passwordHash');
    if (!user) {
      throw new AppError(404, 'User profile not found');
    }

    const updates = {};
    let passwordChanged = false;

    if (validated.name !== undefined) {
      updates.name = validated.name;
    }
    if (validated.themePreference !== undefined) {
      updates.themePreference = validated.themePreference;
    }
    if (validated.newPassword) {
      const matches = await bcrypt.compare(validated.currentPassword, user.passwordHash);
      if (!matches) {
        throw new AppError(400, 'Current password is incorrect');
      }
      updates.passwordHash = await bcrypt.hash(validated.newPassword, 10);
      updates.tokenVersion = (user.tokenVersion || 0) + 1;
      passwordChanged = true;
    }

    if (Object.keys(updates).length === 0) {
      return res.json({ data: { user: sanitizeUser(user) } });
    }

    const updated = await User.findOneAndUpdate(
      { _id: userId, tenantId },
      { $set: updates },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    // Refresh current session cookie if tokenVersion incremented on password change
    if (passwordChanged) {
      const refreshedToken = signAuthToken({
        userId: String(updated._id),
        tenantId: String(updated.tenantId),
        role: updated.role,
        tokenVersion: updated.tokenVersion || 0,
      });
      res.cookie(env.cookieName, refreshedToken, getCookieOptions(true));
    }

    return res.json({ data: { user: sanitizeUser(updated) } });
  } catch (err) {
    return next(err);
  }
}

async function updateOrganization(req, res, next) {
  try {
    const validated = updateOrganizationSchema.parse(req.body);
    const tenant = await Tenant.findByIdAndUpdate(
      req.user.tenantId,
      { $set: { name: validated.name } },
      { new: true, runValidators: true }
    )
      .select('_id name slug')
      .lean();

    if (!tenant) {
      throw new AppError(404, 'Organization not found');
    }

    return res.json({ data: { tenant } });
  } catch (err) {
    return next(err);
  }
}

async function uploadAvatar(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      throw new AppError(400, 'Please select an image file (PNG, JPG, or WEBP)');
    }
    if (req.file.size > MAX_AVATAR_BYTES) {
      throw new AppError(400, 'Avatar image must be 2 MB or smaller');
    }

    const detected = detectImageExtension(req.file.buffer);
    if (!detected) {
      throw new AppError(400, 'Only valid PNG, JPEG, or WEBP image files are allowed');
    }

    const tenantId = req.user.tenantId;
    const userId = req.user.userId;

    const existing = await User.findOne({ _id: userId, tenantId }).select('+avatarFile');
    if (!existing) {
      throw new AppError(404, 'User not found');
    }

    const dir = getTenantAvatarDir(tenantId);
    fs.mkdirSync(dir, { recursive: true });

    const filename = `${userId}-${Date.now()}.${detected.ext}`;
    fs.writeFileSync(path.join(dir, filename), req.file.buffer);

    if (existing.avatarFile) {
      safeUnlinkAvatar(tenantId, existing.avatarFile);
    }

    const avatarUrl = `/api/settings/avatar/${userId}?v=${Date.now()}`;
    const updated = await User.findOneAndUpdate(
      { _id: userId, tenantId },
      { $set: { avatarFile: filename, avatarUrl } },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    return res.json({ data: { user: sanitizeUser(updated) } });
  } catch (err) {
    return next(err);
  }
}

async function removeAvatar(req, res, next) {
  try {
    const tenantId = req.user.tenantId;
    const userId = req.user.userId;

    const existing = await User.findOne({ _id: userId, tenantId }).select('+avatarFile');
    if (!existing) {
      throw new AppError(404, 'User not found');
    }

    if (existing.avatarFile) {
      safeUnlinkAvatar(tenantId, existing.avatarFile);
    }

    const updated = await User.findOneAndUpdate(
      { _id: userId, tenantId },
      { $set: { avatarFile: null, avatarUrl: null } },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    return res.json({ data: { user: sanitizeUser(updated) } });
  } catch (err) {
    return next(err);
  }
}

async function getTenantAvatar(req, res, next) {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      throw new AppError(400, 'Invalid user ID');
    }

    const tenantId = req.user.tenantId;
    const user = await User.findOne({ _id: userId, tenantId })
      .select('+avatarFile')
      .lean();

    if (!user || !user.avatarFile) {
      throw new AppError(404, 'Avatar not found');
    }

    const filePath = path.join(getTenantAvatarDir(tenantId), path.basename(user.avatarFile));
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, 'Avatar file not found');
    }

    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  updateProfile,
  updateOrganization,
  uploadAvatar,
  removeAvatar,
  getTenantAvatar,
};
