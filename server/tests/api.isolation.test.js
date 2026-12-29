const request = require('supertest');
const { createApp } = require('../src/app');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');
const Comment = require('../src/models/Comment');
const Activity = require('../src/models/Activity');
const Notification = require('../src/models/Notification');
const { ROLES } = require('../src/constants/roles');

describe('API, Real Auth, Subtasks, Comments, Notifications, Settings & Isolation', () => {
  const app = createApp();

  beforeEach(async () => {
    await Promise.all([
      Notification.deleteMany({}, { skipTenantCheck: true }),
      Comment.deleteMany({}, { skipTenantCheck: true }),
      Task.deleteMany({}, { skipTenantCheck: true }),
      Activity.deleteMany({}, { skipTenantCheck: true }),
      Project.deleteMany({}, { skipTenantCheck: true }),
      User.deleteMany({}, { skipTenantCheck: true }),
      Tenant.deleteMany({}),
    ]);
  });

  async function registerOrg(orgName, adminName, email, password = 'Password123!') {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send({
      organizationName: orgName,
      adminName,
      email,
      password,
    });
    expect(res.status).toBe(201);
    return {
      agent,
      user: res.body.data.user,
      tenant: res.body.data.tenant,
    };
  }

  test('Onboarding, trends, 30-day chart, workload, tasks progress, comments, and notifications work live', async () => {
    const orgA = await registerOrg('Alpha Studio', 'Aarav', 'aarav@alpha.io');

    // Starts with 0 projects & onboarding step 0/4
    const initial = await orgA.agent.get('/api/workspace/summary');
    expect(initial.status).toBe(200);
    expect(initial.body.data.totalRecords).toBe(0);
    expect(initial.body.data.onboarding.completedSteps).toBe(0);
    expect(initial.body.data.createdVsCompleted30d).toHaveLength(30);

    // Invite Priya
    const addPriya = await orgA.agent.post('/api/team').send({
      name: 'Priya',
      email: 'priya@alpha.io',
      password: 'Password123!',
      role: ROLES.TENANT_USER,
    });
    expect(addPriya.status).toBe(201);
    const priyaId = addPriya.body.data._id;

    // Create project assigned to Priya (triggers assigned notification for Priya)
    const projRes = await orgA.agent.post('/api/records').send({
      title: 'Subtask Driven Project',
      status: 'In Progress',
      priority: 'High',
      tags: ['Backend', 'Security'],
      estimatedHours: 16,
      assignedTo: priyaId,
    });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data._id;

    // Add 2 tasks -> tick 1 -> progress becomes 50%
    const t1 = await orgA.agent.post(`/api/records/${projectId}/tasks`).send({
      title: 'Design schema',
      assignedTo: priyaId,
    });
    expect(t1.status).toBe(201);
    expect(t1.body.progress).toBe(0);

    const t2 = await orgA.agent.post(`/api/records/${projectId}/tasks`).send({
      title: 'Write tests',
    });
    expect(t2.status).toBe(201);

    const tickT1 = await orgA.agent
      .patch(`/api/records/${projectId}/tasks/${t1.body.data._id}`)
      .send({ completed: true });
    expect(tickT1.status).toBe(200);
    expect(tickT1.body.progress).toBe(50);

    // Priya logs in, sees assignment notification, posts comment, marks notification read
    const priyaAgent = request.agent(app);
    const priyaLogin = await priyaAgent.post('/api/auth/login').send({
      email: 'priya@alpha.io',
      password: 'Password123!',
    });
    expect(priyaLogin.status).toBe(200);

    const priyaNotifs = await priyaAgent.get('/api/notifications');
    expect(priyaNotifs.status).toBe(200);
    expect(priyaNotifs.body.unreadCount).toBeGreaterThanOrEqual(1);
    const firstNotifId = priyaNotifs.body.data[0]._id;

    const markRead = await priyaAgent.patch(`/api/notifications/${firstNotifId}/read`);
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.read).toBe(true);

    // Priya comments on project (triggers comment notification for Aarav)
    const c1 = await priyaAgent.post(`/api/records/${projectId}/comments`).send({
      body: 'Starting implementation now.',
    });
    expect(c1.status).toBe(201);

    // Priya edits own comment
    const editC1 = await priyaAgent
      .patch(`/api/records/${projectId}/comments/${c1.body.data._id}`)
      .send({ body: 'Implementation underway.' });
    expect(editC1.status).toBe(200);
    expect(editC1.body.data.editedAt).toBeTruthy();

    // Aarav cannot edit Priya's comment (403)
    const adminEditPriyaComment = await orgA.agent
      .patch(`/api/records/${projectId}/comments/${c1.body.data._id}`)
      .send({ body: 'Hijack' });
    expect(adminEditPriyaComment.status).toBe(403);

    // Aarav sees comment notification & project activities
    const aaravNotifs = await orgA.agent.get('/api/notifications');
    expect(aaravNotifs.body.data.some((n) => n.type === 'comment')).toBe(true);
    await orgA.agent.post('/api/notifications/read-all');
    const aaravNotifsAfter = await orgA.agent.get('/api/notifications');
    expect(aaravNotifsAfter.body.unreadCount).toBe(0);

    const projActivities = await orgA.agent.get(`/api/records/${projectId}/activities`);
    expect(projActivities.status).toBe(200);
    expect(projActivities.body.data.length).toBeGreaterThanOrEqual(4);

    // Mark project completed -> onboarding hits 4/4
    await orgA.agent.patch(`/api/records/${projectId}`).send({ status: 'Completed' });
    const summaryDone = await orgA.agent.get('/api/workspace/summary');
    expect(summaryDone.body.data.onboarding.isComplete).toBe(true);
    expect(summaryDone.body.data.memberWorkload.length).toBe(2);

    // Delete subtask updates progress back to 100% (1/1 remaining completed task)
    const delTask = await orgA.agent.delete(`/api/records/${projectId}/tasks/${t2.body.data._id}`);
    expect(delTask.status).toBe(200);
    expect(delTask.body.progress).toBe(100);
  });

  test('Bulk actions, CSV export, Team role/deactivation, and Settings work with role checks', async () => {
    const orgA = await registerOrg('Alpha Studio', 'Aarav', 'aarav@alpha.io');

    const priyaAdd = await orgA.agent.post('/api/team').send({
      name: 'Priya',
      email: 'priya@alpha.io',
      password: 'Password123!',
      role: ROLES.TENANT_USER,
    });
    const priyaId = priyaAdd.body.data._id;

    const p1 = await orgA.agent.post('/api/records').send({
      title: 'Bulk Item 1',
      status: 'Planned',
      priority: 'High',
    });
    const p2 = await orgA.agent.post('/api/records').send({
      title: 'Bulk Item 2',
      status: 'Planned',
      priority: 'Low',
    });

    // Bulk status update
    const bulkStatus = await orgA.agent.post('/api/records/bulk').send({
      ids: [p1.body.data._id, p2.body.data._id],
      action: 'status',
      status: 'In Progress',
    });
    expect(bulkStatus.status).toBe(200);

    // CSV Export
    const csvRes = await orgA.agent.get('/api/records/export?priority=High');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('Bulk Item 1');
    expect(csvRes.text).not.toContain('Bulk Item 2');

    // Settings: profile theme & org name
    const themeRes = await orgA.agent.patch('/api/settings/profile').send({
      name: 'Aarav M.',
      themePreference: 'dark',
    });
    expect(themeRes.status).toBe(200);
    expect(themeRes.body.data.user.themePreference).toBe('dark');

    const orgRename = await orgA.agent.patch('/api/settings/organization').send({
      name: 'Alpha Studio Global',
    });
    expect(orgRename.status).toBe(200);
    expect(orgRename.body.data.tenant.name).toBe('Alpha Studio Global');

    // Priya cannot rename org (403)
    const priyaAgent = request.agent(app);
    await priyaAgent.post('/api/auth/login').send({
      email: 'priya@alpha.io',
      password: 'Password123!',
    });
    const priyaOrgRename = await priyaAgent
      .patch('/api/settings/organization')
      .send({ name: 'Hijacked' });
    expect(priyaOrgRename.status).toBe(403);

    // Admin deactivates Priya -> Priya immediately blocked from API & login
    const deactivate = await orgA.agent.patch(`/api/team/${priyaId}`).send({
      isActive: false,
    });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.isActive).toBe(false);

    const priyaBlocked = await priyaAgent.get('/api/records');
    expect(priyaBlocked.status).toBe(401);

    const priyaRelogin = await priyaAgent.post('/api/auth/login').send({
      email: 'priya@alpha.io',
      password: 'Password123!',
    });
    expect(priyaRelogin.status).toBe(403);

    // Bulk delete
    const bulkDelete = await orgA.agent.post('/api/records/bulk').send({
      ids: [p1.body.data._id, p2.body.data._id],
      action: 'delete',
    });
    expect(bulkDelete.status).toBe(200);
  });

  test('Strict Cross-Tenant Isolation across ALL new endpoints (projects, tasks, comments, notifications, bulk, team, export)', async () => {
    const orgA = await registerOrg('Org Alpha', 'Admin A', 'admin-a@alpha.io');
    const orgB = await registerOrg('Org Beta', 'Admin B', 'admin-b@beta.io');

    const memberA = await orgA.agent.post('/api/team').send({
      name: 'Member A',
      email: 'member-a@alpha.io',
      password: 'Password123!',
      role: ROLES.TENANT_USER,
    });
    const memberAId = memberA.body.data._id;

    const projA = await orgA.agent.post('/api/records').send({
      title: 'Alpha Confidential Project',
      status: 'In Progress',
      priority: 'High',
      assignedTo: memberAId,
    });
    const projAId = projA.body.data._id;

    const taskA = await orgA.agent.post(`/api/records/${projAId}/tasks`).send({
      title: 'Alpha Secret Task',
    });
    const taskAId = taskA.body.data._id;

    const commentA = await orgA.agent.post(`/api/records/${projAId}/comments`).send({
      body: 'Alpha internal note',
    });
    const commentAId = commentA.body.data._id;

    const memberAAgent = request.agent(app);
    await memberAAgent.post('/api/auth/login').send({
      email: 'member-a@alpha.io',
      password: 'Password123!',
    });
    const notifsA = await memberAAgent.get('/api/notifications');
    const notifAId = notifsA.body.data[0]._id;

    // Org B tries every single cross-tenant endpoint -> 404 or empty
    expect((await orgB.agent.get(`/api/records/${projAId}`)).status).toBe(404);
    expect((await orgB.agent.get(`/api/records/${projAId}/tasks`)).status).toBe(404);
    expect((await orgB.agent.post(`/api/records/${projAId}/tasks`).send({ title: 'X' })).status).toBe(404);
    expect((await orgB.agent.patch(`/api/records/${projAId}/tasks/${taskAId}`).send({ completed: true })).status).toBe(404);
    expect((await orgB.agent.delete(`/api/records/${projAId}/tasks/${taskAId}`)).status).toBe(404);

    expect((await orgB.agent.get(`/api/records/${projAId}/comments`)).status).toBe(404);
    expect((await orgB.agent.post(`/api/records/${projAId}/comments`).send({ body: 'X' })).status).toBe(404);
    expect((await orgB.agent.patch(`/api/records/${projAId}/comments/${commentAId}`).send({ body: 'X' })).status).toBe(404);
    expect((await orgB.agent.delete(`/api/records/${projAId}/comments/${commentAId}`)).status).toBe(404);

    expect((await orgB.agent.get(`/api/records/${projAId}/activities`)).status).toBe(404);
    expect((await orgB.agent.post('/api/records/bulk').send({ ids: [projAId], action: 'delete' })).status).toBe(404);

    expect((await orgB.agent.patch(`/api/team/${memberAId}`).send({ isActive: false })).status).toBe(404);
    expect((await orgB.agent.patch(`/api/notifications/${notifAId}/read`)).status).toBe(404);

    const exportB = await orgB.agent.get('/api/projects/export');
    expect(exportB.status).toBe(200);
    expect(exportB.text).not.toContain('Alpha Confidential Project');

    // Cross-tenant soft-delete, restore, permanent delete, status patch -> 404
    expect((await orgB.agent.patch(`/api/projects/${projAId}/status`).send({ status: 'Completed' })).status).toBe(404);
    expect((await orgB.agent.delete(`/api/projects/${projAId}`)).status).toBe(404);
    expect((await orgB.agent.post(`/api/projects/${projAId}/restore`)).status).toBe(404);
    expect((await orgB.agent.delete(`/api/projects/${projAId}/permanent`)).status).toBe(404);
  });

  test('Archive (soft delete), Restore, Permanent Delete, My Work, Activity, Trends, Workload, Suspended Tenant, and Internal Metrics', async () => {
    const orgA = await registerOrg('Alpha Studio', 'Aarav', 'aarav@alpha.io');
    const orgB = await registerOrg('Beta Studio', 'Rohan', 'rohan@beta.io');

    const projRes = await orgA.agent.post('/api/projects').send({
      title: 'Archive Lifecycle Project',
      status: 'Planned',
      priority: 'High',
      assignedTo: orgA.user._id,
    });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data._id;

    // Quick status endpoint
    const statusRes = await orgA.agent
      .patch(`/api/projects/${projectId}/status`)
      .send({ status: 'In Progress' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('In Progress');

    // Workspace endpoints: trends, workload, my-work, activity, reports/export.csv
    expect((await orgA.agent.get('/api/workspace/trends')).status).toBe(200);
    expect((await orgA.agent.get('/api/workspace/workload')).status).toBe(200);
    const myWork = await orgA.agent.get('/api/workspace/my-work');
    expect(myWork.status).toBe(200);
    expect(myWork.body.data.projects).toHaveLength(1);

    const actRes = await orgA.agent.get('/api/workspace/activity?action=status_changed');
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.length).toBeGreaterThanOrEqual(1);

    const reportCsv = await orgA.agent.get('/api/workspace/reports/export.csv');
    expect(reportCsv.status).toBe(200);
    expect(reportCsv.text).toContain('Archive Lifecycle Project');

    // Soft delete -> moves to archive (excluded from active list, included in archived=true)
    const softDel = await orgA.agent.delete(`/api/projects/${projectId}`);
    expect(softDel.status).toBe(200);
    expect((await orgA.agent.get('/api/projects')).body.data).toHaveLength(0);
    expect((await orgA.agent.get('/api/projects?archived=true')).body.data).toHaveLength(1);

    // Restore -> back in active list
    const restoreRes = await orgA.agent.post(`/api/projects/${projectId}/restore`);
    expect(restoreRes.status).toBe(200);
    expect((await orgA.agent.get('/api/projects')).body.data).toHaveLength(1);

    // Permanent delete -> gone completely
    const permDel = await orgA.agent.delete(`/api/projects/${projectId}/permanent`);
    expect(permDel.status).toBe(200);
    expect((await orgA.agent.get(`/api/projects/${projectId}`)).status).toBe(404);

    // Internal metrics endpoint for Module 4 (requires x-service-api-key, never leaks record titles)
    expect((await request(app).get('/api/internal/tenant-metrics')).status).toBe(401);
    const internalRes = await request(app)
      .get('/api/internal/tenant-metrics')
      .set('x-service-api-key', 'dev-internal-analytics-key');
    expect(internalRes.status).toBe(200);
    expect(internalRes.body.data).toHaveLength(2);
    expect(JSON.stringify(internalRes.body)).not.toContain('Archive Lifecycle Project');

    // Suspended tenant blocks all Module 3 APIs with 403 TENANT_SUSPENDED
    await Tenant.findByIdAndUpdate(orgB.tenant._id, { $set: { status: 'suspended' } });
    const suspendedCall = await orgB.agent.get('/api/projects');
    expect(suspendedCall.status).toBe(403);
    expect(suspendedCall.body.code).toBe('TENANT_SUSPENDED');
  });

  test('Password reset flow, logout-all tokenVersion invalidation, rememberMe, and tenant-scoped avatar upload', async () => {
    const orgA = await registerOrg('Alpha Studio', 'Aarav', 'aarav@alpha.io');
    const orgB = await registerOrg('Beta Studio', 'Rohan', 'rohan@beta.io');

    // Silent session endpoint returns 200 { data: null } for guests and { data: { user, tenant } } for authed
    const guestSession = await request(app).get('/api/auth/session');
    expect(guestSession.status).toBe(200);
    expect(guestSession.body.data).toBeNull();

    // Forgot password generates hashed reset token; reset-password updates password & invalidates old sessions
    const mailer = require('../src/utils/mailer');
    const spy = jest.spyOn(mailer, 'sendPasswordResetEmail');
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'aarav@alpha.io' });
    expect(forgotRes.status).toBe(200);

    // Also test direct token reset flow end-to-end
    const crypto = require('crypto');
    const { hashResetToken } = require('../src/auth/authController');
    const rawToken = crypto.randomBytes(32).toString('hex');
    await User.findOneAndUpdate(
      { email: 'aarav@alpha.io' },
      {
        $set: {
          resetPasswordTokenHash: hashResetToken(rawToken),
          resetPasswordExpiresAt: new Date(Date.now() + 600000),
        },
      },
      { skipTenantCheck: true }
    );

    const badReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'invalid-token-value', password: 'NewPassword123!' });
    expect(badReset.status).toBe(400);

    const goodReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'NewPassword123!' });
    expect(goodReset.status).toBe(200);

    // Old orgA session is now invalidated (tokenVersion incremented)
    expect((await orgA.agent.get('/api/records')).status).toBe(401);

    // Re-login with new password and rememberMe=false (session cookie)
    const freshAgent = request.agent(app);
    const relogin = await freshAgent.post('/api/auth/login').send({
      email: 'aarav@alpha.io',
      password: 'NewPassword123!',
      rememberMe: false,
    });
    expect(relogin.status).toBe(200);

    // Upload valid 1x1 PNG avatar
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
      0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
      0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
      0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
      0x42, 0x60, 0x82,
    ]);

    const badAvatar = await freshAgent
      .post('/api/settings/avatar')
      .attach('avatar', Buffer.from('not-an-image'), 'fake.png');
    expect(badAvatar.status).toBe(400);

    const avatarUp = await freshAgent
      .post('/api/settings/avatar')
      .attach('avatar', pngBytes, 'avatar.png');
    expect(avatarUp.status).toBe(200);
    expect(avatarUp.body.data.user.avatarUrl).toContain(`/api/settings/avatar/${orgA.user._id}`);

    // Same-tenant fetch succeeds; Org B fetch returns 404
    const ownAvatarFetch = await freshAgent.get(`/api/settings/avatar/${orgA.user._id}`);
    expect(ownAvatarFetch.status).toBe(200);

    const crossTenantAvatar = await orgB.agent.get(`/api/settings/avatar/${orgA.user._id}`);
    expect(crossTenantAvatar.status).toBe(404);

    // Log out of all devices invalidates freshAgent too
    const secondSession = request.agent(app);
    await secondSession.post('/api/auth/login').send({
      email: 'aarav@alpha.io',
      password: 'NewPassword123!',
    });
    expect((await secondSession.post('/api/auth/logout-all')).status).toBe(200);
    expect((await freshAgent.get('/api/records')).status).toBe(401);

    spy.mockRestore();
  });

  test('Campaign fields, attachments, @mentions, and Socket.IO cross-tenant isolation', async () => {
    const http = require('http');
    const { io: ioClient } = require('socket.io-client');
    const { initSocketServer } = require('../src/realtime/socketServer');

    const orgA = await registerOrg('Pulse Media', 'Maya Admin', 'maya@pulse.io');
    const orgB = await registerOrg('Orbit Agency', 'Kabir Admin', 'kabir@orbit.io');

    // Add teammate in Org A for @mention test
    const memberRes = await orgA.agent.post('/api/team').send({
      name: 'Riya Strategist',
      email: 'riya@pulse.io',
      password: 'Password123!',
      role: ROLES.TENANT_USER,
    });
    expect(memberRes.status).toBe(201);

    // Start ephemeral HTTP + Socket.IO server
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    const port = httpServer.address().port;

    const loginA = await orgA.agent.post('/api/auth/login').send({
      email: 'maya@pulse.io',
      password: 'Password123!',
    });
    const loginB = await orgB.agent.post('/api/auth/login').send({
      email: 'kabir@orbit.io',
      password: 'Password123!',
    });
    const cookieA = loginA.headers['set-cookie'][0].split(';')[0];
    const cookieB = loginB.headers['set-cookie'][0].split(';')[0];

    const socketA = ioClient(`http://localhost:${port}`, {
      extraHeaders: { cookie: cookieA },
      transports: ['websocket'],
    });
    const socketB = ioClient(`http://localhost:${port}`, {
      extraHeaders: { cookie: cookieB },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise((resolve, reject) => {
        socketA.on('connect', resolve);
        socketA.on('connect_error', reject);
      }),
      new Promise((resolve, reject) => {
        socketB.on('connect', resolve);
        socketB.on('connect_error', reject);
      }),
    ]);

    const orgAEvents = [];
    const orgBEvents = [];
    socketA.on('campaign:created', (payload) => orgAEvents.push(payload));
    socketB.on('campaign:created', (payload) => orgBEvents.push(payload));

    // Create campaign via /api/campaigns with new domain fields
    const createRes = await orgA.agent.post('/api/campaigns').send({
      title: 'Diwali Influencer Drop',
      clientName: 'Aura Cosmetics',
      channel: 'Instagram',
      budget: 15000,
      spent: 18500,
      goal: '50k reel views',
      status: 'In Review',
      priority: 'Critical',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.clientName).toBe('Aura Cosmetics');
    expect(createRes.body.data.channel).toBe('Instagram');
    expect(createRes.body.data.budget).toBe(15000);
    expect(createRes.body.data.spent).toBe(18500);

    const campaignId = createRes.body.data._id;

    // Wait briefly for socket event delivery
    await new Promise((r) => setTimeout(r, 250));
    expect(orgAEvents.length).toBe(1);
    expect(orgAEvents[0].campaign._id).toBe(campaignId);
    expect(orgBEvents.length).toBe(0);

    // Verify summary aggregations include channel & budget metrics
    const summaryRes = await orgA.agent.get('/api/workspace/summary?days=7');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totalBudget).toBe(15000);
    expect(summaryRes.body.data.totalSpent).toBe(18500);
    expect(summaryRes.body.data.byChannel.Instagram).toBe(1);
    expect(summaryRes.body.data.overBudgetCampaigns.length).toBe(1);

    // @mention in comment triggers notification for Riya
    const commentRes = await orgA.agent.post(`/api/campaigns/${campaignId}/comments`).send({
      body: 'Hey @Riya please review the creative brief!',
    });
    expect(commentRes.status).toBe(201);

    const riyaAgent = request.agent(app);
    await riyaAgent.post('/api/auth/login').send({
      email: 'riya@pulse.io',
      password: 'Password123!',
    });
    const riyaNotifs = await riyaAgent.get('/api/notifications');
    expect(riyaNotifs.status).toBe(200);
    expect(
      riyaNotifs.body.data.some((n) => n.title.includes('mentioned you'))
    ).toBe(true);

    // Tenant-scoped attachment upload & cross-tenant 404
    const uploadRes = await orgA.agent
      .post(`/api/campaigns/${campaignId}/attachments`)
      .attach('file', Buffer.from('campaign-brief-content'), 'brief.txt');
    expect(uploadRes.status).toBe(201);
    const attachmentId = uploadRes.body.data[0]._id;

    const dlOwn = await orgA.agent.get(`/api/campaigns/${campaignId}/attachments/${attachmentId}`);
    expect(dlOwn.status).toBe(200);

    const dlCross = await orgB.agent.get(`/api/campaigns/${campaignId}/attachments/${attachmentId}`);
    expect(dlCross.status).toBe(404);

    socketA.disconnect();
    socketB.disconnect();
    await new Promise((resolve) => httpServer.close(resolve));
  });
});
