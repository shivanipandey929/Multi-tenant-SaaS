const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const mongoServer = await MongoMemoryServer.create({
    instance: {
      launchTimeout: 30000,
    },
  });
  process.env.TEST_MONGODB_URI = mongoServer.getUri();
  globalThis.__MONGOD__ = mongoServer;
};
