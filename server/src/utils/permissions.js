const { ROLES } = require('../constants/roles');

function extractId(ref) {
  if (!ref) return null;
  return String(ref._id || ref);
}

/**
 * Determine whether the authenticated user can perform an action on a tenant record.
 * - Tenant Admin: can edit and delete any project in their tenant.
 * - Tenant User: can edit projects they created OR are assigned to; cannot delete.
 */
function canModifyRecord(user, record, action) {
  if (!user || !record) return false;

  if (user.role === ROLES.TENANT_ADMIN) {
    return true;
  }

  if (user.role === ROLES.TENANT_USER) {
    if (action === 'delete') {
      return false;
    }
    if (action === 'edit') {
      const userId = String(user.userId);
      const isCreator = extractId(record.createdBy) === userId;
      const isAssignee = extractId(record.assignedTo) === userId;
      return isCreator || isAssignee;
    }
  }

  return false;
}

module.exports = {
  canModifyRecord,
};
