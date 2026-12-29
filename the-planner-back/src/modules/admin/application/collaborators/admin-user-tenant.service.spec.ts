import { describe, expect, it, vi } from 'vitest';
import {
  InMemoryAdminRegistry,
  InMemoryWorkspaceRepository,
  createTenantsService,
  createUsersService,
  makeTenant,
  makeUser,
  makeWorkspace,
} from '../../../../../test/support/fakes.js';
import { AdminUserTenantService } from './admin-user-tenant.service.js';

function harness(options: {
  users?: ReturnType<typeof makeUser>[];
  tenants?: ReturnType<typeof makeTenant>[];
  workspaces?: ReturnType<typeof makeWorkspace>[];
} = {}) {
  const users = createUsersService({ users: options.users ?? [] });
  const tenants = createTenantsService(options.tenants ?? []);
  const workspaces = new InMemoryWorkspaceRepository(options.workspaces ?? []);
  const registry = new InMemoryAdminRegistry(workspaces);
  return {
    users,
    tenants,
    workspaces,
    registry,
    service: new AdminUserTenantService(
      users.service,
      tenants.service,
      registry,
    ),
  };
}

describe('AdminUserTenantService.ensureManagerTenant', () => {
  it('leaves workers untouched', async () => {
    const worker = makeUser({ id: 'worker-1', globalRole: 'worker' });
    const h = harness({ users: [worker] });

    const result = await h.service.ensureManagerTenant(worker, 'Ignored');

    expect(result).toBe(worker);
    expect(h.tenants.repository.items.size).toBe(0);
    expect(h.users.repository.items.get(worker.id)?.tenantId).toBeNull();
  });

  it('reuses a tenant owned by the manager', async () => {
    const manager = makeUser({
      id: 'manager-1',
      displayName: 'Maya',
      globalRole: 'manager',
    });
    const tenant = makeTenant({ id: 'tenant-1', ownerId: manager.id });
    const h = harness({ users: [manager], tenants: [tenant] });

    const result = await h.service.ensureManagerTenant(manager);

    expect(result.tenantId).toBe('tenant-1');
    expect(h.users.repository.items.get(manager.id)?.tenantId).toBe('tenant-1');
  });

  it('recognizes an existing tenant by id when it is owned by the manager', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const tenant = makeTenant({ id: 'tenant-1', ownerId: manager.id });
    const h = harness({ users: [manager], tenants: [tenant] });

    const result = await h.service.ensureManagerTenant(manager);

    expect(result.tenantId).toBe('tenant-1');
    expect(result).toBe(manager);
  });

  it('creates a personal tenant when the current tenant belongs to someone else', async () => {
    const manager = makeUser({
      id: 'manager-1',
      displayName: 'Maya',
      globalRole: 'manager',
      tenantId: 'tenant-other',
    });
    const otherTenant = makeTenant({
      id: 'tenant-other',
      ownerId: 'someone-else',
    });
    const h = harness({ users: [manager], tenants: [otherTenant] });

    const result = await h.service.ensureManagerTenant(manager);

    expect(result.tenantId).not.toBe('tenant-other');
    expect(h.tenants.repository.items.get(result.tenantId!)?.name).toBe(
      'Maya tenant',
    );
    expect(h.tenants.repository.items.get(result.tenantId!)?.ownerId).toBe(
      manager.id,
    );
  });

  it('uses the supplied tenant name for a new tenant', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-other',
    });
    const h = harness({
      users: [manager],
      tenants: [makeTenant({ id: 'tenant-other', ownerId: 'someone-else' })],
    });

    const result = await h.service.ensureManagerTenant(manager, 'Studio Group');

    expect(h.tenants.repository.items.get(result.tenantId!)?.name).toBe(
      'Studio Group',
    );
  });
});

describe('AdminUserTenantService.resolvePlannedTenant', () => {
  const managerRole = {
    id: 'role-manager',
    key: 'manager',
    tenantId: null,
  } as never;
  const workerRole = {
    id: 'role-worker',
    key: 'worker',
    tenantId: null,
  } as never;

  it('plans the manager tenant and reports whether it changes', async () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const h = harness({
      users: [manager],
      tenants: [makeTenant({ id: 'tenant-1', ownerId: manager.id })],
    });

    await expect(
      h.service.resolvePlannedTenant(manager, managerRole, 'tenant-9'),
    ).resolves.toEqual({ tenantId: 'tenant-1', changes: false });

    manager.setTenant('tenant-old');
    await expect(
      h.service.resolvePlannedTenant(manager, managerRole, 'tenant-9'),
    ).resolves.toEqual({ tenantId: 'tenant-1', changes: true });
  });

  it('plans a new tenant for a manager without one', async () => {
    const manager = makeUser({ id: 'manager-1', globalRole: 'manager' });
    const h = harness({ users: [manager] });

    await expect(
      h.service.resolvePlannedTenant(manager, managerRole, 'tenant-9'),
    ).resolves.toEqual({ tenantId: undefined, changes: true });
  });

  it('prefers a tenant-owned role and otherwise honours the requested tenant', async () => {
    const h = harness();
    const user = makeUser({ id: 'user-1', tenantId: 'tenant-1' });

    await expect(
      h.service.resolvePlannedTenant(
        user,
        { key: 'worker', tenantId: 'tenant-2' } as never,
        'tenant-9',
      ),
    ).resolves.toEqual({ tenantId: 'tenant-2', changes: true });

    await expect(
      h.service.resolvePlannedTenant(user, workerRole, 'tenant-2'),
    ).resolves.toEqual({ tenantId: 'tenant-2', changes: true });

    await expect(
      h.service.resolvePlannedTenant(user, workerRole, undefined),
    ).resolves.toEqual({ tenantId: 'tenant-1', changes: false });
  });
});

describe('AdminUserTenantService owned-workspace guard', () => {
  it('blocks a move when the user owns a tenant workspace', async () => {
    const user = makeUser({ id: 'owner-1', displayName: 'Maya' });
    const h = harness({
      users: [user],
      workspaces: [
        makeWorkspace({
          id: 'workspace-1',
          name: 'Owned Studio',
          tenantId: 'tenant-1',
          ownerId: user.id,
        }),
      ],
    });

    await expect(
      h.service.assertOwnedWorkspacesStayInTenant(user, 'tenant-2'),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Transfer ownership of "Owned Studio" before moving Maya to another tenant.',
    });
  });

  it('allows moves that keep the workspace tenant and platform workspaces', async () => {
    const user = makeUser({ id: 'owner-1' });
    const h = harness({
      users: [user],
      workspaces: [
        makeWorkspace({
          id: 'workspace-same',
          tenantId: 'tenant-2',
          ownerId: user.id,
        }),
        makeWorkspace({
          id: 'workspace-platform',
          tenantId: null,
          ownerId: user.id,
        }),
      ],
    });

    await expect(
      h.service.assertOwnedWorkspacesStayInTenant(user, 'tenant-2'),
    ).resolves.toBeUndefined();
  });

  it('treats an undefined target tenant as a move for every tenant-owned workspace', async () => {
    const user = makeUser({ id: 'owner-1' });
    const h = harness({
      users: [user],
      workspaces: [
        makeWorkspace({
          id: 'workspace-1',
          tenantId: 'tenant-1',
          ownerId: user.id,
        }),
      ],
    });

    await expect(
      h.service.assertOwnedWorkspacesStayInTenant(user, undefined),
    ).rejects.toMatchObject({ code: 'conflict' });
  });
});

describe('AdminUserTenantService reconciliation', () => {
  it('clears memberships and manager assignments outside the tenant but keeps platform workspaces', async () => {
    const user = makeUser({ id: 'user-1', tenantId: 'tenant-2' });
    const oldWorkspace = makeWorkspace({
      id: 'workspace-old',
      tenantId: 'tenant-1',
      memberships: [
        {
          userId: user.id,
          groupId: 'group-1',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
      managerIds: [user.id],
    });
    const platformWorkspace = makeWorkspace({
      id: 'workspace-platform',
      tenantId: null,
      memberships: [
        {
          userId: user.id,
          groupId: 'group-1',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
      managerIds: [user.id],
    });
    const h = harness({
      users: [user],
      workspaces: [oldWorkspace, platformWorkspace],
    });
    const saveWorkspace = vi.spyOn(h.registry, 'saveWorkspace');

    await h.service.reconcileTenantAccess(user);

    const storedOld = await h.workspaces.findById('workspace-old');
    const storedPlatform = await h.workspaces.findById('workspace-platform');
    expect(storedOld?.membershipFor(user.id)).toBeNull();
    expect(storedOld?.managerIds).not.toContain(user.id);
    expect(storedPlatform?.membershipFor(user.id)).not.toBeNull();
    expect(storedPlatform?.managerIds).toContain(user.id);
    expect(saveWorkspace).toHaveBeenCalledTimes(1);
  });

  it('never strips access from a workspace the user owns', async () => {
    const user = makeUser({ id: 'user-1', tenantId: 'tenant-2' });
    const owned = makeWorkspace({
      id: 'workspace-owned',
      tenantId: 'tenant-1',
      ownerId: user.id,
      memberships: [
        {
          userId: user.id,
          groupId: 'group-1',
          addedAt: new Date(0),
          addedBy: user.id,
        },
      ],
      managerIds: [user.id],
    });
    const h = harness({ users: [user], workspaces: [owned] });

    await h.service.reconcileTenantAccess(user);

    expect((await h.workspaces.findById(owned.id))?.membershipFor(user.id)).not.toBeNull();
  });

  it('does not save workspaces that had no access to clear', async () => {
    const user = makeUser({ id: 'user-1', tenantId: 'tenant-2' });
    const h = harness({
      users: [user],
      workspaces: [
        makeWorkspace({ id: 'workspace-1', tenantId: 'tenant-1' }),
      ],
    });
    const saveWorkspace = vi.spyOn(h.registry, 'saveWorkspace');

    await h.service.reconcileTenantAccess(user);

    expect(saveWorkspace).not.toHaveBeenCalled();
  });

  it('clears explicit manager assignments on every workspace', async () => {
    const user = makeUser({ id: 'user-1' });
    const h = harness({
      users: [user],
      workspaces: [
        makeWorkspace({ id: 'workspace-1', managerIds: [user.id] }),
        makeWorkspace({ id: 'workspace-2', tenantId: 'tenant-1', managerIds: [user.id] }),
        makeWorkspace({ id: 'workspace-3' }),
      ],
    });
    const saveWorkspace = vi.spyOn(h.registry, 'saveWorkspace');

    await h.service.clearManagerAssignments(user.id);

    expect((await h.workspaces.findById('workspace-1'))?.managerIds).toEqual([]);
    expect((await h.workspaces.findById('workspace-2'))?.managerIds).toEqual([]);
    expect(saveWorkspace).toHaveBeenCalledTimes(2);
  });
});
