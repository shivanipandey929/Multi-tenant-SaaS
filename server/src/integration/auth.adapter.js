const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { runWithTenantContext } = require('../utils/tenantContextStore');
const { AppError } = require('../utils/errors');
const { isTenantActive } = require('./tenant.adapter');

const VALID_ROLES = new Set(Object.values(ROLES));

function signAuthToken(payload, expiresIn = env.jwtExpiresIn) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn });
}

function verifyAuthToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function getCookieOptions(rememberMe = true) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  };
  if (rememberMe) {
    opts.maxAge = 30 * 24 * 60 * 60 * 1000;
  }
  return opts;
}

function extractTokenFromRequest(req) {
  let token = req.cookies?.[env.cookieName];
  if (!token) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }
  return token || null;
}

function parseClaims(decoded) {
  const userId = decoded?.[env.jwtClaimUserId] || decoded?.userId || decoded?.sub;
  const tenantId = decoded?.[env.jwtClaimTenantId] || decoded?.tenantId;
  const role = decoded?.[env.jwtClaimRole] || decoded?.role;
  const name = decoded?.[env.jwtClaimName] || decoded?.name || '';
  return { userId, tenantId, role, name, tokenVersion: decoded?.tokenVersion ?? 0 };
}

async function resolveContextFromToken(token) {
  const decoded = verifyAuthToken(token);
  const claims = parseClaims(decoded);

  if (!claims.userId || !claims.tenantId || !VALID_ROLES.has(claims.role)) {
    return null;
  }

  if (env.authMode === 'external') {
    return {
      userId: String(claims.userId),
      tenantId: String(claims.tenantId),
      role: claims.role,
      name: claims.name,
    };
  }

  const activeUser = await User.findOne(
    {
      _id: claims.userId,
      tenantId: claims.tenantId,
      isActive: true,
    },
    null,
    { skipTenantCheck: true }
  )
    .select('_id tenantId role name tokenVersion')
    .lean();

  if (!activeUser) return null;
  if (claims.tokenVersion !== (activeUser.tokenVersion || 0)) return null;

  return {
    userId: String(activeUser._id),
    tenantId: String(activeUser.tenantId),
    role: activeUser.role,
    name: activeUser.name,
  };
}

/**
 * Return the authenticated user context attached to the request.
 */
function getContext(req) {
  return req.user || null;
}

/**
 * Express middleware that verifies the JWT (local or external Module 1 mode),
 * checks tenant active/suspended status via tenant.adapter, attaches
 * { userId, tenantId, role, name } to req.user, and runs downstream inside
 * AsyncLocalStorage tenant context.
 */
function requireAuth() {
  return async function authMiddleware(req, res, next) {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHENTICATED'));
    }

    try {
      const ctx = await resolveContextFromToken(token);
      if (!ctx) {
        return next(new AppError(401, 'Invalid or expired session', 'INVALID_SESSION'));
      }

      const tenantActive = await isTenantActive(ctx.tenantId);
      if (!tenantActive) {
        return next(
          new AppError(
            403,
            'This organization workspace is suspended',
            'TENANT_SUSPENDED'
          )
        );
      }

      req.user = ctx;
      return runWithTenantContext(ctx, () => next());
    } catch (err) {
      if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
        return next(new AppError(401, 'Invalid or expired session', 'INVALID_SESSION'));
      }
      return next(err);
    }
  };
}

/**
 * Role guard middleware.
 */
function requireRole(...roles) {
  const allowed = new Set(roles);
  return function roleMiddleware(req, res, next) {
    if (!req.user || !allowed.has(req.user.role)) {
      return next(
        new AppError(403, 'You do not have permission to perform this action', 'FORBIDDEN')
      );
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
  getContext,
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  extractTokenFromRequest,
  resolveContextFromToken,
};
