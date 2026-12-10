const ROLES = Object.freeze({
  TENANT_ADMIN: 'tenant_admin',
  TENANT_USER: 'tenant_user',
});

const ROLE_LABELS = Object.freeze({
  [ROLES.TENANT_ADMIN]: 'Tenant Admin',
  [ROLES.TENANT_USER]: 'Tenant User',
});

module.exports = {
  ROLES,
  ROLE_LABELS,
};
