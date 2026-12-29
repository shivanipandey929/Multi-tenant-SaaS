const fs = require('fs');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDatabase, disconnectDatabase, getDevUriFilePath } = require('../config/db');
const { ROLES } = require('../constants/roles');
const { runWithTenantContext } = require('../utils/tenantContextStore');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const { clearAllCollections } = require('./demoReset');

const daysOffset = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

async function demoSeed() {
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
          // Fallback to connectDatabase
        }
      }
    }

    if (!connectedDirectly) {
      await connectDatabase();
    }

    await clearAllCollections();

    const tenant = await Tenant.create({
      name: 'Acme Workspace (Sample)',
      slug: 'acme-sample',
    });

    const passwordHash = await bcrypt.hash('DemoPass123!', 10);

    await runWithTenantContext({ tenantId: String(tenant._id), role: ROLES.TENANT_ADMIN }, async () => {
      const [admin, engineer, designer] = await User.insertMany([
        {
          tenantId: tenant._id,
          name: 'Shivani Pandey',
          email: 'demo.admin@acmesample.io',
          passwordHash,
          role: ROLES.TENANT_ADMIN,
        },
        {
          tenantId: tenant._id,
          name: 'Arjun Kapoor',
          email: 'arjun@acmesample.io',
          passwordHash,
          role: ROLES.TENANT_USER,
        },
        {
          tenantId: tenant._id,
          name: 'Meera Iyer',
          email: 'meera@acmesample.io',
          passwordHash,
          role: ROLES.TENANT_USER,
        },
      ]);

      const [p1, p2, p3, p4, p5] = await Project.insertMany([
        {
          tenantId: tenant._id,
          title: 'Q4 Creator Reels Launch',
          clientName: 'Lumina Skincare',
          channel: 'Instagram',
          budget: 18000,
          spent: 11200,
          goal: 'Drive 45k reel saves and 3.2x ROAS across creator whitelisting.',
          description: 'Coordinate 12 creator reels, usage rights, and boosted story cutdowns.',
          status: 'Live',
          priority: 'High',
          tags: ['Creator', 'Reels'],
          progress: 50,
          startDate: daysOffset(-6),
          dueDate: daysOffset(2),
          estimatedHours: 42,
          assignedTo: engineer._id,
          createdBy: admin._id,
        },
        {
          tenantId: tenant._id,
          title: 'Holiday Search & Retargeting Sprint',
          clientName: 'Veloce Mobility',
          channel: 'Paid Ads',
          budget: 25000,
          spent: 27400,
          goal: 'Capture high-intent holiday buyers while keeping CPA under $18.',
          description: 'Refresh ad creatives and tighten negative keyword lists.',
          status: 'In Review',
          priority: 'Critical',
          tags: ['Performance', 'Retargeting'],
          progress: 0,
          startDate: daysOffset(-12),
          dueDate: daysOffset(-2),
          estimatedHours: 24,
          assignedTo: admin._id,
          createdBy: admin._id,
        },
        {
          tenantId: tenant._id,
          title: 'Product Walkthrough Series',
          clientName: 'FinStack Cloud',
          channel: 'YouTube',
          budget: 12000,
          spent: 4500,
          goal: 'Publish 4 deep-dive tutorials generating 1,500 trial signups.',
          description: 'Script, record, and optimize end-screen CTAs for mid-funnel viewers.',
          status: 'Planned',
          priority: 'Medium',
          tags: ['Video', 'Product'],
          progress: 0,
          startDate: daysOffset(0),
          dueDate: daysOffset(5),
          estimatedHours: 18,
          assignedTo: designer._id,
          createdBy: admin._id,
        },
        {
          tenantId: tenant._id,
          title: 'VIP Retention Lifecycle Flow',
          clientName: 'Roast & Co.',
          channel: 'Email',
          budget: 6500,
          spent: 6100,
          goal: 'Increase repeat subscription renewals by 18% over 30 days.',
          description: 'Automated 5-part post-purchase sequence with dynamic promo codes.',
          status: 'Completed',
          priority: 'Medium',
          tags: ['CRM', 'Retention'],
          progress: 100,
          startDate: daysOffset(-15),
          dueDate: daysOffset(-3),
          completedAt: daysOffset(-2),
          estimatedHours: 30,
          assignedTo: engineer._id,
          createdBy: admin._id,
        },
        {
          tenantId: tenant._id,
          title: 'Dark-Store Inventory Audit Mode',
          description: 'Offline barcode queue sync while warehouse Wi-Fi reconnects.',
          status: 'On Hold',
          priority: 'Low',
          tags: ['Frontend'],
          progress: 0,
          startDate: daysOffset(-4),
          dueDate: daysOffset(14),
          estimatedHours: 16,
          assignedTo: designer._id,
          createdBy: engineer._id,
        },
      ]);

      await Task.insertMany([
        {
          tenantId: tenant._id,
          projectId: p1._id,
          title: 'Benchmark Redis dispatch queue',
          completed: true,
          assignedTo: engineer._id,
          createdBy: admin._id,
        },
        {
          tenantId: tenant._id,
          projectId: p1._id,
          title: 'Add idempotency key validation',
          completed: false,
          assignedTo: engineer._id,
          createdBy: admin._id,
        },
      ]);

      await Comment.insertMany([
        {
          tenantId: tenant._id,
          projectId: p1._id,
          authorId: admin._id,
          body: 'Let us prioritize p99 latency under 80ms before Friday release.',
        },
        {
          tenantId: tenant._id,
          projectId: p1._id,
          authorId: engineer._id,
          body: 'Redis benchmark is done; moving onto idempotency middleware next.',
        },
      ]);

      await Activity.insertMany([
        {
          tenantId: tenant._id,
          userId: admin._id,
          action: 'created',
          projectId: p1._id,
          projectTitle: p1.title,
          details: 'In Progress • High priority',
          timestamp: daysOffset(-5),
        },
        {
          tenantId: tenant._id,
          userId: engineer._id,
          action: 'task_updated',
          projectId: p1._id,
          projectTitle: p1.title,
          details: 'Completed task "Benchmark Redis dispatch queue"',
          timestamp: daysOffset(-1),
        },
        {
          tenantId: tenant._id,
          userId: engineer._id,
          action: 'comment_added',
          projectId: p1._id,
          projectTitle: p1.title,
          details: 'Redis benchmark is done; moving onto idempotency middleware next.',
          timestamp: new Date(Date.now() - 15 * 60 * 1000),
        },
        {
          tenantId: tenant._id,
          userId: admin._id,
          action: 'status_changed',
          projectId: p4._id,
          projectTitle: p4.title,
          details: 'In Progress → Completed',
          timestamp: daysOffset(-2),
        },
      ]);

      await Notification.create({
        tenantId: tenant._id,
        userId: admin._id,
        actorId: engineer._id,
        type: 'comment',
        title: `New comment on ${p1.title}`,
        message: 'Redis benchmark is done; moving onto idempotency middleware next.',
        projectId: p1._id,
      });
    });

    console.log('[demo:seed] Sample organization seeded:');
    console.log('  Organization: Acme Workspace (Sample)');
    console.log('  Admin login:  demo.admin@acmesample.io / DemoPass123!');
    console.log('  Member login: arjun@acmesample.io / DemoPass123!');
  } catch (err) {
    console.error('[demo:seed] Failed:', err.message);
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
  demoSeed();
}

module.exports = { demoSeed };
