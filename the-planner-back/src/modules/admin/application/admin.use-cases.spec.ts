import { describe, expect, it, vi } from 'vitest';
import type { PlatformPermission } from '../../roles/domain/permission.js';
import { Role } from '../../roles/domain/role.js';
import { Tenant } from '../../tenants/domain/tenant.js';
import { User } from '../../users/domain/user.js';
import {
  PermissionGroup,
  type PermissionGroupProps,
} from '../../workspaces/domain/permission-group.js';
import {
  Workspace,
  type Membership,
} from '../../workspaces/domain/workspace.js';
import type { AdminRegistryPort } from '../domain/admin-registry.port.js';
import { AdminRoleAssignmentService } from './collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from './collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from './collaborators/admin-workspace-assignment.service.js';
import { CreateAdminUserUseCase } from './use-cases/create-admin-user.use-case.js';
import { ListAdminUsersUseCase } from './use-cases/list-admin-users.use-case.js';
import { ListAdminWorkspacesUseCase } from './use-cases/list-admin-workspaces.use-case.js';
import { UpdateAdminUserUseCase } from './use-cases/update-admin-user.use-case.js';

const workerRole = new Role({
  id: 'role-worker',
  tenantId: null,
  key: 'worker',
  name: 'Worker',
  description: '',
  permissions: [],
  workspacePermissions: [],
  system: true,
  locked: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

const managerRole = new Role({
  id: 'role-manager',
  tenantId: null,
  key: 'manager',
  name: 'Manager',
  description: '',
  permissions: [],
  workspacePermissions: [],
  system: true,
  locked: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

const superadmin = new User({
  id: 'admin-1',
  email: 'admin@example.com',
  displayName: 'Admin',
  passwordHash: 'hash',
  globalRole: 'superadmin',
  roleId: 'role-superadmin',
  tenantId: null,
  active: true,
  avatarUrl: null,
  permissions: [
    'workspace-members:assign',
    'workspace-members:remove',
  ] as PlatformPermission[],
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

function makeUser(input: {
  id: string;
  globalRole?: string;
  roleId?: string | null;
  tenantId?: string | null;
  active?: boolean;
}): User {
  return new User({
    id: input.id,
    email: `${input.id}@example.com`,
    displayName: input.id,
    passwordHash: 'hash',
    globalRole: input.globalRole ?? 'worker',
    roleId: input.roleId ?? null,
    tenantId: input.tenantId ?? null,
    active: input.active ?? true,
    avatarUrl: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeWorkspace(input: {
  id: string;
  name?: string;
  tenantId?: string | null;
  ownerId?: string;
  memberships?: Membership[];
  managerIds?: string[];
}): Workspace {
  return new Workspace({
    id: input.id,
    tenantId: input.tenantId ?? null,
    name: input.name ?? input.id,
    slug: input.id,
    description: '',
    ownerId: input.ownerId ?? 'owner-1',
    memberships: input.memberships ?? [],
    managerIds: input.managerIds ?? [],
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeGroup(input: {
  id: string;
  workspaceId: string;
  name: string;
  permissions?: string[];
  system?: boolean;
}): PermissionGroup {
  return new PermissionGroup({
    id: input.id,
    workspaceId: input.workspaceId,
    name: input.name,
    description: '',
    permissions: (input.permissions ??
      []) as PermissionGroupProps['permissions'],
    system: input.system ?? true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeHarness(options: {
  worker: User;
  users?: User[];
  workspaces: Workspace[];
  groups: PermissionGroup[];
  role?: Role;
  tenantForOwner?: Tenant;
}) {
  const role = options.role ?? workerRole;
  const allUsers = options.users ?? [options.worker];
  const users = {
    create: vi.fn(async () => options.worker),
    update: vi.fn(
      async (
        _id: string,
        patch: {
          displayName?: string;
          password?: string;
          roleId?: string;
          globalRole?: string;
          tenantId?: string | null;
          active?: boolean;
        },
      ) => {
        if (patch.displayName !== undefined) {
          options.worker.rename(patch.displayName);
        }
        if (patch.password) {
          options.worker.setPasswordHash('hash');
        }
        if (patch.roleId !== undefined && patch.globalRole !== undefined) {
          options.worker.setRole(patch.roleId, patch.globalRole);
        }
        if (patch.tenantId !== undefined) {
          options.worker.setTenant(patch.tenantId);
        }
        if (patch.active !== undefined) {
          options.worker.setActive(patch.active);
        }
        return options.worker;
      },
    ),
    list: vi.fn(async () => allUsers),
    getById: vi.fn(
      async (id: string) =>
        allUsers.find((candidate) => candidate.id === id) ?? options.worker,
    ),
    findByEmail: vi.fn(async () => options.worker),
  };

  const roles = {
    assertRoleAssignable: vi.fn(async () => role),
    getRoleForUser: vi.fn(async () => role),
    resolveRoleForAssignment: vi.fn(async () => role),
    listRoles: vi.fn(async () => [role]),
    listRolesFor: vi.fn(async () => [role]),
  };

  const tenants = {
    list: vi.fn(async () => []),
    getForOwner: vi.fn(async () => options.tenantForOwner ?? null),
    getById: vi.fn(async (id: string) =>
      options.tenantForOwner?.id === id ? options.tenantForOwner : null,
    ),
    ensureForOwner: vi.fn(async () => {
      if (!options.tenantForOwner) {
        throw new Error('Test provided no tenant for the manager owner.');
      }
      return options.tenantForOwner;
    }),
  };

  const workspacesRepo = {
    findAll: vi.fn(async () => options.workspaces),
    findById: vi.fn(
      async (id: string) =>
        options.workspaces.find((workspace) => workspace.id === id) ?? null,
    ),
    findForUser: vi.fn(async () => options.workspaces),
    save: vi.fn(async () => undefined),
    count: vi.fn(async () => options.workspaces.length),
  };

  const groupsRepo = {
    findById: vi.fn(
      async (id: string) =>
        options.groups.find((group) => group.id === id) ?? null,
    ),
    findByWorkspace: vi.fn(async (workspaceId: string) =>
      options.groups.filter((group) => group.workspaceId === workspaceId),
    ),
    save: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
    deleteByWorkspace: vi.fn(async () => undefined),
  };

  const accountsRepo = {
    findByWorkspace: vi.fn(async () => []),
  };

  const postsRepo = {
    countByWorkspace: vi.fn(async () => 0),
    findAll: vi.fn(async () => []),
  };

  const registry: AdminRegistryPort = {
    listWorkspaces: workspacesRepo.findAll,
    findWorkspace: workspacesRepo.findById,
    saveWorkspace: workspacesRepo.save,
    listPermissionGroups: groupsRepo.findByWorkspace,
    findPermissionGroup: groupsRepo.findById,
    listSocialAccounts: accountsRepo.findByWorkspace,
    countPosts: postsRepo.countByWorkspace,
    listPosts: postsRepo.findAll,
  };

  const roleAssignment = new AdminRoleAssignmentService(roles as never);
  const userTenants = new AdminUserTenantService(
    users as never,
    tenants as never,
    registry,
  );
  const assignments = new AdminWorkspaceAssignmentService(
    users as never,
    registry,
  );
  const createUser = new CreateAdminUserUseCase(
    users as never,
    roleAssignment,
    userTenants,
    assignments,
  );
  const updateUser = new UpdateAdminUserUseCase(
    users as never,
    roleAssignment,
    userTenants,
    assignments,
  );
  const listUsers = new ListAdminUsersUseCase(
    users as never,
    roles as never,
    tenants as never,
    registry,
  );
  const listWorkspaces = new ListAdminWorkspacesUseCase(
    users as never,
    tenants as never,
    registry,
  );

  const service = {
    createUser: (
      actor: User,
      input: Parameters<typeof createUser.execute>[1],
    ) => createUser.execute(actor, input),
    updateUser: (
      actor: User,
      id: string,
      input: Parameters<typeof updateUser.execute>[2],
    ) => updateUser.execute(actor, id, input),
    listUsers: (actor: User, search?: string) =>
      listUsers.execute(actor, search),
    listWorkspaces: (actor: User) => listWorkspaces.execute(actor),
  };

  return { service, users, workspacesRepo, groupsRepo };
}

const createInput = (input: {
  workspaceIds?: string[];
  workspaceAssignments?: { workspaceId: string; groupId: string }[];
}) => ({
  email: 'new.worker@example.com',
  displayName: 'New Worker',
  password: 'Password123!',
  roleId: workerRole.id,
  ...input,
});

describe('CreateAdminUserUseCase worker workspace assignments', () => {
  it('assigns the selected group, derives the tenant and creates no Workers group', async () => {
    const workspace = makeWorkspace({
      id: 'workspace-1',
      name: 'Northlight Studio',
      tenantId: 'tenant-1',
    });
    const viewers = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      name: 'Viewers',
    });
    const creators = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
      permissions: ['posts:create'],
    });
    const worker = makeUser({ id: 'worker-1', roleId: workerRole.id });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [viewers, creators],
    });

    const created = await harness.service.createUser(
      superadmin,
      createInput({
        workspaceAssignments: [
          { workspaceId: workspace.id, groupId: creators.id },
        ],
      }),
    );

    expect(created.tenantId).toBe('tenant-1');
    expect(worker.tenantId).toBe('tenant-1');
    expect(harness.users.update).toHaveBeenCalledWith(worker.id, {
      tenantId: 'tenant-1',
    });
    expect(workspace.membershipFor(worker.id)?.groupId).toBe(creators.id);
    expect(harness.groupsRepo.save).not.toHaveBeenCalled();
  });

  it('updates the group of an existing membership', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-1',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const viewers = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      name: 'Viewers',
    });
    const creators = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [viewers, creators],
    });

    await harness.service.createUser(
      superadmin,
      createInput({
        workspaceAssignments: [
          { workspaceId: workspace.id, groupId: creators.id },
        ],
      }),
    );

    expect(workspace.membershipFor(worker.id)?.groupId).toBe(creators.id);
    expect(harness.users.update).not.toHaveBeenCalled();
    expect(harness.workspacesRepo.save).toHaveBeenCalledTimes(1);
  });

  it('maps legacy workspaceIds to the workspace Viewers group', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-1',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
    });
    const viewers = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      name: 'Viewers',
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [viewers],
    });

    await harness.service.createUser(
      superadmin,
      createInput({ workspaceIds: [workspace.id] }),
    );

    expect(workspace.membershipFor(worker.id)?.groupId).toBe(viewers.id);
    expect(harness.groupsRepo.save).not.toHaveBeenCalled();
  });

  it('rejects legacy workspaceIds when the workspace has no Viewers group', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-1',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      name: 'Andes Coffee',
      tenantId: 'tenant-1',
    });
    const managers = makeGroup({
      id: 'group-managers',
      workspaceId: workspace.id,
      name: 'Managers',
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [managers],
    });

    await expect(
      harness.service.createUser(
        superadmin,
        createInput({ workspaceIds: [workspace.id] }),
      ),
    ).rejects.toThrow(/has no Viewers group/);

    expect(workspace.membershipFor(worker.id)).toBeNull();
    expect(harness.workspacesRepo.save).not.toHaveBeenCalled();
  });

  it('rejects an assignment pair whose group belongs to another workspace', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-1',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
    });
    const otherWorkspaceGroup = makeGroup({
      id: 'group-other',
      workspaceId: 'workspace-2',
      name: 'Creators',
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [otherWorkspaceGroup],
    });

    await expect(
      harness.service.createUser(
        superadmin,
        createInput({
          workspaceAssignments: [
            { workspaceId: workspace.id, groupId: otherWorkspaceGroup.id },
          ],
        }),
      ),
    ).rejects.toThrow(/does not belong to the selected workspace/);

    expect(workspace.membershipFor(worker.id)).toBeNull();
    expect(harness.workspacesRepo.save).not.toHaveBeenCalled();
  });

  it('rejects assigning workspaces from another tenant', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-2',
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
    });
    const creators = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      name: 'Creators',
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [creators],
    });

    await expect(
      harness.service.createUser(
        superadmin,
        createInput({
          workspaceAssignments: [
            { workspaceId: workspace.id, groupId: creators.id },
          ],
        }),
      ),
    ).rejects.toThrow(/workspaces in their tenant/);

    expect(workspace.membershipFor(worker.id)).toBeNull();
    expect(harness.workspacesRepo.save).not.toHaveBeenCalled();
  });

  it('rejects a selection that mixes workspace tenants', async () => {
    const worker = makeUser({ id: 'worker-1', roleId: workerRole.id });
    const first = makeWorkspace({ id: 'workspace-1', tenantId: 'tenant-1' });
    const second = makeWorkspace({ id: 'workspace-2', tenantId: 'tenant-2' });
    const firstGroup = makeGroup({
      id: 'group-1',
      workspaceId: first.id,
      name: 'Viewers',
    });
    const secondGroup = makeGroup({
      id: 'group-2',
      workspaceId: second.id,
      name: 'Viewers',
    });
    const harness = makeHarness({
      worker,
      workspaces: [first, second],
      groups: [firstGroup, secondGroup],
    });

    await expect(
      harness.service.createUser(
        superadmin,
        createInput({
          workspaceAssignments: [
            { workspaceId: first.id, groupId: firstGroup.id },
            { workspaceId: second.id, groupId: secondGroup.id },
          ],
        }),
      ),
    ).rejects.toThrow(/single tenant/);

    expect(first.membershipFor(worker.id)).toBeNull();
    expect(second.membershipFor(worker.id)).toBeNull();
    expect(worker.tenantId).toBeNull();
  });
});

describe('Admin registry list use cases', () => {
  it('includes workspace groups and user workspace memberships', async () => {
    const worker = makeUser({
      id: 'worker-1',
      roleId: workerRole.id,
      tenantId: 'tenant-1',
    });
    const creators = makeGroup({
      id: 'group-creators',
      workspaceId: 'workspace-1',
      name: 'Creators',
      permissions: ['posts:create'],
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
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [creators],
    });

    const workspaceRows = await harness.service.listWorkspaces(superadmin);
    expect(workspaceRows[0].groups).toEqual([
      {
        id: creators.id,
        name: 'Creators',
        system: true,
        permissions: ['posts:create'],
      },
    ]);

    const userRows = await harness.service.listUsers(superadmin);
    expect(userRows[0].workspaceMemberships).toEqual([
      {
        workspaceId: workspace.id,
        groupId: creators.id,
        groupName: 'Creators',
      },
    ]);
    expect(userRows[0].workspaceIds).toEqual([workspace.id]);
  });
});

describe('Admin registry list use cases', () => {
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
    const harness = makeHarness({
      worker: owner,
      users: [owner, assigned, tenantOnly, otherTenant, inactiveManager],
      workspaces: [workspace],
      groups: [],
    });

    const [row] = await harness.service.listWorkspaces(superadmin);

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
      roleId: workerRole.id,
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
    const harness = makeHarness({
      worker,
      users: [manager, worker],
      workspaces: [
        tenantWorkspace,
        ownedWorkspace,
        assignedWorkspace,
        memberWorkspace,
        workerWorkspace,
        unrelated,
      ],
      groups: [],
    });

    const rows = await harness.service.listUsers(superadmin);
    const managerRow = rows.find((row) => row.user.id === manager.id);
    const workerRow = rows.find((row) => row.user.id === worker.id);

    expect(managerRow?.workspaceCount).toBe(4);
    expect(workerRow?.workspaceCount).toBe(1);
  });
});

describe('UpdateAdminUserUseCase tenant reconciliation', () => {
  it('removes memberships in workspaces outside the new tenant', async () => {
    const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
    const oldTenantWorkspace = makeWorkspace({
      id: 'workspace-old',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const newTenantWorkspace = makeWorkspace({
      id: 'workspace-new',
      tenantId: 'tenant-2',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-2',
        },
      ],
    });
    const harness = makeHarness({
      worker,
      workspaces: [oldTenantWorkspace, newTenantWorkspace],
      groups: [],
    });

    await harness.service.updateUser(superadmin, worker.id, {
      tenantId: 'tenant-2',
    });

    expect(worker.tenantId).toBe('tenant-2');
    expect(oldTenantWorkspace.membershipFor(worker.id)).toBeNull();
    expect(newTenantWorkspace.membershipFor(worker.id)).not.toBeNull();
  });

  it('keeps memberships in tenant-less platform workspaces', async () => {
    const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
    const platformWorkspace = makeWorkspace({
      id: 'workspace-platform',
      tenantId: null,
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const oldTenantWorkspace = makeWorkspace({
      id: 'workspace-old',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const harness = makeHarness({
      worker,
      workspaces: [platformWorkspace, oldTenantWorkspace],
      groups: [],
    });

    await harness.service.updateUser(superadmin, worker.id, {
      tenantId: 'tenant-2',
    });

    expect(platformWorkspace.membershipFor(worker.id)).not.toBeNull();
    expect(oldTenantWorkspace.membershipFor(worker.id)).toBeNull();
  });

  it('blocks a move when the user owns a workspace in another tenant', async () => {
    const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
    const ownedWorkspace = makeWorkspace({
      id: 'workspace-owned',
      name: 'Owned Studio',
      tenantId: 'tenant-1',
      ownerId: worker.id,
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-managers',
          addedAt: new Date(0),
          addedBy: worker.id,
        },
      ],
    });
    const harness = makeHarness({
      worker,
      workspaces: [ownedWorkspace],
      groups: [],
    });

    await expect(
      harness.service.updateUser(superadmin, worker.id, {
        tenantId: 'tenant-2',
      }),
    ).rejects.toThrow(/Transfer ownership of "Owned Studio"/);

    expect(worker.tenantId).toBe('tenant-1');
    expect(harness.users.update).not.toHaveBeenCalled();
    expect(ownedWorkspace.membershipFor(worker.id)).not.toBeNull();
  });

  it('does not remove memberships when the tenant stays the same', async () => {
    const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const harness = makeHarness({
      worker,
      workspaces: [workspace],
      groups: [],
    });

    await harness.service.updateUser(superadmin, worker.id, {
      displayName: 'Renamed Worker',
    });

    expect(worker.displayName).toBe('Renamed Worker');
    expect(workspace.membershipFor(worker.id)).not.toBeNull();
    expect(harness.workspacesRepo.save).not.toHaveBeenCalled();
  });

  it('removes explicit manager assignments in cross-tenant workspaces', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      roleId: managerRole.id,
      tenantId: 'tenant-1',
    });
    const ownTenant = new Tenant({
      id: 'tenant-2',
      name: 'New Tenant',
      slug: 'new-tenant',
      ownerId: manager.id,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    const oldTenantWorkspace = makeWorkspace({
      id: 'workspace-old',
      tenantId: 'tenant-1',
      managerIds: [manager.id],
    });
    const sameTenantWorkspace = makeWorkspace({
      id: 'workspace-same',
      tenantId: 'tenant-2',
      managerIds: [manager.id],
    });
    const platformWorkspace = makeWorkspace({
      id: 'workspace-platform',
      tenantId: null,
      managerIds: [manager.id],
    });
    const otherTenantWorkspace = makeWorkspace({
      id: 'workspace-other',
      tenantId: 'tenant-3',
      managerIds: [manager.id],
    });
    const harness = makeHarness({
      worker: manager,
      workspaces: [
        oldTenantWorkspace,
        sameTenantWorkspace,
        platformWorkspace,
        otherTenantWorkspace,
      ],
      groups: [],
      role: managerRole,
      tenantForOwner: ownTenant,
    });

    await harness.service.updateUser(superadmin, manager.id, {
      tenantId: 'tenant-2',
    });

    expect(manager.tenantId).toBe('tenant-2');
    expect(oldTenantWorkspace.managerIds).not.toContain(manager.id);
    expect(otherTenantWorkspace.managerIds).not.toContain(manager.id);
    expect(sameTenantWorkspace.managerIds).toContain(manager.id);
    expect(platformWorkspace.managerIds).toContain(manager.id);
  });

  it('re-adds intentional manager assignments supplied with the move', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      roleId: managerRole.id,
      tenantId: 'tenant-1',
    });
    const ownTenant = new Tenant({
      id: 'tenant-2',
      name: 'New Tenant',
      slug: 'new-tenant',
      ownerId: manager.id,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    const oldTenantWorkspace = makeWorkspace({
      id: 'workspace-old',
      tenantId: 'tenant-1',
      managerIds: [manager.id],
    });
    const sameTenantWorkspace = makeWorkspace({
      id: 'workspace-same',
      tenantId: 'tenant-2',
      managerIds: [manager.id],
    });
    const platformWorkspace = makeWorkspace({
      id: 'workspace-platform',
      tenantId: null,
      managerIds: [manager.id],
    });
    const otherTenantWorkspace = makeWorkspace({
      id: 'workspace-other',
      tenantId: 'tenant-3',
      managerIds: [manager.id],
    });
    const harness = makeHarness({
      worker: manager,
      workspaces: [
        oldTenantWorkspace,
        sameTenantWorkspace,
        platformWorkspace,
        otherTenantWorkspace,
      ],
      groups: [],
      role: managerRole,
      tenantForOwner: ownTenant,
    });

    await harness.service.updateUser(superadmin, manager.id, {
      tenantId: 'tenant-2',
      managedWorkspaceIds: [
        oldTenantWorkspace.id,
        sameTenantWorkspace.id,
        platformWorkspace.id,
      ],
    });

    expect(oldTenantWorkspace.managerIds).toContain(manager.id);
    expect(sameTenantWorkspace.managerIds).toContain(manager.id);
    expect(platformWorkspace.managerIds).toContain(manager.id);
    expect(otherTenantWorkspace.managerIds).not.toContain(manager.id);
  });
});
