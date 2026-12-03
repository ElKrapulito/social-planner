import { describe, expect, it } from 'vitest';
import { ALL_PLATFORM_PERMISSIONS } from '../../../roles/domain/permission.js';
import {
  FakeRoleCatalog,
  InMemoryAdminRegistry,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeRole,
  makeSystemRoles,
  makeUser,
} from '../../../../../test/support/fakes.js';
import { AdminRoleAssignmentService } from '../collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from '../collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from '../collaborators/admin-workspace-assignment.service.js';
import { CreateAdminUserUseCase } from './create-admin-user.use-case.js';
import { UpdateAdminUserUseCase } from './update-admin-user.use-case.js';

const contentLead = makeRole({
  id: 'role-content-t1',
  tenantId: 'tenant-1',
  key: 'content-lead',
  name: 'Content Lead',
  permissions: ['users:view'],
  workspacePermissions: ['posts:view'],
});
const foreignContentLead = makeRole({
  id: 'role-content-t2',
  tenantId: 'tenant-2',
  key: 'content-lead',
  name: 'Foreign Content Lead',
  permissions: ['users:view'],
});

function harness() {
  const admin = makeUser({
    id: 'admin-1',
    globalRole: 'superadmin',
    permissions: [...ALL_PLATFORM_PERMISSIONS],
  });
  const manager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    permissions: ['users:view', 'users:update', 'users:deactivate'],
  });
  const managerWithoutDeactivate = makeUser({
    id: 'manager-2',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    permissions: ['users:view', 'users:update'],
  });
  const detachedManager = makeUser({
    id: 'manager-3',
    globalRole: 'manager',
    tenantId: null,
    permissions: ['users:update'],
  });
  const worker = makeUser({
    id: 'worker-1',
    tenantId: 'tenant-1',
    roleId: 'role-worker',
    globalRole: 'worker',
  });
  const managerTarget = makeUser({
    id: 'manager-target',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    roleId: 'role-manager',
  });
  const otherTenantWorker = makeUser({
    id: 'worker-2',
    tenantId: 'tenant-2',
    roleId: 'role-worker',
    globalRole: 'worker',
  });

  const roles = [
    ...makeSystemRoles(),
    contentLead,
    foreignContentLead,
  ];
  const catalog = new FakeRoleCatalog(roles);
  const users = createUsersService({
    users: [
      admin,
      manager,
      managerWithoutDeactivate,
      detachedManager,
      worker,
      managerTarget,
      otherTenantWorker,
    ],
    roles,
  });
  const tenants = createTenantsService([]);
  const registry = new InMemoryAdminRegistry(new InMemoryWorkspaceRepository());
  const roleAssignment = new AdminRoleAssignmentService(
    catalog as never,
  );
  const userTenants = new AdminUserTenantService(
    users.service,
    tenants.service,
    registry,
  );
  const assignments = new AdminWorkspaceAssignmentService(
    users.service,
    registry,
  );

  return {
    admin,
    manager,
    managerWithoutDeactivate,
    detachedManager,
    worker,
    managerTarget,
    otherTenantWorker,
    users,
    service: new UpdateAdminUserUseCase(
      users.service,
      roleAssignment,
      userTenants,
      assignments,
    ),
    createService: new CreateAdminUserUseCase(
      users.service,
      roleAssignment,
      userTenants,
      assignments,
    ),
  };
}

describe('UpdateAdminUserUseCase authorization guards', () => {
  it('blocks non-superadmins without a tenant and cross-tenant updates', async () => {
    const h = harness();

    await expect(
      h.service.execute(h.detachedManager, h.worker.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your account is not attached to a tenant yet.',
    });

    await expect(
      h.service.execute(h.manager, h.otherTenantWorker.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only update users in your tenant.',
    });
  });

  it('blocks non-superadmins from updating manager and superadmin accounts', async () => {
    const h = harness();
    const superadminTarget = makeUser({
      id: 'admin-target',
      globalRole: 'superadmin',
      tenantId: 'tenant-1',
    });
    await h.users.repository.save(superadminTarget);

    await expect(
      h.service.execute(h.manager, h.managerTarget.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You cannot update this account.',
    });
    await expect(
      h.service.execute(h.manager, superadminTarget.id, {
        displayName: 'Nope',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You cannot update this account.',
    });
  });

  it('blocks tenant moves and manager assignments from non-superadmins', async () => {
    const h = harness();

    await expect(
      h.service.execute(h.manager, h.worker.id, { tenantId: 'tenant-2' }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You cannot move users to another tenant.',
    });
    await expect(
      h.service.execute(h.manager, h.worker.id, { managedWorkspaceIds: [] }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Only super admins can assign managers to workspaces.',
    });
  });

  it('blocks self-deactivation and role changes on the acting superadmin', async () => {
    const h = harness();

    await expect(
      h.service.execute(h.admin, h.admin.id, { active: false }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'You cannot disable your own account.',
    });

    await expect(
      h.service.execute(h.admin, h.admin.id, {
        roleId: 'role-worker',
        globalRole: 'worker',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'You cannot change your own super admin role.',
    });
  });

  it('requires the deactivation platform permission for account state changes', async () => {
    const h = harness();

    await expect(
      h.service.execute(h.managerWithoutDeactivate, h.worker.id, {
        active: false,
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your role does not include "users:deactivate".',
    });
    expect(h.users.repository.items.get(h.worker.id)?.active).toBe(true);
  });

  it('rejects a role owned by a different tenant than the requested tenant', async () => {
    const h = harness();

    await expect(
      h.service.execute(h.admin, h.worker.id, {
        roleId: foreignContentLead.id,
        globalRole: foreignContentLead.key,
        tenantId: 'tenant-1',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'That role belongs to a different tenant.',
    });
  });
});

describe('UpdateAdminUserUseCase role and state changes', () => {
  it('changes the role, tenant and hydrated permissions', async () => {
    const h = harness();

    const updated = await h.service.execute(h.admin, h.worker.id, {
      roleId: contentLead.id,
      globalRole: contentLead.key,
    });

    expect(updated).toMatchObject({
      roleId: contentLead.id,
      globalRole: 'content-lead',
      tenantId: 'tenant-1',
      permissions: ['users:view'],
      workspacePermissions: ['posts:view'],
    });
    expect(h.users.repository.items.get(h.worker.id)?.globalRole).toBe(
      'content-lead',
    );
  });

  it('deactivates a worker and increments the session version', async () => {
    const h = harness();

    const updated = await h.service.execute(h.manager, h.worker.id, {
      active: false,
    });

    expect(updated.active).toBe(false);
    expect(updated.sessionVersion).toBe(1);
    expect(h.users.repository.items.get(h.worker.id)?.sessionVersion).toBe(1);
  });

  it('renames a user without touching the tenant', async () => {
    const h = harness();

    const updated = await h.service.execute(h.manager, h.worker.id, {
      displayName: '  Renamed Worker  ',
    });

    expect(updated.displayName).toBe('Renamed Worker');
    expect(updated.tenantId).toBe('tenant-1');
    expect(updated.sessionVersion).toBe(0);
  });
});

describe('CreateAdminUserUseCase guards and tenant provisioning', () => {
  it('blocks non-superadmins from assigning workspace managers', async () => {
    const h = harness();

    await expect(
      h.createService.execute(h.manager, {
        email: 'new@example.com',
        displayName: 'New User',
        password: 'Password123!',
        roleId: 'role-worker',
        managedWorkspaceIds: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Only super admins can assign managers to workspaces.',
    });
  });

  it('creates a worker in the manager tenant with hydrated role permissions', async () => {
    const h = harness();

    const created = await h.createService.execute(h.manager, {
      email: 'new.worker@example.com',
      displayName: '  New Worker  ',
      password: 'Password123!',
      roleId: 'role-worker',
      globalRole: 'worker',
    });

    expect(created).toMatchObject({
      email: 'new.worker@example.com',
      displayName: 'New Worker',
      globalRole: 'worker',
      tenantId: 'tenant-1',
      permissions: [],
      workspacePermissions: [],
    });
    expect(h.users.repository.items.get(created.id)?.tenantId).toBe('tenant-1');
  });

  it('provisions a personal tenant when a superadmin creates a manager', async () => {
    const h = harness();

    const created = await h.createService.execute(h.admin, {
      email: 'new.manager@example.com',
      displayName: 'New Manager',
      password: 'Password123!',
      roleId: 'role-manager',
      globalRole: 'manager',
    });

    expect(created.globalRole).toBe('manager');
    expect(created.tenantId).not.toBeNull();
    expect(created.tenantId).not.toBe('tenant-1');
    expect(h.users.repository.items.get(created.id)?.tenantId).toBe(
      created.tenantId,
    );
  });
});
