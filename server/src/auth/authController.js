const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const env = require('../config/env');
const { ROLES, ROLE_LABELS } = require('../constants/roles');
const { runWithTenantContext } = require('../utils/tenantContextStore');
const { sendPasswordResetEmail } = require('../utils/mailer');
const { AppError } = require('../utils/errors');
const {
  registerOrganizationSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('./authSchemas');
const {
  signAuthToken,
  getCookieOptions,
  extractTokenFromRequest,
  resolveActiveUserFromToken,
} = require('./authMiddleware');

function buildSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'org'}-${suffix}`;
}

function sanitizeUser(userDoc) {
  return {
    _id: userDoc._id,
    tenantId: userDoc.tenantId,
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    roleLabel: ROLE_LABELS[userDoc.role] || userDoc.role,
    avatarUrl: userDoc.avatarUrl || null,
    themePreference: userDoc.themePreference || 'light',
    createdAt: userDoc.createdAt,
  };
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

async function registerOrganization(req, res, next) {
  try {
    const validated = registerOrganizationSchema.parse(req.body);

    const existingUser = await User.findOne(
      { email: validated.email },
      null,
      { skipTenantCheck: true }
    )
      .select('_id')
      .lean();

    if (existingUser) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const tenant = await Tenant.create({
      name: validated.organizationName,
      slug: buildSlug(validated.organizationName),
    });

    let adminUser;
    try {
      const passwordHash = await bcrypt.hash(validated.password, 10);
      adminUser = await runWithTenantContext(
        { tenantId: String(tenant._id), role: ROLES.TENANT_ADMIN },
        () =>
          User.create({
            tenantId: tenant._id,
            name: validated.adminName,
            email: validated.email,
            passwordHash,
            role: ROLES.TENANT_ADMIN,
          })
      );
    } catch (err) {
      await Tenant.findByIdAndDelete(tenant._id);
      throw err;
    }

    const token = signAuthToken({
      userId: String(adminUser._id),
      tenantId: String(tenant._id),
      role: adminUser.role,
      tokenVersion: adminUser.tokenVersion || 0,
    });

    res.cookie(env.cookieName, token, getCookieOptions(true));

    return res.status(201).json({
      data: {
        user: sanitizeUser(adminUser),
        tenant: {
          _id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const validated = loginSchema.parse(req.body);

    const user = await User.findOne(
      { email: validated.email },
      null,
      { skipTenantCheck: true }
    ).select('+passwordHash');

    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new AppError(403, 'Your account has been deactivated by an administrator');
    }

    const passwordMatches = await bcrypt.compare(validated.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError(401, 'Invalid email or password');
    }

    const tenant = await Tenant.findById(user.tenantId).lean();
    if (!tenant || !tenant.isActive) {
      throw new AppError(403, 'Organization workspace is inactive');
    }

    const expiresIn = validated.rememberMe ? '30d' : '12h';
    const token = signAuthToken(
      {
        userId: String(user._id),
        tenantId: String(tenant._id),
        role: user.role,
        tokenVersion: user.tokenVersion || 0,
      },
      expiresIn
    );

    res.cookie(env.cookieName, token, getCookieOptions(validated.rememberMe));

    return res.json({
      data: {
        user: sanitizeUser(user),
        tenant: {
          _id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

function logout(req, res) {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
  return res.json({ message: 'Logged out successfully' });
}

async function logoutAllDevices(req, res, next) {
  try {
    await User.findOneAndUpdate(
      { _id: req.user.userId, tenantId: req.user.tenantId },
      { $inc: { tokenVersion: 1 } }
    );

    res.clearCookie(env.cookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.cookieSecure,
      path: '/',
    });

    return res.json({ message: 'Signed out from all devices' });
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const validated = forgotPasswordSchema.parse(req.body);

    const user = await User.findOne(
      { email: validated.email, isActive: true },
      null,
      { skipTenantCheck: true }
    );

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await runWithTenantContext({ tenantId: String(user.tenantId) }, () =>
        User.findOneAndUpdate(
          { _id: user._id, tenantId: user.tenantId },
          {
            $set: {
              resetPasswordTokenHash: tokenHash,
              resetPasswordExpiresAt: expiresAt,
            },
          }
        )
      );

      const resetUrl = `${env.clientOrigin}/reset-password?token=${rawToken}`;
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    }

    return res.json({
      message: 'If an active account matches that email, a password reset link has been sent.',
    });
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const validated = resetPasswordSchema.parse(req.body);
    const tokenHash = hashResetToken(validated.token);

    const user = await User.findOne(
      {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { $gt: new Date() },
        isActive: true,
      },
      null,
      { skipTenantCheck: true }
    ).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      throw new AppError(400, 'Reset link is invalid or has expired');
    }

    const passwordHash = await bcrypt.hash(validated.password, 10);

    await runWithTenantContext({ tenantId: String(user.tenantId) }, () =>
      User.findOneAndUpdate(
        { _id: user._id, tenantId: user.tenantId },
        {
          $set: {
            passwordHash,
            resetPasswordTokenHash: null,
            resetPasswordExpiresAt: null,
          },
          $inc: { tokenVersion: 1 },
        }
      )
    );

    return res.json({
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
}

async function getCurrentSession(req, res, next) {
  try {
    const [user, tenant] = await Promise.all([
      User.findOne({
        _id: req.user.userId,
        tenantId: req.user.tenantId,
        isActive: true,
      })
        .select('-passwordHash')
        .lean(),
      Tenant.findById(req.user.tenantId).lean(),
    ]);

    if (!user || !tenant || !tenant.isActive) {
      res.clearCookie(env.cookieName, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.cookieSecure,
        path: '/',
      });
      throw new AppError(401, 'Session is no longer valid');
    }

    return res.json({
      data: {
        user: sanitizeUser(user),
        tenant: {
          _id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Silent session check returning 200 { data: null } when unauthenticated,
 * avoiding 401 console errors when guest users open /login or /register.
 */
async function getOptionalSession(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return res.json({ data: null });
    }

    let activeUser = null;
    try {
      activeUser = await resolveActiveUserFromToken(token);
    } catch {
      activeUser = null;
    }

    if (!activeUser) {
      return res.json({ data: null });
    }

    const [user, tenant] = await Promise.all([
      User.findOne(
        { _id: activeUser.userId || activeUser._id, tenantId: activeUser.tenantId, isActive: true },
        null,
        { skipTenantCheck: true }
      )
        .select('-passwordHash')
        .lean(),
      Tenant.findById(activeUser.tenantId).lean(),
    ]);

    if (!user || !tenant || !tenant.isActive || tenant.status === 'suspended') {
      return res.json({ data: null });
    }

    return res.json({
      data: {
        user: sanitizeUser(user),
        tenant: {
          _id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerOrganization,
  login,
  logout,
  logoutAllDevices,
  forgotPassword,
  resetPassword,
  getCurrentSession,
  getOptionalSession,
  sanitizeUser,
  hashResetToken,
};
