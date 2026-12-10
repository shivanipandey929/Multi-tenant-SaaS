const express = require('express');
const { authenticateAndScopeTenant, requireTenantAdmin } = require('../auth/authMiddleware');
const { writeRateLimiter } = require('../middleware/rateLimiters');
const {
  listTeamMembers,
  addTeamMember,
  updateTeamMember,
} = require('../controllers/teamController');

const router = express.Router();

router.use(authenticateAndScopeTenant);

router.get('/', listTeamMembers);
router.post('/', requireTenantAdmin, writeRateLimiter, addTeamMember);
router.patch('/:id', requireTenantAdmin, writeRateLimiter, updateTeamMember);

module.exports = router;
