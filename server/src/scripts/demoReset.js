const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDatabase, disconnectDatabase, getDevUriFilePath } = require('../config/db');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');

async function clearAllCollections() {
  await Promise.all([
    Notification.deleteMany({}, { skipTenantCheck: true }),
    Comment.deleteMany({}, { skipTenantCheck: true }),
    Task.deleteMany({}, { skipTenantCheck: true }),
    Activity.deleteMany({}, { skipTenantCheck: true }),
    Project.deleteMany({}, { skipTenantCheck: true }),
    User.deleteMany({}, { skipTenantCheck: true }),
    Tenant.deleteMany({}),
  ]);
}

async function demoReset() {
  let connectedDirectly = false;

  try {
    const devUriFile = getDevUriFilePath();

    if (!env.mongodbUri && fs.existsSync(devUriFile)) {
      const liveUri = fs.readFileSync(devUriFile, 'utf8').trim();
      if (liveUri) {
        try {
          await mongoose.connect(liveUri, { serverSelectionTimeoutMS: 2500 });
          connectedDirectly = true;
        } catch {
          try {
            fs.unlinkSync(devUriFile);
          } catch {
            // Ignore cleanup failure
          }
        }
      }
    }

    if (!connectedDirectly) {
      await connectDatabase();
    }

    await clearAllCollections();
    const avatarDir = path.join(env.uploadsPath, 'avatars');
    if (fs.existsSync(avatarDir)) {
      fs.rmSync(avatarDir, { recursive: true, force: true });
    }
    console.log(
      '[demo:reset] Database wiped cleanly. 0 tenants, 0 users, 0 projects, 0 tasks, 0 comments, 0 activities, 0 notifications.'
    );
  } catch (err) {
    console.error('[demo:reset] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (connectedDirectly) {
      await mongoose.disconnect();
    } else {
      await disconnectDatabase();
    }
  }
}

if (require.main === module) {
  demoReset();
}

module.exports = { demoReset, clearAllCollections };
