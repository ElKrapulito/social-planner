import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  InMemoryPermissionRepository,
  InMemoryRoleRepository,
  makeRole,
  makeUser,
} from '../../../../test/support/fakes.js';
import { RolesService } from './roles.service.js';

function makeService() {
  const roles = new InMemoryRoleRepository();
  const permissions = new InMemoryPermissionRepository();
  return {
    service: new RolesService(roles, permissions),
    roles,
    permissions,
  };
}

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RolesService system seeding', () => {
  it('seeds the permission catalog and the three system roles once', async () => {
    const h = makeService();

    const [roles, permissions] = await Promise.all([
      h.service.listRoles(),
      h.service.listPermissions(),
    ]);

    expect(roles.map((role) => role.key).sort()).toEqual([
      'manager',
      'superadmin',
      'worker',
    ]);
    expect(permissions).toHaveLength(16);
    expect(h.roles.items.size).toBe(3);
    expect(h.permissions.items.size).toBe(16);
  });

  it('restores the superadmin role as locked and fully privileged', async () => {
    const h = makeService();
    await h.service.listRoles();
    const superadmin = await h.service.getRole('superadmin', null);
    superadmin!.locked = false;
    superadmin!.permissions = [];
    await h.roles.save(superadmin!);
    const fresh = new RolesService(h.roles, h.permissions);

    const repaired = await fresh.getRole('superadmin', null);

    expect(repaired?.locked).toBe(true);
    expect(repaired?.permissions).toHaveLength(16);
  });
});

describe('RolesService listing and lookup', () => {
  it('returns all roles to a superadmin and tenant roles plus worker to a manager', async () => {
    const h = makeService();
    await h.service.listRoles();
    const tenantRole = makeRole({
      id: 'role-content',
      tenantId: 'tenant-1',
      key: 'content-lead',
      name: 'Content Lead',
    });
    await h.roles.save(tenantRole);
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    const adminRoles = await h.service.listRolesFor(admin);
    const managerRoles = await h.service.listRolesFor(manager);

    expect(adminRoles).toHaveLength(4);
    expect(managerRoles.map((role) => role.key).sort()).toEqual([
      'content-lead',
      'worker',
    ]);
    expect(await h.service.listRolesFor(makeUser({ tenantId: null }))).toEqual(
      [],
    );
  });

  it('filters assignable roles for tenant managers', async () => {
    const service = makeService().service;
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    expect(await service.listAssignableRoles(admin)).toHaveLength(3);
    expect(await service.listAssignableRoles(manager)).toEqual([
      expect.objectContaining({ key: 'worker' }),
    ]);
  });

  it('resolves roles by key scope, explicit id and fallbacks', async () => {
    const h = makeService();
    await h.service.listRoles();
    const tenantRole = makeRole({
      id: 'role-content',
      tenantId: 'tenant-1',
      key: 'content-lead',
      name: 'Content Lead',
      permissions: ['users:view'],
    });
    await h.roles.save(tenantRole);

    await expect(
      h.service.getRoleForUser(null, 'manager', 'tenant-1'),
    ).resolves.toMatchObject({ key: 'manager', tenantId: null });
    await expect(
      h.service.getRoleForUser(tenantRole.id, 'worker', 'tenant-1'),
    ).resolves.toMatchObject({ id: tenantRole.id });
    await expect(
      h.service.resolveRoleForAssignment('worker', null),
    ).resolves.toMatchObject({ key: 'worker' });
    await expect(
      h.service.resolveRoleForAssignment('missing', null),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(h.service.getRoleById('missing')).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('returns permissions for a role and an empty list when absent', async () => {
    const service = makeService().service;

    expect(await service.permissionsFor('manager', null)).toContain(
      'users:create',
    );
    expect(await service.permissionsFor('missing', null)).toEqual([]);
  });
});

describe('RolesService role creation', () => {
  it('creates a tenant role with a slug key and normalized permissions', async () => {
    const h = makeService();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    const role = await h.service.createRole(manager, {
      name: '  Content Lead  ',
      description: '  Leads content  ',
      permissions: ['users:view', 'users:view', 'bogus'],
      workspacePermissions: ['posts:view', 'bogus'],
    });

    expect(role).toMatchObject({
      tenantId: 'tenant-1',
      key: 'content-lead',
      name: 'Content Lead',
      description: 'Leads content',
      permissions: ['users:view'],
      workspacePermissions: ['posts:view'],
      system: false,
      locked: false,
    });
  });

  it('avoids reserved and existing role keys', async () => {
    const h = makeService();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    await h.service.createRole(manager, {
      name: 'Content Lead',
      permissions: [],
    });

    const reserved = await h.service.createRole(admin, {
      tenantId: 'tenant-2',
      name: 'Manager',
      permissions: [],
    });
    const duplicateKey = await h.service.createRole(manager, {
      name: 'Content Lead!',
      permissions: [],
    });

    expect(reserved.key).toBe('manager-2');
    expect(duplicateKey.key).toBe('content-lead-2');
  });

  it('rejects duplicate names and roles without a tenant', async () => {
    const h = makeService();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    await h.service.createRole(manager, { name: 'Editors', permissions: [] });

    await expect(
      h.service.createRole(manager, { name: ' editors ', permissions: [] }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'A role with that name already exists in this tenant.',
    });
    await expect(
      h.service.createRole(
        makeUser({ id: 'detached', globalRole: 'manager' }),
        { name: 'Orphan', permissions: [] },
      ),
    ).rejects.toMatchObject({
      code: 'validation',
      message: 'Custom roles must belong to a tenant.',
    });
  });
});

describe('RolesService role updates and deletion', () => {
  async function withTenantRole() {
    const h = makeService();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const role = await h.service.createRole(manager, {
      name: 'Content Lead',
      permissions: ['users:view'],
    });
    return { ...h, manager, role };
  }

  it('updates name, description and permissions of a custom role', async () => {
    const h = await withTenantRole();

    const updated = await h.service.updateRole(h.manager, h.role.id, {
      name: '  Senior Editor  ',
      description: '  Owns publishing  ',
      permissions: ['users:update', 'bogus'],
      workspacePermissions: ['posts:publish'],
    });

    expect(updated).toMatchObject({
      name: 'Senior Editor',
      description: 'Owns publishing',
      permissions: ['users:update'],
      workspacePermissions: ['posts:publish'],
    });
  });

  it('rejects duplicate names and cross-tenant updates', async () => {
    const h = await withTenantRole();
    await h.service.createRole(h.manager, { name: 'Reviewers', permissions: [] });

    await expect(
      h.service.updateRole(h.manager, h.role.id, { name: 'reviewers' }),
    ).rejects.toMatchObject({ code: 'conflict' });

    const otherManager = makeUser({
      id: 'manager-2',
      globalRole: 'manager',
      tenantId: 'tenant-2',
    });
    await expect(
      h.service.updateRole(otherManager, h.role.id, { name: 'Stolen' }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only change roles in your tenant.',
    });
  });

  it('locks the superadmin system role and ignores system role names', async () => {
    const h = makeService();
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const superadmin = await h.service.getRole('superadmin', null);
    const worker = await h.service.getRole('worker', null);

    await expect(
      h.service.updateRole(admin, superadmin!.id, { name: 'Renamed' }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'This role is locked and cannot be changed.',
    });

    const updatedWorker = await h.service.updateRole(admin, worker!.id, {
      name: 'Ignored name',
      permissions: ['users:view'],
    });
    expect(updatedWorker.name).toBe('Worker');
    expect(updatedWorker.permissions).toEqual(['users:view']);
  });

  it('rejects global role updates from non-superadmins and always expands superadmin permissions', async () => {
    const h = makeService();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const worker = await h.service.getRole('worker', null);

    await expect(
      h.service.updateRole(manager, worker!.id, { permissions: [] }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Only super admins can change a global role.',
    });

    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const superadmin = await h.service.getRole('superadmin', null);
    superadmin!.locked = false;
    await h.roles.save(superadmin!);
    const updated = await h.service.updateRole(admin, superadmin!.id, {
      permissions: ['users:view'],
    });
    expect(updated.permissions).toHaveLength(16);
  });

  it('deletes custom roles but never system or cross-tenant roles', async () => {
    const h = await withTenantRole();
    const worker = await h.service.getRole('worker', null);

    await expect(
      h.service.deleteRole(h.manager, worker!.id),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'System roles cannot be deleted.',
    });

    const otherManager = makeUser({
      id: 'manager-2',
      globalRole: 'manager',
      tenantId: 'tenant-2',
    });
    await expect(
      h.service.deleteRole(otherManager, h.role.id),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You can only delete roles in your tenant.',
    });

    await h.service.deleteRole(h.manager, h.role.id);
    expect(await h.roles.findById(h.role.id)).toBeNull();
  });
});

describe('RolesService assignability policy', () => {
  it('allows superadmins to assign any role and managers only scoped roles', async () => {
    const h = makeService();
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const tenantRole = makeRole({
      id: 'role-content',
      tenantId: 'tenant-1',
      key: 'content-lead',
      name: 'Content Lead',
    });
    await h.roles.save(tenantRole);
    const worker = await h.service.getRole('worker', null);
    const superadmin = await h.service.getRole('superadmin', null);

    await expect(
      h.service.assertRoleAssignable(admin, superadmin!.id),
    ).resolves.toMatchObject({ key: 'superadmin' });
    await expect(
      h.service.assertRoleAssignable(manager, tenantRole.id),
    ).resolves.toMatchObject({ id: tenantRole.id });
    await expect(
      h.service.assertRoleAssignable(manager, worker!.id),
    ).resolves.toMatchObject({ key: 'worker' });
    await expect(
      h.service.assertRoleAssignable(manager, superadmin!.id),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You cannot assign that role.',
    });
    await expect(
      h.service.assertRoleAssignable(
        makeUser({ id: 'detached', globalRole: 'manager' }),
        worker!.id,
      ),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your account is not attached to a tenant.',
    });
  });
});
