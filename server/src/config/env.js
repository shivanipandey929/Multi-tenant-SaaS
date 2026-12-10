const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseBool = (value, defaultValue) => {
  if (value === undefined || value === null || value === '') return defaultValue;
  return String(value).toLowerCase() === 'true';
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  usePersistentLocalDb: parseBool(process.env.USE_PERSISTENT_LOCAL_DB, !process.env.MONGODB_URI),
  localDbPath: process.env.LOCAL_DB_PATH || path.resolve(__dirname, '../../.data/mongo'),
  uploadsPath: process.env.UPLOADS_PATH || path.resolve(__dirname, '../../uploads'),
  jwtSecret: process.env.JWT_SECRET || 'dev-tenantos-jwt-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.AUTH_COOKIE_NAME || 'tenantos_token',
  cookieSecure: parseBool(process.env.COOKIE_SECURE, process.env.NODE_ENV === 'production'),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  authMode: process.env.AUTH_MODE === 'external' ? 'external' : 'local',
  jwtClaimUserId: process.env.JWT_CLAIM_USER_ID || 'userId',
  jwtClaimTenantId: process.env.JWT_CLAIM_TENANT_ID || 'tenantId',
  jwtClaimRole: process.env.JWT_CLAIM_ROLE || 'role',
  jwtClaimName: process.env.JWT_CLAIM_NAME || 'name',
  internalApiKey: process.env.INTERNAL_API_KEY || 'dev-internal-analytics-key',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'no-reply@tenantos.local',
};

module.exports = env;
