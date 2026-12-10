const Tenant = require('../models/Tenant');
const User = require('../models/User');

/**
 * Module 2 Integration Adapter for Tenant & Membership lookups.
 * Currently backed by local Tenant & User collections; swap this file
 * when integrating Module 2's Tenant/Membership service.
 */
async function getTenant(tenantId) {
  if (!tenantId) return null;
  return Tenant.findById(tenantId).select('_id name slug status isActive createdAt').lean();
}

async function isTenantActive(tenantId) {
  const tenant = await getTenant(tenantId);
  if (!tenant) return false;
  return tenant.isActive !== false && tenant.status !== 'suspended';
}

async function listTenantMembers(tenantId) {
  if (!tenantId) return [];
  return User.find({ tenantId, isActive: true }, null, { skipTenantCheck: true })
    .select('_id tenantId name email role avatarUrl isActive')
    .sort({ name: 1 })
    .lean();
}

module.exports = {
  getTenant,
  isTenantActive,
  listTenantMembers,
};
