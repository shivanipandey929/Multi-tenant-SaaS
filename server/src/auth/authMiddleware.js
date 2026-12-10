const {
  requireAuth,
  requireRole,
  getContext,
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  extractTokenFromRequest,
  resolveContextFromToken,
} = require('../integration/auth.adapter');
const { ROLES } = require('../constants/roles');

const authenticateAndScopeTenant = requireAuth();
const requireTenantAdmin = requireRole(ROLES.TENANT_ADMIN);

module.exports = {
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  extractTokenFromRequest,
  resolveActiveUserFromToken: resolveContextFromToken,
  authenticateAndScopeTenant,
  requireTenantAdmin,
  getContext,
};
