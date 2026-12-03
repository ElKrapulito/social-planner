import { describe, expect, it, vi } from 'vitest';
import type { RolesService } from '../../../roles/application/roles.service.js';
import { Role } from '../../../roles/domain/role.js';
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
  makeRole,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../../test/support/fakes.js';
import { CreateWorkspaceForOwnerUseCase } from '../../../workspaces/application/use-cases/create-workspace-for-owner.use-case.js';
import { CreateAdminWorkspaceUseCase } from './create-admin-workspace.use-case.js';
import { DeleteRoleUseCase } from './delete-role.use-case.js';
import { GetAdminWorkspaceUseCase } from './get-admin-workspace.use-case.js';
import { ListAdminRolesUseCase } from './list-admin-roles.use-case.js';
import { ListAdminTenantsUseCase } from './list-admin-tenants.use-case.js';
import { SetWorkspaceManagersUseCase } from './set-workspace-managers.use-case.js';

function workspaceCreationHarness() {
  const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
  const tenantManager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
  });
  const detachedManager = makeUser({
    id: 'manager-2',
    globalRole: 'manager',
    tenantId: null,
  });
  const ownerManager = makeUser({
    id: 'owner-2',
    displayName: 'Studio Owner',
    globalRole: 'manager',
    tenantId: null,
  });
  const users = createUsersService({
    users: [admin, tenantManager, detachedManager, ownerManager],
  });
  const tenants = createTenantsService([makeTenant({ id: 'tenant-1' })]);
  const workspaces = new InMemoryWorkspaceRepository();
  const groups = new InMemoryPermissionGroupRepository();
  const createForOwner = new CreateWorkspaceForOwnerUseCase(
    workspaces,
    groups,
    users.service,
  );
  return {
    admin,
    tenantManager,
    detachedManager,
    users,
    tenants,
    workspaces,
    groups,
    createForOwner,
    useCase: new CreateAdminWorkspaceUseCase(
      users.service,
      tenants.service,
      createForOwner,
    ),
  };
}

describe('CreateAdminWorkspaceUseCase', () => {
  it('lets a tenant manager create a workspace owned by themselves', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.execute(h.tenantManager, {
      name: '  Tenant Studio  ',
    });

    const stored = await h.workspaces.findById(created.id);
    expect(created.owner).toBe(h.tenantManager.id);
    expect(stored?.tenantId).toBe('tenant-1');
    expect(stored?.name).toBe('Tenant Studio');
    expect(created.slug).toBe(stored?.slug);
  });

  it('forbids a non-superadmin without a tenant', async () => {
    const h = workspaceCreationHarness();

    await expect(
      h.useCase.execute(h.detachedManager, { name: 'Nope' }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Create a tenant before adding workspaces.',
    });
    expect(h.workspaces.items.size).toBe(0);
  });

  it('assigns a workspace to another owner chosen by email', async () => {
    const h = workspaceCreationHarness();
    await h.users.repository.save(
      makeUser({
        id: 'owner-known',
        email: 'owner@example.com',
        displayName: 'Known Owner',
      }),
    );

    const created = await h.useCase.execute(h.admin, {
      name: 'Owner Studio',
      ownerEmail: 'owner@example.com',
      tenantId: 'tenant-1',
    });

    expect(created.owner).toBe('owner-known');
    expect((await h.workspaces.findById(created.id))?.tenantId).toBe(
      'tenant-1',
    );
  });

  it('fails when the requested owner email does not exist', async () => {
    const h = workspaceCreationHarness();

    await expect(
      h.useCase.execute(h.admin, {
        name: 'Orphan Studio',
        ownerEmail: 'missing@example.com',
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('provisions a tenant for a manager owner before creating the workspace', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.execute(h.admin, {
      name: 'Provisioned Studio',
      ownerEmail: 'owner-2@example.com',
    });

    const tenant = await h.tenants.repository.findByOwnerId('owner-2');
    expect(tenant?.name).toBe('Studio Owner tenant');
    expect((await h.workspaces.findById(created.id))?.tenantId).toBe(tenant?.id);
    expect(h.users.repository.items.get('owner-2')?.tenantId).toBe(tenant?.id);
  });

  it('defaults a superadmin-created workspace to the admin as owner', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.execute(h.admin, {
      name: 'Admin Studio',
      tenantId: 'tenant-1',
    });

    expect(created.owner).toBe(h.admin.id);
    expect((await h.workspaces.findById(created.id))?.tenantId).toBe(
      'tenant-1',
    );
  });
});

function setManagersHarness() {
  const admin = makeUser({
    id: 'admin-1',
    globalRole: 'superadmin',
    permissions: ['workspaces:assign-managers'],
  });
  const tenantManager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    permissions: ['workspaces:assign-managers'],
  });
  const managerTwo = makeUser({
    id: 'manager-2',
    globalRole: 'manager',
    tenantId: 'tenant-2',
  });
  const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
  const tenantOneManager = makeUser({
    id: 'manager-3',
    globalRole: 'manager',
    tenantId: 'tenant-1',
  });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    tenantId: 'tenant-1',
    ownerId: 'owner-1',
    managerIds: [],
  });
  const foreignWorkspace = makeWorkspace({
    id: 'workspace-foreign',
    tenantId: 'tenant-2',
    ownerId: 'owner-2',
  });
  const workspaces = new InMemoryWorkspaceRepository([
    workspace,
    foreignWorkspace,
  ]);
  const registry = new InMemoryAdminRegistry(workspaces);
  const users = createUsersService({
    users: [admin, tenantManager, managerTwo, worker, tenantOneManager],
  });
  return {
    admin,
    tenantManager,
    managerTwo,
    worker,
    tenantOneManager,
    workspace,
    foreignWorkspace,
    workspaces,
    useCase: new SetWorkspaceManagersUseCase(users.service, registry),
  };
}

describe('SetWorkspaceManagersUseCase', () => {
  it('adds and removes managers while never listing the owner as an explicit manager', async () => {
    const h = setManagersHarness();

    const added = await h.useCase.execute(h.admin, h.workspace.id, {
      managerIds: ['owner-1', 'manager-1', 'manager-1'],
    });
    expect(added).toEqual({ ok: true });
    expect(
      (await h.workspaces.findById(h.workspace.id))?.managerIds,
    ).toEqual(['manager-1']);

    await h.useCase.execute(h.admin, h.workspace.id, {
      managerIds: ['manager-1'],
    });
    expect(
      (await h.workspaces.findById(h.workspace.id))?.managerIds,
    ).toEqual(['manager-1']);

    await h.useCase.execute(h.admin, h.workspace.id, { managerIds: [] });
    expect(
      (await h.workspaces.findById(h.workspace.id))?.managerIds,
    ).toEqual([]);
  });

  it('requires the manager-assignment platform permission', async () => {
    const h = setManagersHarness();
    const managerWithoutPermission = makeUser({
      id: 'manager-4',
      globalRole: 'manager',
      tenantId: 'tenant-1',
      permissions: [],
    });
    h.workspace.managerIds = [];
    const useCase = new SetWorkspaceManagersUseCase(
      createUsersService({ users: [managerWithoutPermission] }).service,
      new InMemoryAdminRegistry(
        new InMemoryWorkspaceRepository([h.workspace]),
      ),
    );

    await expect(
      useCase.execute(managerWithoutPermission, h.workspace.id, {
        managerIds: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expectedPermissionMessage('workspaces:assign-managers'),
    });
  });

  it('rejects unknown workspaces, non-managers, tenant mismatches and foreign workspaces', async () => {
    const h = setManagersHarness();

    await expect(
      h.useCase.execute(h.admin, 'missing', { managerIds: [] }),
    ).rejects.toMatchObject({ code: 'not_found' });

    await expect(
      h.useCase.execute(h.admin, h.workspace.id, {
        managerIds: [h.worker.id],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: expect.stringMatching(/does not have the manager role/),
    });

    await expect(
      h.useCase.execute(h.tenantManager, h.workspace.id, {
        managerIds: [h.managerTwo.id],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers must belong to your tenant.',
    });

    await expect(
      h.useCase.execute(h.tenantManager, h.foreignWorkspace.id, {
        managerIds: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You do not manage this workspace.',
    });
  });
});

function expectedPermissionMessage(permission: string): string {
  return `Your role does not include "${permission}".`;
}

describe('DeleteRoleUseCase', () => {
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
    const useCase = new DeleteRoleUseCase(
      roles,
      createUsersService({ users: [user], roles: [role] }).service,
    );

    await expect(useCase.execute(user, role.id)).rejects.toMatchObject({
      code: 'conflict',
      message: 'Move the users in this role to another role before deleting it.',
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
    const useCase = new DeleteRoleUseCase(
      roles,
      createUsersService({ users: [actor] }).service,
    );

    await useCase.execute(actor, role.id);

    expect(roles.deleteRole).toHaveBeenCalledWith(actor, role.id);
  });
});

describe('ListAdminRolesUseCase', () => {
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

    const result = await new ListAdminRolesUseCase(roles).execute(actor);

    expect(result).toEqual([role]);
    expect(roles.listRolesFor).toHaveBeenCalledWith(actor);
  });
});

function getWorkspaceHarness() {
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
  const workspaces = new InMemoryWorkspaceRepository([workspace]);
  const registry = new InMemoryAdminRegistry(
    workspaces,
    new InMemoryPermissionGroupRepository([group]),
    new InMemorySocialAccountRepository([
      makeAccount({ id: 'account-1', workspaceId: workspace.id }),
    ]),
    new InMemoryPostRepository([
      makePost({ workspaceId: workspace.id }),
      makePost({ workspaceId: 'workspace-other' }),
    ]),
  );
  const tenant = makeTenant({ id: 'tenant-1', name: 'Northlight Tenant' });
  const tenants = createTenantsService([tenant]);
  const users = createUsersService({ users: [owner, member, manager] });
  return {
    owner,
    member,
    manager,
    workspace,
    tenant,
    useCase: new GetAdminWorkspaceUseCase(
      users.service,
      tenants.service,
      registry,
    ),
  };
}

describe('GetAdminWorkspaceUseCase', () => {
  it('returns owner, tenant, member and manager details with missing users tolerated', async () => {
    const h = getWorkspaceHarness();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    const detail = await h.useCase.execute(admin, h.workspace.id);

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
    const h = getWorkspaceHarness();
    const outsider = makeUser({
      id: 'manager-9',
      globalRole: 'manager',
      tenantId: 'tenant-9',
    });

    await expect(
      h.useCase.execute(outsider, h.workspace.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      h.useCase.execute(outsider, 'missing'),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('ListAdminTenantsUseCase', () => {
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
    const useCase = new ListAdminTenantsUseCase(
      tenants.service,
      users.service,
      roles,
      new InMemoryAdminRegistry(workspaces),
    );

    const adminRows = await useCase.execute(admin);
    expect(adminRows).toHaveLength(2);
    expect(
      adminRows.find((row) => row.tenant.id === 'tenant-1'),
    ).toMatchObject({
      workspaceCount: 1,
      roleCount: 1,
      userCount: 2,
    });

    const managerRows = await useCase.execute(manager);
    expect(managerRows).toHaveLength(1);
    expect(managerRows[0]?.tenant.id).toBe('tenant-1');
    expect(managerRows[0]?.workspaceCount).toBe(1);
  });
});
