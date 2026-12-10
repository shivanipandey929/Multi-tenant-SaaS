const express = require('express');
const multer = require('multer');
const { authenticateAndScopeTenant, requireTenantAdmin } = require('../auth/authMiddleware');
const { writeRateLimiter } = require('../middleware/rateLimiters');
const {
  updateProfile,
  updateOrganization,
  uploadAvatar,
  removeAvatar,
  getTenantAvatar,
} = require('../controllers/settingsController');

const router = express.Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
});

router.use(authenticateAndScopeTenant);

router.patch('/profile', writeRateLimiter, updateProfile);
router.patch('/organization', requireTenantAdmin, writeRateLimiter, updateOrganization);
router.post('/avatar', writeRateLimiter, avatarUpload.single('avatar'), uploadAvatar);
router.delete('/avatar', writeRateLimiter, removeAvatar);
router.get('/avatar/:userId', getTenantAvatar);

module.exports = router;
