import { describe, expect, it } from 'vitest';
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_PERMISSIONS,
} from './permission.js';
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
} from '../../workspaces/domain/permission.js';
import {
  Role,
  SYSTEM_ROLE_DEFINITIONS,
  isRoleKey,
  slugifyRoleKey,
} from './role.js';

const now = new Date('2026-01-01T00:00:00.000Z');

describe('Role invariants', () => {
  it('filters and de-duplicates both permission families', () => {
    const role = new Role({
      id: 'role-1',
      tenantId: 'tenant-1',
      key: 'custom',
      name: 'Custom',
      description: '',
      permissions: [
        'users:view',
        'users:view',
        'not-a-platform-permission',
      ],
      workspacePermissions: [
        'posts:view',
        'posts:view',
        'not-a-workspace-permission',
      ],
      system: false,
      locked: false,
      createdAt: now,
      updatedAt: now,
    });

    expect(role.permissions).toEqual(['users:view']);
    expect(role.workspacePermissions).toEqual(['posts:view']);
    expect(role.has('users:view')).toBe(true);
    expect(role.hasWorkspacePermission('posts:view')).toBe(true);
    expect(role.has('users:create')).toBe(false);
  });

  it('normalizes permission updates and ignores unknown values', () => {
    const role = Role.create({
      key: 'custom',
      name: 'Custom',
      description: '',
      permissions: [],
    });
    const later = new Date('2026-01-02T00:00:00.000Z');

    role.setPermissions(['stats:view', 'stats:view', 'nope'], later);
    role.setWorkspacePermissions(['posts:view', 'nope'], later);

    expect(role.permissions).toEqual(['stats:view']);
    expect(role.workspacePermissions).toEqual(['posts:view']);
    expect(role.updatedAt).toBe(later);
  });

  it('creates a custom unlocked role by default', () => {
    const role = Role.create({
      key: 'custom',
      name: '  Custom Role  ',
      description: '  Description  ',
      permissions: ['users:view'],
      system: undefined,
      locked: undefined,
    });

    expect(role.name).toBe('Custom Role');
    expect(role.description).toBe('Description');
    expect(role.tenantId).toBeNull();
    expect(role.system).toBe(false);
    expect(role.locked).toBe(false);
  });

  it('trims renames and descriptions', () => {
    const role = Role.create({
      key: 'custom',
      name: 'Custom',
      description: '',
      permissions: [],
    });
    const later = new Date('2026-01-02T00:00:00.000Z');

    role.rename('  Renamed  ', later);
    role.setDescription('  Described  ', later);

    expect(role.name).toBe('Renamed');
    expect(role.description).toBe('Described');
    expect(role.updatedAt).toBe(later);
  });

  it('keeps the system role definitions consistent', () => {
    const superadmin = SYSTEM_ROLE_DEFINITIONS.find(
      (role) => role.key === 'superadmin',
    );
    const worker = SYSTEM_ROLE_DEFINITIONS.find(
      (role) => role.key === 'worker',
    );
    const manager = SYSTEM_ROLE_DEFINITIONS.find(
      (role) => role.key === 'manager',
    );

    expect(superadmin?.locked).toBe(true);
    expect(superadmin?.permissions).toEqual(ALL_PLATFORM_PERMISSIONS);
    expect(superadmin?.workspacePermissions).toEqual(ALL_PERMISSIONS);
    expect(manager?.locked).toBe(false);
    expect(manager?.workspacePermissions).toEqual(ALL_PERMISSIONS);
    expect(worker?.permissions).toEqual([]);
    expect(worker?.workspacePermissions).toEqual([]);
    expect(isRoleKey('manager')).toBe(true);
    expect(isRoleKey('custom')).toBe(false);
  });

  it('slugifies role names with a fallback', () => {
    expect(slugifyRoleKey('  Content Lead & Editor  ')).toBe(
      'content-lead-editor',
    );
    expect(slugifyRoleKey('under_score')).toBe('under-score');
    expect(slugifyRoleKey('!!!')).toBe('custom-role');
    expect(slugifyRoleKey('a'.repeat(80))).toHaveLength(40);
  });

  it('documents the permission catalog size used by the selectors', () => {
    expect(PLATFORM_PERMISSIONS).toHaveLength(16);
    expect(PERMISSIONS).toHaveLength(14);
  });
});
