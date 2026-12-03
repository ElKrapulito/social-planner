import { describe, expect, it, vi } from 'vitest';
import type { RolesService } from '../../roles/application/roles.service.js';
import { Role } from '../../roles/domain/role.js';
import {
  InMemoryAdminRegistry,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeRole,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { AdminRoleTenantService } from './admin-role-tenant.service.js';

function serviceWithoutTenantsOrRegistry(
  roles: RolesService,
): AdminRoleTenantService {
  return new AdminRoleTenantService(
    roles,
    { list: async () => [] } as never,
    {} as never,
    new InMemoryAdminRegistry(new InMemoryWorkspaceRepository()),
  );
}

describe('AdminRoleTenantService.deleteRole', () => {
  it('blocks deleting a role that still has users', async () => {
    const role = makeRole({ id: 'role-custom', tenantId: 'tenant-1' });
    const user = makeUser({
      id: 'user-1',
      tenantId: 'tenant-1',
      roleId: role.id,
      globalRole: role.key,
    });
    const roles = {
      getRoleById: vi.fn(async () => role),
      deleteRole: vi.fn(async () => undefined),
    } as unknown as RolesService;
    const users = createUsersService({ users: [user], roles: [role] });
    const service = new AdminRoleTenantService(
      roles,
      users.service,
      {} as never,
      new InMemoryAdminRegistry(new InMemoryWorkspaceRepository()),
    );

    await expect(service.deleteRole(user, role.id)).rejects.toMatchObject({
      code: 'conflict',
      message:
        'Move the users in this role to another role before deleting it.',
    });
    expect(roles.deleteRole).not.toHaveBeenCalled();
  });

  it('deletes an unused role through the roles service', async () => {
    const role = makeRole({ id: 'role-custom', tenantId: 'tenant-1' });
    const actor = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const roles = {
      getRoleById: vi.fn(async () => role),
      deleteRole: vi.fn(async () => undefined),
    } as unknown as RolesService;
    const users = createUsersService({ users: [actor] });
    const service = new AdminRoleTenantService(
      roles,
      users.service,
      {} as never,
      new InMemoryAdminRegistry(new InMemoryWorkspaceRepository()),
    );

    await service.deleteRole(actor, role.id);

    expect(roles.deleteRole).toHaveBeenCalledWith(actor, role.id);
  });
});

describe('AdminRoleTenantService.listRoles', () => {
  it('asks the roles service for the actor-scoped role list', async () => {
    const role = makeRole({ id: 'role-custom', tenantId: 'tenant-1' });
    const actor = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const roles = {
      listRolesFor: vi.fn(async () => [role]),
    } as unknown as RolesService;

    const result =
      await serviceWithoutTenantsOrRegistry(roles).listRoles(actor);

    expect(result).toEqual([role]);
    expect(roles.listRolesFor).toHaveBeenCalledWith(actor);
  });
});

describe('AdminRoleTenantService.listTenants', () => {
  it('scopes tenants and counts workspaces, roles and users', async () => {
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const tenants = createTenantsService([
      makeTenant({ id: 'tenant-1', name: 'Tenant One' }),
      makeTenant({ id: 'tenant-2', name: 'Tenant Two' }),
    ]);
    const workspaces = new InMemoryWorkspaceRepository([
      makeWorkspace({ id: 'workspace-1', tenantId: 'tenant-1' }),
      makeWorkspace({ id: 'workspace-2', tenantId: 'tenant-2' }),
      makeWorkspace({ id: 'workspace-3', tenantId: 'tenant-2' }),
    ]);
    const users = createUsersService({
      users: [
        admin,
        manager,
        makeUser({ id: 'worker-1', tenantId: 'tenant-1' }),
        makeUser({ id: 'worker-2', tenantId: 'tenant-2' }),
      ],
    });
    const roles = {
      listRoles: vi.fn(async () => [
        new Role({
          id: 'role-1',
          tenantId: 'tenant-1',
          key: 'custom-1',
          name: 'Custom 1',
          description: '',
          permissions: [],
          workspacePermissions: [],
          system: false,
          locked: false,
          createdAt: new Date(0),
          updatedAt: new Date(0),
        }),
        new Role({
          id: 'role-2',
          tenantId: 'tenant-2',
          key: 'custom-2',
          name: 'Custom 2',
          description: '',
          permissions: [],
          workspacePermissions: [],
          system: false,
          locked: false,
          createdAt: new Date(0),
          updatedAt: new Date(0),
        }),
      ]),
    } as unknown as RolesService;
    const service = new AdminRoleTenantService(
      roles,
      users.service,
      tenants.service,
      new InMemoryAdminRegistry(workspaces),
    );

    const adminRows = await service.listTenants(admin);
    expect(adminRows).toHaveLength(2);
    expect(adminRows.find((row) => row.tenant.id === 'tenant-1')).toMatchObject(
      {
        workspaceCount: 1,
        roleCount: 1,
        userCount: 2,
      },
    );

    const managerRows = await service.listTenants(manager);
    expect(managerRows).toHaveLength(1);
    expect(managerRows[0]?.tenant.id).toBe('tenant-1');
    expect(managerRows[0]?.workspaceCount).toBe(1);
  });
});
