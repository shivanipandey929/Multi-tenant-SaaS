process.env.NODE_ENV = 'test';
process.env.USE_PERSISTENT_LOCAL_DB = 'false';
process.env.JWT_SECRET = 'test-tenantos-jwt-secret';
process.env.COOKIE_SECURE = 'false';

const mongoose = require('mongoose');

beforeAll(async () => {
  await mongoose.connect(process.env.TEST_MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
});
