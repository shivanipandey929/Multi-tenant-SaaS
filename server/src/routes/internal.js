const express = require('express');
const {
  requireInternalServiceKey,
  getInternalTenantMetrics,
} = require('../controllers/internalController');

const router = express.Router();

router.get('/tenant-metrics', requireInternalServiceKey, getInternalTenantMetrics);

module.exports = router;
