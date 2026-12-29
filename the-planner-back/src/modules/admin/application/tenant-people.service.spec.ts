import { describe, expect, it } from 'vitest';
import { ALL_PLATFORM_PERMISSIONS } from '../../roles/domain/permission.js';
import type { PlatformPermission } from '../../roles/domain/permission.js';
import type { RolesService } from '../../roles/application/roles.service.js';
import { ALL_PERMISSIONS } from '../../workspaces/domain/permission.js';
import {
  FakeRoleCatalog,
  InMemoryAdminRegistry,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeGroup,
  makeRole,
  makeSystemRoles,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { AdminQueryService } from './admin-query.service.js';
import { AdminUserService } from './admin-user.service.js';
import { AdminRoleAssignmentService } from './collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from './collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from './collaborators/admin-workspace-assignment.service.js';
import { TenantPeopleService } from './tenant-people.service.js';

const MANAGER_PERMISSIONS: PlatformPermission[] = [...ALL_PLATFORM_PERMISSIONS];

function harness() {
  const tenant = makeTenant({
    id: 'tenant-1',
    name: 'Mara Studio Group',
    slug: 'mara-studio-group',
    ownerId: 'manager-1',
  });
  const customRole = makeRole({
    id: 'role-content-t1',
    tenantId: 'tenant-1',
    key: 'content-lead',
    name: 'Content Lead',
    permissions: ['users:view'],
    system: false,
  });
  const foreignRole = makeRole({
    id: 'role-content-t2',
    tenantId: 'tenant-2',
    key: 'content-lead',
    name: 'Foreign Content Lead',
    system: false,
  });
  // Defensive fixture: tenant-owned role with a privileged key.
  const tenantManagerRole = makeRole({
    id: 'role-manager-t1',
    tenantId: 'tenant-1',
    key: 'manager',
    name: 'Tenant Manager',
    system: false,
  });
  const catalog = new FakeRoleCatalog([
    ...makeSystemRoles(),
    customRole,
    foreignRole,
    tenantManagerRole,
  ]);

  const manager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    roleId: 'role-manager',
    tenantId: tenant.id,
    permissions: MANAGER_PERMISSIONS,
  });
  const restrictedManager = makeUser({
    id: 'manager-restricted',
    globalRole: 'manager',
    roleId: 'role-manager',
    tenantId: tenant.id,
    permissions: ['users:view', 'workspace-members:assign'],
  });
  const managerWithoutDeactivate = makeUser({
    id: 'manager-no-deactivate',
    globalRole: 'manager',
    roleId: 'role-manager',
    tenantId: tenant.id,
    permissions: ['users:view', 'users:update'],
  });
  const managerTarget = makeUser({
    id: 'manager-target',
    globalRole: 'manager',
    roleId: 'role-manager',
    tenantId: tenant.id,
    permissions: ['users:view'],
  });
  const owner = makeUser({
    id: 'owner-1',
    roleId: 'role-worker',
    tenantId: tenant.id,
  });
  const worker = makeUser({
    id: 'worker-1',
    roleId: 'role-worker',
    tenantId: tenant.id,
  });
  const legacyWorker = makeUser({
    id: 'legacy-1',
    roleId: 'role-worker',
    tenantId: null,
  });
  const unaffiliatedLegacy = makeUser({
    id: 'legacy-2',
    roleId: 'role-worker',
    tenantId: null,
  });
  const outsider = makeUser({
    id: 'worker-2',
    roleId: 'role-worker',
    tenantId: 'tenant-2',
  });

  const managersGroup = makeGroup({
    id: 'group-managers',
    workspaceId: 'workspace-1',
    name: 'Managers',
    permissions: [...ALL_PERMISSIONS],
  });
  const creatorsGroup = makeGroup({
    id: 'group-creators',
    workspaceId: 'workspace-1',
    name: 'Creators',
    permissions: ['posts:create'],
  });
  const viewersGroup = makeGroup({
    id: 'group-viewers',
    workspaceId: 'workspace-1',
    name: 'Viewers',
    permissions: ['posts:view'],
  });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    name: 'Northlight Studio',
    slug: 'northlight-studio',
    tenantId: tenant.id,
    ownerId: owner.id,
    memberships: [
      {
        userId: owner.id,
        groupId: managersGroup.id,
        addedAt: new Date(0),
        addedBy: owner.id,
      },
      {
        userId: worker.id,
        groupId: viewersGroup.id,
        addedAt: new Date(0),
        addedBy: owner.id,
      },
      {
        userId: legacyWorker.id,
        groupId: creatorsGroup.id,
        addedAt: new Date(0),
        addedBy: owner.id,
      },
    ],
  });

  const workspaceRepository = new InMemoryWorkspaceRepository([workspace]);
  const groupRepository = new InMemoryPermissionGroupRepository([
    managersGroup,
    creatorsGroup,
    viewersGroup,
  ]);
  const registry = new InMemoryAdminRegistry(
    workspaceRepository,
    groupRepository,
  );
  const users = createUsersService({
    users: [
      manager,
      restrictedManager,
      managerWithoutDeactivate,
      managerTarget,
      owner,
      worker,
      legacyWorker,
      unaffiliatedLegacy,
      outsider,
    ],
    roleCatalog: catalog,
  });
  const tenants = createTenantsService([tenant]);
  const roles = catalog as unknown as RolesService;
  const query = new AdminQueryService(
    users.service,
    roles,
    tenants.service,
    registry,
  );
  const assignments = new AdminWorkspaceAssignmentService(
    users.service,
    registry,
  );
  const userCommands = new AdminUserService(
    users.service,
    new AdminRoleAssignmentService(roles),
    new AdminUserTenantService(users.service, tenants.service, registry),
    assignments,
  );

  return {
    manager,
    restrictedManager,
    managerWithoutDeactivate,
    managerTarget,
    owner,
    worker,
    legacyWorker,
    unaffiliatedLegacy,
    outsider,
    customRole,
    foreignRole,
    tenantManagerRole,
    workspace,
    creatorsGroup,
    viewersGroup,
    workspaceRepository,
    users,
    service: new TenantPeopleService(
      query,
      roles,
      tenants.service,
      userCommands,
      assignments,
      users.service,
    ),
  };
}

describe('TenantPeopleService directory', () => {
  it('scopes tenants, roles, workspaces and users strictly to the tenant', async () => {
    const h = harness();

    const directory = await h.service.getDirectory(h.manager);

    expect(directory.tenant).toMatchObject({
      id: 'tenant-1',
      name: 'Mara Studio Group',
      slug: 'mara-studio-group',
    });
    expect(directory.roles.map((role) => role.key).sort()).toEqual([
      'content-lead',
      'worker',
    ]);
    expect(directory.workspaces).toHaveLength(1);
    expect(directory.workspaces[0]).toMatchObject({
      workspace: { id: h.workspace.id, name: 'Northlight Studio' },
      groups: expect.arrayContaining([
        expect.objectContaining({
          id: h.creatorsGroup.id,
          name: 'Creators',
          permissions: ['posts:create'],
        }),
      ]),
    });

    const userIds = directory.users.map((row) => row.user.id);
    expect(userIds).toEqual(
      expect.arrayContaining([h.manager.id, h.worker.id, h.managerTarget.id]),
    );
    expect(userIds).not.toContain(h.legacyWorker.id);
    expect(userIds).not.toContain(h.unaffiliatedLegacy.id);
    expect(userIds).not.toContain(h.outsider.id);
    expect(
      directory.users.every(
        (row) => row.user.tenantId === directory.tenant.id,
      ),
    ).toBe(true);
  });

  it('requires the users:view permission', async () => {
    const h = harness();
    const viewer = makeUser({
      id: 'viewer-1',
      tenantId: 'tenant-1',
      permissions: [],
    });

    await expect(h.service.getDirectory(viewer)).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your role does not include "users:view".',
    });
  });
});

describe('TenantPeopleService.createUser', () => {
  it('creates a worker attached to the actor tenant by default', async () => {
    const h = harness();

    const created = await h.service.createUser(h.manager, {
      email: 'New.Worker@Example.com',
      displayName: 'New Worker',
      password: 'Password123!',
    });

    expect(created).toMatchObject({
      email: 'new.worker@example.com',
      displayName: 'New Worker',
      globalRole: 'worker',
      roleId: 'role-worker',
      tenantId: 'tenant-1',
    });
    expect(h.users.repository.items.get(created.id)?.tenantId).toBe('tenant-1');
  });

  it('allows tenant custom roles but rejects privileged roles', async () => {
    const h = harness();

    const created = await h.service.createUser(h.manager, {
      email: 'lead@example.com',
      displayName: 'Lena Lead',
      password: 'Password123!',
      roleId: h.customRole.id,
    });
    expect(created).toMatchObject({
      globalRole: 'content-lead',
      roleId: h.customRole.id,
      tenantId: 'tenant-1',
    });

    await expect(
      h.service.createUser(h.manager, {
        email: 'tenant.manager@example.com',
        displayName: 'Tenant Manager',
        password: 'Password123!',
        roleId: h.tenantManagerRole.id,
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringMatching(/cannot be created or assigned/),
    });

    await expect(
      h.service.createUser(h.manager, {
        email: 'global.manager@example.com',
        displayName: 'Global Manager',
        password: 'Password123!',
        roleId: 'role-manager',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('requires the users:create permission', async () => {
    const h = harness();
    const viewer = makeUser({
      id: 'viewer-1',
      tenantId: 'tenant-1',
      permissions: ['users:view'],
    });

    await expect(
      h.service.createUser(viewer, {
        email: 'new@example.com',
        displayName: 'New User',
        password: 'Password123!',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your role does not include "users:create".',
    });
  });
});

describe('TenantPeopleService.updateUser', () => {
  it('renames and changes the role of a tenant worker without moving the tenant', async () => {
    const h = harness();

    const renamed = await h.service.updateUser(h.manager, h.worker.id, {
      displayName: 'Renamed Worker',
    });
    expect(renamed.displayName).toBe('Renamed Worker');
    expect(renamed.tenantId).toBe('tenant-1');

    const promoted = await h.service.updateUser(h.manager, h.worker.id, {
      roleId: h.customRole.id,
    });
    expect(promoted).toMatchObject({
      roleId: h.customRole.id,
      globalRole: 'content-lead',
      tenantId: 'tenant-1',
    });
  });

  it('rejects tenantless, foreign-tenant and privileged targets', async () => {
    const h = harness();

    await expect(
      h.service.updateUser(h.manager, h.legacyWorker.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only update users in your tenant.',
    });

    await expect(
      h.service.updateUser(h.manager, h.outsider.id, { displayName: 'Nope' }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only update users in your tenant.',
    });

    await expect(
      h.service.updateUser(h.manager, h.managerTarget.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers and super admins are read-only here.',
    });
  });

  it('requires users:deactivate for active-state changes', async () => {
    const h = harness();

    await expect(
      h.service.updateUser(h.managerWithoutDeactivate, h.worker.id, {
        active: false,
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your role does not include "users:deactivate".',
    });

    const updated = await h.service.updateUser(h.manager, h.worker.id, {
      active: false,
    });
    expect(updated.active).toBe(false);
  });

  it('rejects assigning a privileged tenant role', async () => {
    const h = harness();

    await expect(
      h.service.updateUser(h.manager, h.worker.id, {
        roleId: h.tenantManagerRole.id,
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringMatching(/cannot be created or assigned/),
    });
  });
});

describe('TenantPeopleService.assignWorkspaces', () => {
  it('rejects tenantless, privileged and foreign-tenant targets', async () => {
    const h = harness();

    await expect(
      h.service.assignWorkspaces(h.manager, h.legacyWorker.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only manage users in your tenant.',
    });

    await expect(
      h.service.assignWorkspaces(h.manager, h.managerTarget.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers and super admins are read-only here.',
    });

    await expect(
      h.service.assignWorkspaces(h.manager, h.outsider.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only manage users in your tenant.',
    });
  });

  it('requires the remove permission when a membership is dropped', async () => {
    const h = harness();

    await expect(
      h.service.assignWorkspaces(h.restrictedManager, h.worker.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringContaining('workspace-members:remove'),
    });

    const stored = await h.workspaceRepository.findById(h.workspace.id);
    expect(stored?.membershipFor(h.worker.id)).not.toBeNull();
  });

  it('keeps owner memberships locked through the domain rule', async () => {
    const h = harness();

    await expect(
      h.service.assignWorkspaces(h.manager, h.owner.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'The workspace owner cannot be removed.',
    });
  });

  it('requires the workspace-members:assign permission', async () => {
    const h = harness();
    const viewer = makeUser({
      id: 'viewer-1',
      tenantId: 'tenant-1',
      permissions: ['users:view'],
    });

    await expect(
      h.service.assignWorkspaces(viewer, h.worker.id, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your role does not include "workspace-members:assign".',
    });
  });
});
