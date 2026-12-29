import { describe, expect, it } from 'vitest';
import { PermissionGroup } from './permission-group.js';

const now = new Date('2026-01-01T00:00:00.000Z');

describe('PermissionGroup invariants', () => {
  it('filters unknown permissions and removes duplicates', () => {
    const group = PermissionGroup.create({
      workspaceId: 'workspace-1',
      name: '  Reviewers  ',
      description: '  Reviews posts  ',
      permissions: [
        'posts:view',
        'not-a-permission',
        'posts:view',
        'posts:approve',
      ],
    });

    expect(group.name).toBe('Reviewers');
    expect(group.description).toBe('Reviews posts');
    expect(group.permissions).toEqual(['posts:view', 'posts:approve']);
    expect(group.system).toBe(false);
    expect(group.has('posts:view')).toBe(true);
    expect(group.has('posts:publish')).toBe(false);
  });

  it('normalizes permission updates and refreshes updatedAt', () => {
    const group = PermissionGroup.create({
      workspaceId: 'workspace-1',
      name: 'Group',
      permissions: [],
    });
    const later = new Date('2026-01-02T00:00:00.000Z');

    group.setPermissions(
      ['analytics:view', 'analytics:view', 'invalid'],
      later,
    );

    expect(group.permissions).toEqual(['analytics:view']);
    expect(group.updatedAt).toBe(later);
  });

  it('trims a rename and description without changing the workspace', () => {
    const group = PermissionGroup.create({
      workspaceId: 'workspace-1',
      name: 'Group',
      permissions: [],
    });
    const later = new Date('2026-01-02T00:00:00.000Z');

    group.rename('  New Name  ', later);
    group.setDescription('  New description  ', later);

    expect(group.name).toBe('New Name');
    expect(group.description).toBe('New description');
    expect(group.workspaceId).toBe('workspace-1');
  });

  it('copies permissions from the input', () => {
    const permissions: string[] = ['posts:view'];
    const group = PermissionGroup.create({
      workspaceId: 'workspace-1',
      name: 'Group',
      permissions,
    });

    permissions.push('posts:publish');

    expect(group.permissions).toEqual(['posts:view']);
  });

  it('keeps system groups flagged when created that way', () => {
    const group = PermissionGroup.create({
      workspaceId: 'workspace-1',
      name: 'Managers',
      permissions: [],
      system: true,
    });

    expect(group.system).toBe(true);
    expect(group.createdAt).toBeInstanceOf(Date);
    expect(group.updatedAt).toBeInstanceOf(Date);
  });
});
