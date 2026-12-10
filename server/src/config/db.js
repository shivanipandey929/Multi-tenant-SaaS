const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('./env');

let localMongoServer = null;

function getDevUriFilePath() {
  return path.resolve(env.localDbPath, '../dev-mongo-uri.txt');
}

/**
 * Connect to MongoDB using MONGODB_URI when configured.
 * When MONGODB_URI is empty in local development, launches a disk-persisted
 * WiredTiger mongod instance via mongodb-memory-server so data survives restarts.
 */
async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongodbUri;

  if (!uri && env.usePersistentLocalDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const isTest = env.nodeEnv === 'test';

    if (!isTest) {
      fs.mkdirSync(env.localDbPath, { recursive: true });
    }

    localMongoServer = await MongoMemoryServer.create({
      instance: isTest
        ? { launchTimeout: 30000 }
        : {
            dbPath: env.localDbPath,
            storageEngine: 'wiredTiger',
            launchTimeout: 30000,
          },
    });
    uri = localMongoServer.getUri();
    if (!isTest) {
      fs.writeFileSync(getDevUriFilePath(), uri, 'utf8');
      console.log(`[DB] Connected to persistent local MongoDB (${env.localDbPath})`);
    }
  }

  if (!uri) {
    throw new Error('MONGODB_URI is required when USE_PERSISTENT_LOCAL_DB is false');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (localMongoServer) {
    await localMongoServer.stop();
    localMongoServer = null;
    try {
      fs.unlinkSync(getDevUriFilePath());
    } catch {
      // Ignore if file already removed
    }
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDevUriFilePath,
};
