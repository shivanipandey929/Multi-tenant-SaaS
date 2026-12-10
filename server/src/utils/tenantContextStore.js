const { AsyncLocalStorage } = require('async_hooks');

const tenantStorage = new AsyncLocalStorage();

/**
 * Run a callback inside an isolated tenant context.
 * @param {{ tenantId: string, userId?: string, role?: string }} context
 * @param {Function} fn
 */
function runWithTenantContext(context, fn) {
  return tenantStorage.run(context, fn);
}

/**
 * Retrieve the active request's tenant context, if any.
 */
function getTenantContext() {
  return tenantStorage.getStore() || null;
}

module.exports = {
  runWithTenantContext,
  getTenantContext,
};
