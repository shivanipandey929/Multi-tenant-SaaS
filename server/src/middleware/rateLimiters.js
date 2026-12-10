const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const writeRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    error: 'Too many write requests. Please slow down and try again shortly.',
  },
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    error: 'Too many authentication attempts. Please try again in a few minutes.',
  },
});

module.exports = { writeRateLimiter, authRateLimiter };
