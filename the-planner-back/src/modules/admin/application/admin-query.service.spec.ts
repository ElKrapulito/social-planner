import { describe, expect, it, vi } from 'vitest';
import type { RolesService } from '../../roles/application/roles.service.js';
import type { Role } from '../../roles/domain/role.js';
import type { Tenant } from '../../tenants/domain/tenant.js';
import type { Post } from '../../posts/domain/post.js';
import type { User } from '../../users/domain/user.js';
import type { PermissionGroup } from '../../workspaces/domain/permission-group.js';
import type { SocialAccount } from '../../workspaces/domain/social-account.js';
import type { Workspace } from '../../workspaces/domain/workspace.js';
import {
  InMemoryAdminRegistry,
  InMemoryPermissionGroupRepository,
  InMemoryPostRepository,
  InMemorySocialAccountRepository,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeAccount,
  makeGroup,
  makePost,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { AdminQueryService } from './admin-query.service.js';

const day = 24 * 60 * 60 * 1000;

function createQueryHarness(
  options: {
    users?: User[];
    roles?: Role[];
    tenants?: Tenant[];
    workspaces?: Workspace[];
    groups?: PermissionGroup[];
    accounts?: SocialAccount[];
    posts?: Post[];
  } = {},
) {
  const workspaceRepository = new InMemoryWorkspaceRepository(
    options.workspaces ?? [],
  );
  const groupRepository = new InMemoryPermissionGroupRepository(
    options.groups ?? [],
  );
  const accountRepository = new InMemorySocialAccountRepository(
    options.accounts ?? [],
  );
  const postRepository = new InMemoryPostRepository(options.posts ?? []);
  const registry = new InMemoryAdminRegistry(
    workspaceRepository,
    groupRepository,
    accountRepository,
    postRepository,
  );
  const users = createUsersService({
    users: options.users ?? [],
    roles: options.roles,
  });
  const roles = {
    listRoles: vi.fn(async () => options.roles ?? []),
  } as unknown as RolesService;
  const tenants = createTenantsService(options.tenants ?? []);
  return {
    users,
    roles,
    tenants,
    registry,
    service: new AdminQueryService(
      users.service,
      roles,
      tenants.service,
      registry,
    ),
  };
}

function statsHarness() {
  const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
  const manager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
  });
  const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
  const outsider = makeUser({ id: 'worker-2', tenantId: 'tenant-2' });
  const inactive = makeUser({
    id: 'worker-3',
    tenantId: 'tenant-1',
    active: false,
  });
  const workspaceA = makeWorkspace({
    id: 'workspace-a',
    tenantId: 'tenant-1',
    memberships: [
      {
        userId: worker.id,
        groupId: 'group-1',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
      {
        userId: manager.id,
        groupId: 'group-2',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
    ],
  });
  const workspaceB = makeWorkspace({
    id: 'workspace-b',
    tenantId: 'tenant-2',
  });
  const workspaceManaged = makeWorkspace({
    id: 'workspace-managed',
    tenantId: 'tenant-2',
    managerIds: [manager.id],
  });
  const workspaceUnrelated = makeWorkspace({
    id: 'workspace-unrelated',
    tenantId: 'tenant-3',
  });

  const now = Date.now();
  const longCaption = 'x'.repeat(100);
  const pending = makePost({
    workspaceId: workspaceA.id,
    status: 'pending_approval',
    caption: longCaption,
    createdAt: new Date(now - 4 * day),
    history: [
      {
        action: 'created',
        summary: 'Created',
        actorName: 'Worker',
        at: new Date(now - 3 * day),
      },
      {
        action: 'submitted',
        summary: 'Submitted',
        actorName: 'Worker',
        at: new Date(now - 2 * day),
      },
    ],
  });
  const draft = makePost({
    workspaceId: workspaceB.id,
    status: 'draft',
    createdAt: new Date(now - 5 * day),
    history: [
      {
        action: 'created',
        summary: 'Created B',
        actorName: 'Worker Two',
        at: new Date(now - day),
      },
    ],
  });
  const published = makePost({
    workspaceId: workspaceManaged.id,
    status: 'published',
    publishedAt: new Date(now - day),
    createdAt: new Date(now - 6 * day),
    history: [
      {
        action: 'published',
        summary: 'Published',
        actorName: 'Manager',
        at: new Date(now),
      },
    ],
  });
  const failed = makePost({
    workspaceId: workspaceUnrelated.id,
    status: 'failed',
    createdAt: new Date(now - 7 * day),
    history: [
      {
        action: 'created',
        summary: 'Created failed',
        actorName: 'Worker',
        at: new Date(now - 8 * day),
      },
    ],
  });

  const harness = createQueryHarness({
    users: [admin, manager, worker, outsider, inactive],
    workspaces: [workspaceA, workspaceB, workspaceManaged, workspaceUnrelated],
    posts: [pending, draft, published, failed],
  });
  return { ...harness, admin, manager, worker };
}

describe('AdminQueryService.getStats', () => {
  it('composes global stats for a superadmin', async () => {
    const h = statsHarness();

    const stats = await h.service.getStats(h.admin);

    expect(stats.users).toEqual({
      total: 5,
      active: 4,
      superadmins: 1,
      managers: 1,
      workers: 3,
    });
    expect(stats.workspaces).toEqual({ total: 4, members: 2 });
    expect(stats.posts.total).toBe(4);
    expect(stats.posts.byStatus).toMatchObject({
      pending_approval: 1,
      draft: 1,
      published: 1,
      failed: 1,
    });
    expect(stats.posts.pendingApprovals).toBe(1);
    expect(stats.posts.published).toBe(1);
    expect(stats.activity).toHaveLength(5);
    expect(stats.activity[0]?.summary).toBe('Published');
    expect(
      stats.activity.find((entry) => entry.summary === 'Submitted')
        ?.postCaption,
    ).toHaveLength(80);
  });

  it('scopes users, workspaces, posts and activity to a tenant manager', async () => {
    const h = statsHarness();

    const stats = await h.service.getStats(h.manager);

    expect(stats.users).toEqual({
      total: 3,
      active: 2,
      superadmins: 0,
      managers: 1,
      workers: 2,
    });
    expect(stats.workspaces).toEqual({ total: 2, members: 2 });
    expect(stats.posts.total).toBe(2);
    expect(stats.posts.byStatus).toMatchObject({
      pending_approval: 1,
      published: 1,
      draft: 0,
      failed: 0,
    });
    expect(stats.activity.map((entry) => entry.summary)).toEqual([
      'Published',
      'Submitted',
      'Created',
    ]);
  });

  it('limits the activity feed to the twelve most recent entries', async () => {
    const now = Date.now();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const post = makePost({
      workspaceId: 'workspace-a',
      status: 'draft',
      history: Array.from({ length: 15 }, (_, index) => ({
        action: 'updated',
        summary: `Entry ${index}`,
        actorName: 'Worker',
        at: new Date(now - index * 60_000),
      })),
    });
    const h = createQueryHarness({ users: [admin], posts: [post] });

    const stats = await h.service.getStats(admin);

    expect(stats.activity).toHaveLength(12);
    expect(stats.activity[0]?.summary).toBe('Entry 0');
    expect(stats.activity[11]?.summary).toBe('Entry 11');
  });

  it('returns zeroed post and workspace figures when nothing is in scope', async () => {
    const outsiderManager = makeUser({
      id: 'manager-9',
      globalRole: 'manager',
      tenantId: 'tenant-9',
    });
    const h = createQueryHarness({ users: [outsiderManager] });

    const stats = await h.service.getStats(outsiderManager);

    expect(stats.users.total).toBe(1);
    expect(stats.workspaces.total).toBe(0);
    expect(stats.posts.total).toBe(0);
    expect(stats.activity).toEqual([]);
  });
});

describe('AdminQueryService.listUsers and listWorkspaces', () => {
  it('includes workspace groups and user workspace memberships', async () => {
    const worker = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-1',
    });
    const creators = makeGroup({
      id: 'group-creators',
      workspaceId: 'workspace-1',
      name: 'Creators',
      permissions: ['posts:create'],
      system: true,
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: worker.id,
          groupId: creators.id,
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const superadmin = makeUser({
      id: 'admin-1',
      globalRole: 'superadmin',
    });
    const h = createQueryHarness({
      users: [worker, superadmin],
      roles: [],
      workspaces: [workspace],
      groups: [creators],
    });

    const workspaceRows = await h.service.listWorkspaces(superadmin);
    expect(workspaceRows[0].groups).toEqual([
      {
        id: creators.id,
        name: 'Creators',
        system: true,
        permissions: ['posts:create'],
      },
    ]);

    const userRows = await h.service.listUsers(superadmin);
    const workerRow = userRows.find((row) => row.user.id === worker.id);
    expect(workerRow?.workspaceMemberships).toEqual([
      {
        workspaceId: workspace.id,
        groupId: creators.id,
        groupName: 'Creators',
      },
    ]);
    expect(workerRow?.workspaceIds).toEqual([workspace.id]);
  });

  it('never exposes tenantless or foreign-tenant workspace members to a tenant manager', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const tenantWorker = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-1',
    });
    const legacyMember = makeUser({ id: 'legacy-member', tenantId: null });
    const crossTenantMember = makeUser({
      id: 'worker-cross-tenant',
      tenantId: 'tenant-2',
    });
    const outsider = makeUser({ id: 'worker-outsider', tenantId: 'tenant-2' });

    const tenantWorkspace = makeWorkspace({
      id: 'workspace-tenant',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: legacyMember.id,
          groupId: 'group-creators',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
        {
          userId: crossTenantMember.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const h = createQueryHarness({
      users: [manager, tenantWorker, legacyMember, crossTenantMember, outsider],
      workspaces: [tenantWorkspace],
    });

    const ids = (await h.service.listUsers(manager)).map((row) => row.user.id);

    expect(ids).toEqual(expect.arrayContaining([manager.id, tenantWorker.id]));
    expect(ids).not.toContain(legacyMember.id);
    expect(ids).not.toContain(crossTenantMember.id);
    expect(ids).not.toContain(outsider.id);
  });

  it('counts the owner, assigned managers and tenant managers for a workspace', async () => {
    const owner = makeUser({ id: 'owner-1', tenantId: 'tenant-1' });
    const assigned = makeUser({
      id: 'manager-assigned',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const tenantOnly = makeUser({
      id: 'manager-tenant',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const otherTenant = makeUser({
      id: 'manager-other',
      globalRole: 'manager',
      tenantId: 'tenant-2',
    });
    const inactiveManager = makeUser({
      id: 'manager-inactive',
      globalRole: 'manager',
      tenantId: 'tenant-1',
      active: false,
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      ownerId: owner.id,
      managerIds: [assigned.id],
    });
    const superadmin = makeUser({
      id: 'admin-1',
      globalRole: 'superadmin',
    });
    const h = createQueryHarness({
      users: [
        owner,
        assigned,
        tenantOnly,
        otherTenant,
        inactiveManager,
        superadmin,
      ],
      workspaces: [workspace],
    });

    const [row] = await h.service.listWorkspaces(superadmin);

    expect(row.managerCount).toBe(3);
    expect(row.managerIds).toEqual([assigned.id]);
  });

  it('counts owned, assigned, tenant and member workspaces for managers but not workers', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const worker = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-1',
    });
    const tenantWorkspace = makeWorkspace({
      id: 'workspace-tenant',
      tenantId: 'tenant-1',
      ownerId: 'owner-1',
    });
    const ownedWorkspace = makeWorkspace({
      id: 'workspace-owned',
      tenantId: null,
      ownerId: manager.id,
    });
    const assignedWorkspace = makeWorkspace({
      id: 'workspace-assigned',
      tenantId: 'tenant-2',
      ownerId: 'owner-2',
      managerIds: [manager.id],
    });
    const memberWorkspace = makeWorkspace({
      id: 'workspace-member',
      tenantId: 'tenant-2',
      ownerId: 'owner-2',
      memberships: [
        {
          userId: manager.id,
          groupId: 'group-creators',
          addedAt: new Date(0),
          addedBy: 'owner-2',
        },
      ],
    });
    const workerWorkspace = makeWorkspace({
      id: 'workspace-worker',
      tenantId: 'tenant-2',
      ownerId: 'owner-2',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-2',
        },
      ],
    });
    const unrelated = makeWorkspace({
      id: 'workspace-unrelated',
      tenantId: 'tenant-2',
      ownerId: 'owner-2',
    });
    const superadmin = makeUser({
      id: 'admin-1',
      globalRole: 'superadmin',
    });
    const h = createQueryHarness({
      users: [manager, worker, superadmin],
      workspaces: [
        tenantWorkspace,
        ownedWorkspace,
        assignedWorkspace,
        memberWorkspace,
        workerWorkspace,
        unrelated,
      ],
    });

    const rows = await h.service.listUsers(superadmin);
    const managerRow = rows.find((row) => row.user.id === manager.id);
    const workerRow = rows.find((row) => row.user.id === worker.id);

    expect(managerRow?.workspaceCount).toBe(4);
    expect(workerRow?.workspaceCount).toBe(1);
  });
});

describe('AdminQueryService.getWorkspace', () => {
  function workspaceHarness() {
    const owner = makeUser({ id: 'owner-1', displayName: 'Owner' });
    const member = makeUser({ id: 'member-1', displayName: 'Member' });
    const manager = makeUser({ id: 'manager-1', displayName: 'Manager' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      ownerId: owner.id,
      memberships: [
        {
          userId: owner.id,
          groupId: 'group-managers',
          addedAt: new Date(0),
          addedBy: owner.id,
        },
        {
          userId: member.id,
          groupId: 'group-missing',
          addedAt: new Date(0),
          addedBy: owner.id,
        },
        {
          userId: 'missing-user',
          groupId: 'group-missing',
          addedAt: new Date(0),
          addedBy: owner.id,
        },
      ],
      managerIds: [manager.id, 'missing-manager'],
    });
    const group = makeGroup({
      id: 'group-managers',
      workspaceId: workspace.id,
      name: 'Managers',
    });
    const tenant = makeTenant({ id: 'tenant-1', name: 'Northlight Tenant' });
    const h = createQueryHarness({
      users: [owner, member, manager],
      tenants: [tenant],
      workspaces: [workspace],
      groups: [group],
      accounts: [makeAccount({ id: 'account-1', workspaceId: workspace.id })],
      posts: [
        makePost({ workspaceId: workspace.id }),
        makePost({ workspaceId: 'workspace-other' }),
      ],
    });
    return { ...h, owner, member, manager, workspace, tenant };
  }

  it('returns owner, tenant, member and manager details with missing users tolerated', async () => {
    const h = workspaceHarness();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    const detail = await h.service.getWorkspace(admin, h.workspace.id);

    expect(detail.workspace).toMatchObject({
      id: h.workspace.id,
      ownerId: h.owner.id,
      tenantId: 'tenant-1',
    });
    expect(detail.owner?.id).toBe(h.owner.id);
    expect(detail.tenant?.name).toBe('Northlight Tenant');
    expect(detail.members.map((member) => member.user?.id ?? null)).toEqual([
      h.owner.id,
      h.member.id,
      null,
    ]);
    expect(detail.members[1]).toMatchObject({
      groupId: 'group-missing',
      groupName: null,
      isOwner: false,
    });
    expect(detail.managers.map((manager) => manager.id)).toEqual([
      h.manager.id,
    ]);
    expect(detail.managerIds).toEqual([h.manager.id, 'missing-manager']);
    expect(detail.groups).toHaveLength(1);
    expect(detail.accounts).toHaveLength(1);
    expect(detail.postCount).toBe(1);
  });

  it('rejects a workspace outside the actor scope and unknown ids', async () => {
    const h = workspaceHarness();
    const outsider = makeUser({
      id: 'manager-9',
      globalRole: 'manager',
      tenantId: 'tenant-9',
    });

    await expect(
      h.service.getWorkspace(outsider, h.workspace.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      h.service.getWorkspace(outsider, 'missing'),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});
