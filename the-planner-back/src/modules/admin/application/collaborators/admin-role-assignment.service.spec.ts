import { describe, expect, it } from 'vitest';
import type { RolesService } from '../../../roles/application/roles.service.js';
import {
  FakeRoleCatalog,
  makeRole,
  makeUser,
} from '../../../../../test/support/fakes.js';
import { AdminRoleAssignmentService } from './admin-role-assignment.service.js';

const worker = makeRole({ id: 'role-worker', key: 'worker' });
const globalManager = makeRole({
  id: 'role-manager',
  key: 'manager',
  tenantId: null,
  permissions: ['users:create'],
});
const tenantManager = makeRole({
  id: 'role-manager-t1',
  key: 'manager',
  tenantId: 'tenant-1',
  permissions: ['users:create'],
});
const tenantManagerTwo = makeRole({
  id: 'role-manager-t2',
  key: 'manager',
  tenantId: 'tenant-2',
  permissions: ['users:create'],
});
const contentLead = makeRole({
  id: 'role-content-t1',
  key: 'content-lead',
  tenantId: 'tenant-1',
  name: 'Content Lead',
  permissions: ['users:view'],
});

function service() {
  const catalog = new FakeRoleCatalog([
    worker,
    globalManager,
    tenantManager,
    tenantManagerTwo,
    contentLead,
  ]);
  return {
    catalog,
    service: new AdminRoleAssignmentService(
      catalog as unknown as RolesService,
    ),
  };
}

describe('AdminRoleAssignmentService role resolution', () => {
  it('resolves an explicit role id through the assignability policy', async () => {
    const h = service();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    await expect(
      h.service.resolveAssignableRole(manager, { roleId: contentLead.id }),
    ).resolves.toMatchObject({ id: contentLead.id });
    await expect(
      h.service.resolveAssignableRole(manager, { roleId: tenantManagerTwo.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('keeps the fallback user current role when no role is supplied', async () => {
    const h = service();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const fallback = makeUser({
      id: 'user-1',
      roleId: tenantManager.id,
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    const role = await h.service.resolveAssignableRole(
      admin,
      {},
      fallback,
    );

    expect(role.id).toBe(tenantManager.id);
  });

  it('defaults new users without a role to the global worker role', async () => {
    const h = service();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    const role = await h.service.resolveAssignableRole(admin, {});

    expect(role.id).toBe(worker.id);
  });

  it('throws not found when no worker role exists', async () => {
    const catalog = new FakeRoleCatalog([globalManager]);
    const serviceWithoutWorker = new AdminRoleAssignmentService(
      catalog as unknown as RolesService,
    );
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    await expect(
      serviceWithoutWorker.resolveAssignableRole(admin, {}),
    ).rejects.toMatchObject({ code: 'not_found', message: 'Role was not found.' });
  });

  it('lets a non-superadmin assign workers and their own tenant roles only', async () => {
    const h = service();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    await expect(
      h.service.resolveAssignableRole(manager, { globalRole: 'worker' }),
    ).resolves.toMatchObject({ id: worker.id });
    await expect(
      h.service.resolveAssignableRole(manager, {
        globalRole: 'content-lead',
      }),
    ).resolves.toMatchObject({ id: contentLead.id });
    await expect(
      h.service.resolveAssignableRole(manager, {
        globalRole: 'unknown-role',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You cannot assign that role.',
    });
  });

  it('uses the target tenant role for a superadmin assignment', async () => {
    const h = service();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    const role = await h.service.resolveAssignableRole(admin, {
      globalRole: 'manager',
      tenantId: 'tenant-2',
    });

    expect(role.id).toBe(tenantManagerTwo.id);
  });
});

describe('AdminRoleAssignmentService tenant resolution', () => {
  it('forces non-superadmins onto their own tenant', () => {
    const h = service();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    expect(
      h.service.resolveTenantId(manager, worker, 'tenant-9'),
    ).toBe('tenant-1');
  });

  it('requires a tenant for non-superadmin assignments', () => {
    const h = service();
    const detached = makeUser({ id: 'manager-1', globalRole: 'manager' });

    expect(() => h.service.resolveTenantId(detached, worker)).toThrow(
      'Your account is not attached to a tenant.',
    );
  });

  it('prefers a tenant-owned role, then the requested tenant for superadmins', () => {
    const h = service();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    expect(
      h.service.resolveTenantId(admin, tenantManager, 'tenant-9'),
    ).toBe('tenant-1');
    expect(h.service.resolveTenantId(admin, worker, 'tenant-9')).toBe(
      'tenant-9',
    );
    expect(h.service.resolveTenantId(admin, worker)).toBeNull();
  });
});
