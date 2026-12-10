const express = require('express');
const { authenticateAndScopeTenant } = require('../auth/authMiddleware');
const { writeRateLimiter } = require('../middleware/rateLimiters');
const {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../controllers/notificationsController');

const router = express.Router();

router.use(authenticateAndScopeTenant);

router.get('/', listNotifications);
router.patch('/:id/read', writeRateLimiter, markNotificationRead);
router.post('/read-all', writeRateLimiter, markAllNotificationsRead);

module.exports = router;
