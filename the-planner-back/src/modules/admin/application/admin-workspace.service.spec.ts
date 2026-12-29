import { describe, expect, it } from 'vitest';
import {
  InMemoryAdminRegistry,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { CreateWorkspaceForOwnerUseCase } from '../../workspaces/application/use-cases/create-workspace-for-owner.use-case.js';
import { AdminWorkspaceService } from './admin-workspace.service.js';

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
    useCase: new AdminWorkspaceService(
      users.service,
      tenants.service,
      createForOwner,
      new InMemoryAdminRegistry(workspaces),
    ),
  };
}

describe('AdminWorkspaceService.create', () => {
  it('lets a tenant manager create a workspace owned by themselves', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.create(h.tenantManager, {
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
      h.useCase.create(h.detachedManager, { name: 'Nope' }),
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

    const created = await h.useCase.create(h.admin, {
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
      h.useCase.create(h.admin, {
        name: 'Orphan Studio',
        ownerEmail: 'missing@example.com',
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('provisions a tenant for a manager owner before creating the workspace', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.create(h.admin, {
      name: 'Provisioned Studio',
      ownerEmail: 'owner-2@example.com',
    });

    const tenant = await h.tenants.repository.findByOwnerId('owner-2');
    expect(tenant?.name).toBe('Studio Owner tenant');
    expect((await h.workspaces.findById(created.id))?.tenantId).toBe(
      tenant?.id,
    );
    expect(h.users.repository.items.get('owner-2')?.tenantId).toBe(tenant?.id);
  });

  it('defaults a superadmin-created workspace to the admin as owner', async () => {
    const h = workspaceCreationHarness();

    const created = await h.useCase.create(h.admin, {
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
    useCase: new AdminWorkspaceService(
      users.service,
      {} as never,
      {} as never,
      registry,
    ),
  };
}

describe('AdminWorkspaceService.setManagers', () => {
  it('adds and removes managers while never listing the owner as an explicit manager', async () => {
    const h = setManagersHarness();

    const added = await h.useCase.setManagers(h.admin, h.workspace.id, {
      managerIds: ['owner-1', 'manager-1', 'manager-1'],
    });
    expect(added).toEqual({ ok: true });
    expect((await h.workspaces.findById(h.workspace.id))?.managerIds).toEqual([
      'manager-1',
    ]);

    await h.useCase.setManagers(h.admin, h.workspace.id, {
      managerIds: ['manager-1'],
    });
    expect((await h.workspaces.findById(h.workspace.id))?.managerIds).toEqual([
      'manager-1',
    ]);

    await h.useCase.setManagers(h.admin, h.workspace.id, { managerIds: [] });
    expect((await h.workspaces.findById(h.workspace.id))?.managerIds).toEqual(
      [],
    );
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
    const useCase = new AdminWorkspaceService(
      createUsersService({ users: [managerWithoutPermission] }).service,
      {} as never,
      {} as never,
      new InMemoryAdminRegistry(new InMemoryWorkspaceRepository([h.workspace])),
    );

    await expect(
      useCase.setManagers(managerWithoutPermission, h.workspace.id, {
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
      h.useCase.setManagers(h.admin, 'missing', { managerIds: [] }),
    ).rejects.toMatchObject({ code: 'not_found' });

    await expect(
      h.useCase.setManagers(h.admin, h.workspace.id, {
        managerIds: [h.worker.id],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: expect.stringMatching(/does not have the manager role/),
    });

    await expect(
      h.useCase.setManagers(h.tenantManager, h.workspace.id, {
        managerIds: [h.managerTwo.id],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers must belong to your tenant.',
    });

    await expect(
      h.useCase.setManagers(h.tenantManager, h.foreignWorkspace.id, {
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
