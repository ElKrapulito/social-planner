import { describe, expect, it } from 'vitest';
import type { PlatformPermission } from '../../roles/domain/permission.js';
import type { Permission } from '../../workspaces/domain/permission.js';
import { User } from './user.js';

const now = new Date('2026-01-01T00:00:00.000Z');

function makeUser(overrides: Partial<ConstructorParameters<typeof User>[0]> = {}) {
  return new User({
    id: 'user-1',
    email: 'user@example.com',
    displayName: 'User',
    passwordHash: 'hash',
    globalRole: 'worker',
    tenantId: null,
    active: true,
    avatarUrl: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

describe('User role flags and mutations', () => {
  it('only reports role flags for active accounts', () => {
    expect(makeUser({ globalRole: 'superadmin' }).isSuperadmin).toBe(true);
    expect(makeUser({ globalRole: 'manager' }).isManager).toBe(true);
    expect(makeUser({ globalRole: 'worker' }).isWorker).toBe(true);
    expect(
      makeUser({ globalRole: 'superadmin', active: false }).isSuperadmin,
    ).toBe(false);
    expect(makeUser({ globalRole: 'manager', active: false }).isManager).toBe(
      false,
    );
    expect(makeUser({ globalRole: 'worker', active: false }).isWorker).toBe(
      false,
    );
  });

  it('checks and copies permission arrays', () => {
    const permissions: PlatformPermission[] = ['users:view'];
    const workspacePermissions: Permission[] = ['posts:view'];
    const user = makeUser();

    user.setPermissions(permissions);
    user.setWorkspacePermissions(workspacePermissions);
    permissions.push('users:update');

    expect(user.hasPermission('users:view')).toBe(true);
    expect(user.hasPermission('users:update')).toBe(false);
    expect(user.permissions).toEqual(['users:view']);
    expect(user.workspacePermissions).toEqual(['posts:view']);
  });

  it('applies profile and access mutations with updatedAt', () => {
    const user = makeUser();
    const later = new Date('2026-01-02T00:00:00.000Z');

    user.setRole('role-manager', 'manager', later);
    user.setTenant('tenant-1', later);
    user.rename('  Renamed  ', later);
    user.setAvatar('https://example.com/avatar.png', later);
    user.setGlobalRole('manager', later);
    user.setActive(false, later);

    expect(user.roleId).toBe('role-manager');
    expect(user.globalRole).toBe('manager');
    expect(user.tenantId).toBe('tenant-1');
    expect(user.displayName).toBe('Renamed');
    expect(user.avatarUrl).toBe('https://example.com/avatar.png');
    expect(user.active).toBe(false);
    expect(user.updatedAt).toBe(later);
  });

  it('increments the session version for credential changes', () => {
    const user = makeUser();
    const later = new Date('2026-01-02T00:00:00.000Z');

    user.setPasswordHash('new-hash', later);
    user.incrementSessionVersion(later);

    expect(user.passwordHash).toBe('new-hash');
    expect(user.sessionVersion).toBe(1);
    expect(user.updatedAt).toBe(later);
  });
});
