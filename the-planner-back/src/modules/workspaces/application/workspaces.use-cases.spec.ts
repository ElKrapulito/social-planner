import { describe, expect, it, vi } from 'vitest';
import type { User } from '../../users/domain/user.js';
import { User as UserEntity } from '../../users/domain/user.js';
import type { Permission } from '../domain/permission.js';
import { PermissionGroup } from '../domain/permission-group.js';
import type { PermissionGroupRepositoryPort } from '../domain/permission-group.repository.port.js';
import { Workspace, type Membership } from '../domain/workspace.js';
import type { UsersService } from '../../users/application/users.service.js';
import type { WorkspaceAccessService } from './workspace-access.service.js';
import { ListWorkspaceManagersUseCase } from './use-cases/list-workspace-managers.use-case.js';
import { ListWorkspaceMembersUseCase } from './use-cases/list-workspace-members.use-case.js';
import { WorkspacePresenter } from '../adapters/http/presenters/workspace.presenter.js';
import { UserPresenter } from '../../../shared/adapters/http/presenters/user.presenter.js';

function makeUser(input: {
  id: string;
  tenantId?: string | null;
  globalRole?: string;
  workspacePermissions?: Permission[];
  active?: boolean;
}): User {
  return new UserEntity({
    id: input.id,
    email: `${input.id}@example.com`,
    displayName: input.id,
    passwordHash: 'hash',
    globalRole: input.globalRole ?? 'worker',
    tenantId: input.tenantId ?? null,
    active: input.active ?? true,
    avatarUrl: null,
    workspacePermissions: input.workspacePermissions ?? [],
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeWorkspace(input: {
  id: string;
  tenantId?: string | null;
  ownerId: string;
  memberships: Membership[];
  managerIds?: string[];
}): Workspace {
  return new Workspace({
    id: input.id,
    tenantId: input.tenantId ?? null,
    name: input.id,
    slug: input.id,
    description: '',
    ownerId: input.ownerId,
    memberships: input.memberships,
    managerIds: input.managerIds ?? [],
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeGroup(input: {
  id: string;
  workspaceId: string;
  name: string;
  permissions?: Permission[];
}): PermissionGroup {
  return new PermissionGroup({
    id: input.id,
    workspaceId: input.workspaceId,
    name: input.name,
    description: '',
    permissions: input.permissions ?? [],
    system: true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeHarness(input: {
  workspace: Workspace;
  groups: PermissionGroup[];
  membersById: Map<string, User>;
}) {
  const groups: PermissionGroupRepositoryPort = {
    findByWorkspace: vi.fn(async () => input.groups),
  } as unknown as PermissionGroupRepositoryPort;
  const users: UsersService = {
    getById: vi.fn(async (id: string) => {
      const user = input.membersById.get(id);
      if (!user) {
        throw new Error(`Unknown user ${id}`);
      }
      return user;
    }),
    list: vi.fn(async () => [...input.membersById.values()]),
  } as unknown as UsersService;
  const access: WorkspaceAccessService = {
    requireMembership: vi.fn(async () => ({
      workspace: input.workspace,
      membership: null,
      group: null,
      permissions: [],
      isSuperadmin: false,
      isManager: false,
    })),
  } as unknown as WorkspaceAccessService;

  const listMembers = new ListWorkspaceMembersUseCase(access, groups, users);
  const listManagers = new ListWorkspaceManagersUseCase(access, users);

  return {
    listMembers: (actor: User, workspaceId: string) =>
      listMembers.execute(actor, workspaceId),
    listManagers: (actor: User, workspaceId: string) =>
      listManagers.execute(actor, workspaceId),
  };
}

const actor = makeUser({
  id: 'manager-1',
  tenantId: 'tenant-a',
  globalRole: 'manager',
});
const membership: Membership = {
  userId: 'worker-1',
  groupId: 'group-creators',
  addedAt: new Date(0),
  addedBy: actor.id,
};

describe('ListWorkspaceMembersUseCase access breakdown', () => {
  it('reports role additions separately from the group and unions the effective set', async () => {
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-a',
      ownerId: 'someone-else',
      memberships: [membership],
    });
    const group = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
      permissions: ['posts:view', 'posts:create'],
    });
    const member = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-a',
      globalRole: 'content-lead',
      workspacePermissions: ['posts:view', 'analytics:view', 'posts:approve'],
    });
    const service = makeHarness({
      workspace,
      groups: [group],
      membersById: new Map([[member.id, member]]),
    });

    const [view] = await service.listMembers(actor, workspace.id);

    expect(view.platformRole).toBe('content-lead');
    expect(view.groupName).toBe('Creators');
    expect(view.groupPermissions).toEqual(['posts:view', 'posts:create']);
    expect(view.roleGrantedPermissions).toEqual([
      'analytics:view',
      'posts:approve',
    ]);
    expect(view.effectivePermissions).toEqual([
      'posts:view',
      'posts:create',
      'analytics:view',
      'posts:approve',
    ]);
  });

  it('does not apply role permissions when the member belongs to another tenant', async () => {
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-a',
      ownerId: 'someone-else',
      memberships: [membership],
    });
    const group = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
      permissions: ['posts:view'],
    });
    const member = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-b',
      globalRole: 'content-lead',
      workspacePermissions: ['posts:view', 'members:manage'],
    });
    const service = makeHarness({
      workspace,
      groups: [group],
      membersById: new Map([[member.id, member]]),
    });

    const [view] = await service.listMembers(actor, workspace.id);

    expect(view.platformRole).toBe('content-lead');
    expect(view.groupPermissions).toEqual(['posts:view']);
    expect(view.roleGrantedPermissions).toEqual([]);
    expect(view.effectivePermissions).toEqual(['posts:view']);
  });

  it('does not apply role permissions to a workspace without a tenant', async () => {
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: null,
      ownerId: 'someone-else',
      memberships: [membership],
    });
    const group = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
      permissions: ['posts:view'],
    });
    const member = makeUser({
      id: 'worker-1',
      tenantId: null,
      workspacePermissions: ['posts:view', 'analytics:view'],
    });
    const service = makeHarness({
      workspace,
      groups: [group],
      membersById: new Map([[member.id, member]]),
    });

    const [view] = await service.listMembers(actor, workspace.id);

    expect(view.roleGrantedPermissions).toEqual([]);
    expect(view.effectivePermissions).toEqual(['posts:view']);
  });
});

describe('ListWorkspaceManagersUseCase access holders', () => {
  it('lists the owner, assigned managers and active tenant managers once', async () => {
    const owner = makeUser({
      id: 'owner-1',
      tenantId: 'tenant-a',
      globalRole: 'worker',
    });
    const assigned = makeUser({
      id: 'manager-assigned',
      tenantId: 'tenant-a',
      globalRole: 'manager',
    });
    const tenantManager = makeUser({
      id: 'manager-tenant',
      tenantId: 'tenant-a',
      globalRole: 'manager',
    });
    const otherTenantManager = makeUser({
      id: 'manager-other-tenant',
      tenantId: 'tenant-b',
      globalRole: 'manager',
    });
    const inactiveManager = makeUser({
      id: 'manager-inactive',
      tenantId: 'tenant-a',
      globalRole: 'manager',
      active: false,
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-a',
      ownerId: owner.id,
      memberships: [],
      managerIds: [assigned.id],
    });
    const service = makeHarness({
      workspace,
      groups: [],
      membersById: new Map(
        [
          owner,
          assigned,
          tenantManager,
          otherTenantManager,
          inactiveManager,
        ].map((candidate) => [candidate.id, candidate]),
      ),
    });

    const managers = await service.listManagers(actor, workspace.id);

    expect(managers.map((manager) => manager.user.id)).toEqual([
      owner.id,
      assigned.id,
      tenantManager.id,
    ]);
    expect(managers[0]).toMatchObject({
      source: 'owner',
      isOwner: true,
      isTenantManager: false,
    });
    expect(managers[1]).toMatchObject({
      source: 'assigned',
      isOwner: false,
      isTenantManager: true,
    });
    expect(managers[2]).toMatchObject({
      source: 'tenant',
      isOwner: false,
      isTenantManager: true,
    });
    const presenter = new WorkspacePresenter(new UserPresenter());
    expect(presenter.toManager(managers[0]).user).not.toHaveProperty(
      'passwordHash',
    );
  });

  it('does not treat tenant managers as access holders when the workspace has no tenant', async () => {
    const owner = makeUser({ id: 'owner-1', tenantId: 'tenant-a' });
    const tenantManager = makeUser({
      id: 'manager-tenant',
      tenantId: 'tenant-a',
      globalRole: 'manager',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: null,
      ownerId: owner.id,
      memberships: [],
    });
    const service = makeHarness({
      workspace,
      groups: [],
      membersById: new Map([
        [owner.id, owner],
        [tenantManager.id, tenantManager],
      ]),
    });

    const managers = await service.listManagers(actor, workspace.id);

    expect(managers.map((manager) => manager.user.id)).toEqual([owner.id]);
    expect(managers[0].source).toBe('owner');
  });
});
