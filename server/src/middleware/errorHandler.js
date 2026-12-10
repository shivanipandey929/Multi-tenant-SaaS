const { ZodError } = require('zod');
const env = require('../config/env');
const { TenantIsolationError } = require('../plugins/tenantIsolation');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: 'ENDPOINT_NOT_FOUND',
    message: 'Endpoint not found',
  });
}

function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fieldErrors = {};
    err.issues.forEach((issue) => {
      const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    });

    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: fieldErrors,
    });
  }

  if (err instanceof TenantIsolationError) {
    return res.status(500).json({
      success: false,
      code: 'TENANT_ISOLATION_ERROR',
      message: 'Tenant isolation safeguard triggered',
    });
  }

  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 2 MB size limit'
        : err.message || 'Invalid file upload';
    return res.status(400).json({
      success: false,
      code: 'FILE_UPLOAD_ERROR',
      message,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_ID',
      message: 'Invalid identifier format',
    });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  const payload = {
    success: false,
    code: err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error(`[Error ${statusCode}] ${req.method} ${req.originalUrl}: ${err.message}`);
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
