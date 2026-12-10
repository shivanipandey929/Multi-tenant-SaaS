const express = require('express');
const { authRateLimiter } = require('../middleware/rateLimiters');
const { authenticateAndScopeTenant } = require('./authMiddleware');
const {
  registerOrganization,
  login,
  logout,
  logoutAllDevices,
  forgotPassword,
  resetPassword,
  getCurrentSession,
  getOptionalSession,
} = require('./authController');

const router = express.Router();

router.post('/register', authRateLimiter, registerOrganization);
router.post('/login', authRateLimiter, login);
router.post('/logout', logout);
router.post('/logout-all', authenticateAndScopeTenant, logoutAllDevices);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/reset-password', authRateLimiter, resetPassword);
router.get('/session', getOptionalSession);
router.get('/me', authenticateAndScopeTenant, getCurrentSession);

module.exports = router;
