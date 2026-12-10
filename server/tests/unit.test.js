const mongoose = require('mongoose');
const {
  createRecordSchema,
  patchRecordSchema,
  listRecordsQuerySchema,
  bulkRecordsSchema,
  createTaskSchema,
  createCommentSchema,
} = require('../src/validation/recordSchemas');
const {
  registerOrganizationSchema,
  addTeamMemberSchema,
  updateTeamMemberSchema,
  updateProfileSchema,
} = require('../src/auth/authSchemas');
const { canModifyRecord } = require('../src/utils/permissions');
const { ROLES } = require('../src/constants/roles');
const { runWithTenantContext } = require('../src/utils/tenantContextStore');
const Tenant = require('../src/models/Tenant');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Task = require('../src/models/Task');
const Comment = require('../src/models/Comment');
const Activity = require('../src/models/Activity');
const Notification = require('../src/models/Notification');

describe('Unit tests: validation, role permissions, and tenant isolation plugin', () => {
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

  test('createRecordSchema validates tags, hours, dates and strips tenantId', () => {
    const parsed = createRecordSchema.parse({
      title: '  Tenant Isolation Audit  ',
      description: 'Verify strict tenantId scoping',
      status: 'Planned',
      priority: 'High',
      tags: ['Security', 'Security', 'Backend'],
      startDate: '2026-12-01',
      dueDate: '2026-12-10',
      estimatedHours: 24,
      tenantId: '64f000000000000000000000',
    });

    expect(parsed.title).toBe('Tenant Isolation Audit');
    expect(parsed.tags).toEqual(['Security', 'Backend']);
    expect(parsed.estimatedHours).toBe(24);
    expect(parsed.tenantId).toBeUndefined();
  });

  test('validation schemas reject invalid inputs for records, tasks, comments, bulk, and profile', () => {
    expect(() =>
      createRecordSchema.parse({ title: 'A', status: 'Bad', priority: 'High' })
    ).toThrow();
    expect(() =>
      createRecordSchema.parse({ title: 'Valid', status: 'Planned', priority: 'High', dueDate: 'invalid' })
    ).toThrow();
    expect(() => patchRecordSchema.parse({})).toThrow();
    expect(() => listRecordsQuerySchema.parse({ limit: 500 })).toThrow();
    expect(() => bulkRecordsSchema.parse({ ids: [], action: 'delete' })).toThrow();
    expect(() => createTaskSchema.parse({ title: '' })).toThrow();
    expect(() => createCommentSchema.parse({ body: '   ' })).toThrow();
    expect(() => updateTeamMemberSchema.parse({})).toThrow();
    expect(() => updateProfileSchema.parse({ newPassword: 'newpassword123' })).toThrow();
  });

  test('auth schemas validate registration and team member creation', () => {
    const org = registerOrganizationSchema.parse({
      organizationName: 'Nova Retail',
      adminName: 'Asha Rao',
      email: 'Asha@Nova.io',
      password: 'password123',
    });
    expect(org.email).toBe('asha@nova.io');

    expect(() =>
      addTeamMemberSchema.parse({
        name: 'Member',
        email: 'bad-email',
        password: '123',
        role: ROLES.TENANT_USER,
      })
    ).toThrow();
  });

  test('canModifyRecord enforces Tenant Admin and Tenant User (created or assigned) rules', () => {
    const admin = { userId: 'u-admin', tenantId: 't1', role: ROLES.TENANT_ADMIN };
    const member = { userId: 'u-member', tenantId: 't1', role: ROLES.TENANT_USER };

    const createdByOtherUnassigned = { createdBy: 'u-other', assignedTo: 'u-other-2' };
    const createdByMember = { createdBy: 'u-member', assignedTo: 'u-other' };
    const assignedToMember = { createdBy: 'u-other', assignedTo: 'u-member' };

    expect(canModifyRecord(admin, createdByOtherUnassigned, 'edit')).toBe(true);
    expect(canModifyRecord(admin, createdByOtherUnassigned, 'delete')).toBe(true);

    expect(canModifyRecord(member, createdByMember, 'edit')).toBe(true);
    expect(canModifyRecord(member, assignedToMember, 'edit')).toBe(true);
    expect(canModifyRecord(member, createdByOtherUnassigned, 'edit')).toBe(false);

    expect(canModifyRecord(member, createdByMember, 'delete')).toBe(false);
    expect(canModifyRecord(member, assignedToMember, 'delete')).toBe(false);
  });

  test('tenantIsolationPlugin blocks unscoped queries on all tenant-owned collections', async () => {
    await expect(Project.find({})).rejects.toThrow(/Tenant isolation violation/);
    await expect(User.find({})).rejects.toThrow(/Tenant isolation violation/);
    await expect(Activity.find({})).rejects.toThrow(/Tenant isolation violation/);
    await expect(Task.find({})).rejects.toThrow(/Tenant isolation violation/);
    await expect(Comment.find({})).rejects.toThrow(/Tenant isolation violation/);
    await expect(Notification.find({})).rejects.toThrow(/Tenant isolation violation/);
  });

  test('tenantIsolationPlugin blocks cross-tenant filter mismatch inside active context', async () => {
    const tenantA = await Tenant.create({ name: 'Org A', slug: 'org-a-unit' });
    const tenantB = await Tenant.create({ name: 'Org B', slug: 'org-b-unit' });

    await runWithTenantContext({ tenantId: String(tenantA._id) }, async () => {
      await expect(
        Task.find({ tenantId: new mongoose.Types.ObjectId(tenantB._id) })
      ).rejects.toThrow(/Cross-tenant filter mismatch/);
      await expect(
        Comment.find({ tenantId: new mongoose.Types.ObjectId(tenantB._id) })
      ).rejects.toThrow(/Cross-tenant filter mismatch/);
      await expect(
        Notification.find({ tenantId: new mongoose.Types.ObjectId(tenantB._id) })
      ).rejects.toThrow(/Cross-tenant filter mismatch/);
    });
  });
});
