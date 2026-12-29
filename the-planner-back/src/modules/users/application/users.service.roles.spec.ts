import { describe, expect, it } from 'vitest';
import {
  createUsersService,
  makeRole,
  makeUser,
} from '../../../../test/support/fakes.js';
import { Role } from '../../roles/domain/role.js';

const worker = makeRole({ id: 'role-worker', key: 'worker' });
const manager = makeRole({
  id: 'role-manager',
  key: 'manager',
  permissions: ['platform:access', 'stats:view'],
  workspacePermissions: ['posts:view', 'posts:approve'],
});
const contentLead = makeRole({
  id: 'role-content-lead',
  tenantId: 'tenant-1',
  key: 'content-lead',
  name: 'Content Lead',
  permissions: ['users:view'],
  workspacePermissions: ['posts:view', 'analytics:view'],
});

describe('UsersService role hydration', () => {
  it('creates with a normalized email and the role resolved by id', async () => {
    const h = createUsersService({ roles: [worker, manager, contentLead] });

    const user = await h.service.create({
      email: '  Maya@Example.com ',
      displayName: '  Maya Quispe  ',
      password: 'Password123!',
      roleId: manager.id,
      globalRole: manager.key,
    });

    expect(user.email).toBe('maya@example.com');
    expect(user.displayName).toBe('Maya Quispe');
    expect(user.globalRole).toBe('manager');
    expect(user.roleId).toBe(manager.id);
    expect(user.permissions).toEqual(['platform:access', 'stats:view']);
    expect(user.workspacePermissions).toEqual(['posts:view', 'posts:approve']);
    expect(user.sessionVersion).toBe(0);
  });

  it('lets the role id take precedence over the supplied global role key', async () => {
    const h = createUsersService({ roles: [worker, manager] });

    const user = await h.service.create({
      email: 'worker@example.com',
      displayName: 'Worker',
      password: 'Password123!',
      globalRole: 'worker',
      roleId: manager.id,
    });

    expect(user.globalRole).toBe('manager');
    expect(user.roleId).toBe(manager.id);
  });

  it('rejects duplicate emails case-insensitively', async () => {
    const h = createUsersService({ roles: [worker] });
    await h.service.create({
      email: 'maya@example.com',
      displayName: 'Maya',
      password: 'Password123!',
      roleId: worker.id,
    });

    await expect(
      h.service.create({
        email: '  MAYA@example.com ',
        displayName: 'Other Maya',
        password: 'Password123!',
        roleId: worker.id,
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'A user with that email already exists.',
    });
  });

  it('adopts the tenant that owns the assigned role', async () => {
    const h = createUsersService({ roles: [worker, contentLead] });

    const user = await h.service.create({
      email: 'lead@example.com',
      displayName: 'Lead',
      password: 'Password123!',
      roleId: contentLead.id,
      globalRole: contentLead.key,
    });

    expect(user.tenantId).toBe('tenant-1');
    expect(user.permissions).toEqual(['users:view']);
    expect(user.workspacePermissions).toEqual(['posts:view', 'analytics:view']);
  });

  it('re-hydrates permissions when the role changes', async () => {
    const actor = makeUser({
      id: 'user-1',
      roleId: worker.id,
      globalRole: 'worker',
    });
    const h = createUsersService({ users: [actor], roles: [worker, manager] });

    const updated = await h.service.update(actor.id, {
      roleId: manager.id,
      globalRole: manager.key,
    });

    expect(updated.globalRole).toBe('manager');
    expect(updated.permissions).toEqual(['platform:access', 'stats:view']);
    expect(updated.workspacePermissions).toEqual([
      'posts:view',
      'posts:approve',
    ]);
  });

  it('keeps the role tenant when the update also requests another tenant', async () => {
    const actor = makeUser({
      id: 'user-1',
      roleId: worker.id,
      globalRole: 'worker',
    });
    const h = createUsersService({
      users: [actor],
      roles: [worker, contentLead],
    });

    const updated = await h.service.update(actor.id, {
      roleId: contentLead.id,
      globalRole: contentLead.key,
      tenantId: 'tenant-9',
    });

    expect(updated.tenantId).toBe('tenant-1');
  });

  it('clears permissions when no role can be resolved', async () => {
    const orphan = makeUser({
      id: 'orphan-1',
      roleId: 'deleted-role',
      globalRole: 'deleted-role',
      permissions: ['users:view'],
      workspacePermissions: ['posts:view'],
    });
    const h = createUsersService({
      users: [orphan],
      roles: [] as Role[],
    });

    const loaded = await h.service.getById(orphan.id);

    expect(loaded.permissions).toEqual([]);
    expect(loaded.workspacePermissions).toEqual([]);
  });

  it('hydrates every listed user from the role catalog', async () => {
    const first = makeUser({
      id: 'user-1',
      roleId: manager.id,
      globalRole: 'manager',
    });
    const second = makeUser({
      id: 'user-2',
      roleId: worker.id,
      globalRole: 'worker',
    });
    const h = createUsersService({ users: [first, second], roles: [worker, manager] });

    const users = await h.service.list();

    expect(users.map((user) => user.id).sort()).toEqual(['user-1', 'user-2']);
    expect(users.find((user) => user.id === 'user-1')?.permissions).toEqual([
      'platform:access',
      'stats:view',
    ]);
    expect(users.find((user) => user.id === 'user-2')?.permissions).toEqual([]);
  });
});
