const express = require('express');
const { requireAuth } = require('../integration/auth.adapter');
const {
  getWorkspaceSummary,
  getWorkspaceTrends,
  getWorkspaceWorkload,
  getMyWork,
  getWorkspaceActivity,
  getWorkspaceMembers,
} = require('../controllers/workspaceController');
const { exportRecordsCsv } = require('../controllers/recordsController');

const router = express.Router();

router.use(requireAuth());

router.get('/summary', getWorkspaceSummary);
router.get('/trends', getWorkspaceTrends);
router.get('/workload', getWorkspaceWorkload);
router.get('/my-work', getMyWork);
router.get('/activity', getWorkspaceActivity);
router.get('/reports/export.csv', exportRecordsCsv);
router.get('/members', getWorkspaceMembers);

module.exports = router;
