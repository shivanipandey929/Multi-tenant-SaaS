const mongoose = require('mongoose');
const { getTenantContext } = require('../utils/tenantContextStore');

class TenantIsolationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TenantIsolationError';
    this.statusCode = 500;
  }
}

/**
 * Strip tenantId from update payloads so a document can never be reassigned
 * to another tenant through an update operation.
 */
function sanitizeUpdatePayload(update) {
  if (!update || typeof update !== 'object') return;
  delete update.tenantId;
  if (update.$set && typeof update.$set === 'object') {
    delete update.$set.tenantId;
  }
  if (update.$unset && typeof update.$unset === 'object') {
    delete update.$unset.tenantId;
  }
}

/**
 * Mongoose plugin that guarantees every query, update, delete, count, and
 * aggregation on a tenant-owned collection is strictly scoped to a single tenantId.
 */
function tenantIsolationPlugin(schema) {
  const queryHooks = [
    'find',
    'findOne',
    'findOneAndUpdate',
    'findOneAndDelete',
    'findOneAndReplace',
    'countDocuments',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
  ];

  queryHooks.forEach((hook) => {
    schema.pre(hook, function enforceTenantScope(next) {
      const options = this.getOptions ? this.getOptions() : {};
      if (options.skipTenantCheck) {
        return next();
      }

      const context = getTenantContext();
      const filter = this.getFilter ? this.getFilter() : {};
      const explicitTenantId = filter.tenantId || options.tenantId;
      const contextTenantId = context?.tenantId;

      if (contextTenantId && explicitTenantId && String(explicitTenantId) !== String(contextTenantId)) {
        return next(
          new TenantIsolationError('Cross-tenant filter mismatch detected against active tenant context')
        );
      }

      const resolvedTenantId = contextTenantId || explicitTenantId;
      if (!resolvedTenantId) {
        return next(
          new TenantIsolationError(
            `Tenant isolation violation: missing tenantId on ${hook} query`
          )
        );
      }

      this.where({ tenantId: resolvedTenantId });

      if (typeof this.getUpdate === 'function') {
        sanitizeUpdatePayload(this.getUpdate());
      }

      return next();
    });
  });

  schema.pre('aggregate', function enforceAggregateTenantScope(next) {
    const options = this.options || {};
    if (options.skipTenantCheck) {
      return next();
    }

    const context = getTenantContext();
    const resolvedTenantId = context?.tenantId || options.tenantId;

    if (!resolvedTenantId) {
      return next(
        new TenantIsolationError(
          'Tenant isolation violation: missing tenantId on aggregate pipeline'
        )
      );
    }

    const tenantObjectId =
      resolvedTenantId instanceof mongoose.Types.ObjectId
        ? resolvedTenantId
        : new mongoose.Types.ObjectId(String(resolvedTenantId));

    const pipeline = this.pipeline();
    const firstStage = pipeline[0];
    if (!firstStage || !firstStage.$match || String(firstStage.$match.tenantId) !== String(tenantObjectId)) {
      pipeline.unshift({ $match: { tenantId: tenantObjectId } });
    }

    return next();
  });

  schema.pre('validate', function attachContextTenantOnCreate(next) {
    const context = getTenantContext();
    if (context?.tenantId) {
      if (this.isNew) {
        this.tenantId = context.tenantId;
      } else if (String(this.tenantId) !== String(context.tenantId)) {
        return next(
          new TenantIsolationError('Cannot save document belonging to a different tenant')
        );
      }
    }
    return next();
  });
}

module.exports = {
  tenantIsolationPlugin,
  TenantIsolationError,
};
