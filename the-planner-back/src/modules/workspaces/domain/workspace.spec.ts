import { describe, expect, it } from 'vitest';
import { Workspace, slugify } from './workspace.js';

const now = new Date('2026-01-01T00:00:00.000Z');

function workspace() {
  return Workspace.create({
    name: '  Northlight Studio  ',
    description: '  A studio  ',
    ownerId: 'owner-1',
    ownerGroupId: 'group-managers',
    tenantId: 'tenant-1',
  });
}

describe('Workspace membership invariants', () => {
  it('creates the owner membership and a unique slug', () => {
    const created = workspace();

    expect(created.name).toBe('Northlight Studio');
    expect(created.description).toBe('A studio');
    expect(created.tenantId).toBe('tenant-1');
    expect(created.ownerId).toBe('owner-1');
    expect(created.membershipFor('owner-1')).toMatchObject({
      groupId: 'group-managers',
      addedBy: 'owner-1',
    });
    expect(created.slug).toMatch(/^northlight-studio-[a-f0-9]{6}$/);
    expect(created.createdAt).toEqual(created.updatedAt);
  });

  it('rejects duplicate memberships and unknown member updates', () => {
    const created = workspace();

    expect(() =>
      created.addMember('owner-1', 'group-viewers', 'owner-1', now),
    ).toThrow('That person is already a member of this workspace.');
    expect(() =>
      created.setMemberGroup('missing', 'group-viewers', now),
    ).toThrow('Member was not found.');
  });

  it('moves a member between groups and refreshes updatedAt', () => {
    const created = workspace();
    const added = created.addMember(
      'worker-1',
      'group-viewers',
      'owner-1',
      now,
    );

    expect(added).toEqual({
      userId: 'worker-1',
      groupId: 'group-viewers',
      addedAt: now,
      addedBy: 'owner-1',
    });

    const later = new Date('2026-01-02T00:00:00.000Z');
    created.setMemberGroup('worker-1', 'group-creators', later);
    expect(created.membershipFor('worker-1')?.groupId).toBe('group-creators');
    expect(created.updatedAt).toBe(later);
  });

  it('never removes the owner but removes other members', () => {
    const created = workspace();
    created.addMember('worker-1', 'group-viewers', 'owner-1', now);

    expect(() => created.removeMember('owner-1', now)).toThrow(
      'The workspace owner cannot be removed.',
    );
    created.removeMember('worker-1', now);
    expect(created.membershipFor('worker-1')).toBeNull();
    expect(created.memberships).toHaveLength(1);
  });

  it('fails when removing a member who is not present', () => {
    const created = workspace();

    expect(() => created.removeMember('missing', now)).toThrow(
      'Member was not found.',
    );
  });
});

describe('Workspace manager invariants', () => {
  it('treats the owner as an implicit manager and de-duplicates assignments', () => {
    const created = new Workspace({
      id: 'workspace-1',
      tenantId: null,
      name: 'Workspace',
      slug: 'workspace',
      description: '',
      ownerId: 'owner-1',
      memberships: [],
      managerIds: ['manager-1', 'manager-1'],
      createdAt: now,
      updatedAt: now,
    });

    expect(created.managerIds).toEqual(['manager-1']);
    expect(created.isOwner('owner-1')).toBe(true);
    expect(created.isManager('owner-1')).toBe(true);
    expect(created.isManager('manager-1')).toBe(true);
    expect(created.isManager('worker-1')).toBe(false);
  });

  it('adds managers idempotently and ignores the owner', () => {
    const created = workspace();

    created.addManager('owner-1', now);
    created.addManager('manager-1', now);
    created.addManager('manager-1', now);

    expect(created.managerIds).toEqual(['manager-1']);
  });

  it('removes an assigned manager but never the owner', () => {
    const created = workspace();
    created.addManager('manager-1', now);

    created.removeManager('manager-1', now);
    expect(created.managerIds).toEqual([]);

    expect(() => created.removeManager('owner-1', now)).toThrow(
      'The workspace owner is always a manager.',
    );
    expect(() => created.removeManager('missing', now)).toThrow(
      'Workspace manager was not found.',
    );
  });
});

describe('Workspace details', () => {
  it('trims names and descriptions', () => {
    const created = workspace();
    const later = new Date('2026-01-02T00:00:00.000Z');

    created.rename('  Renamed  ', later);
    created.setDescription('  Updated  ', later);

    expect(created.name).toBe('Renamed');
    expect(created.description).toBe('Updated');
    expect(created.updatedAt).toBe(later);
  });

  it('slugifies accents, spaces and unsafe characters with a fallback', () => {
    expect(slugify('  Café & Studio!!  ')).toBe('cafe-studio');
    expect(slugify('under_score name')).toBe('under-score-name');
    expect(slugify('!!!')).toBe('workspace');
    expect(slugify('a'.repeat(80))).toHaveLength(48);
  });

  it('copies mutable arrays so the entity does not alias its source props', () => {
    const memberships = [
      { userId: 'owner-1', groupId: 'g1', addedAt: now, addedBy: 'owner-1' },
    ];
    const managerIds = ['manager-1'];
    const created = new Workspace({
      id: 'workspace-1',
      tenantId: null,
      name: 'Workspace',
      slug: 'workspace',
      description: '',
      ownerId: 'owner-1',
      memberships,
      managerIds,
      createdAt: now,
      updatedAt: now,
    });

    memberships[0]!.groupId = 'changed';
    managerIds.push('manager-2');

    expect(created.membershipFor('owner-1')?.groupId).toBe('g1');
    expect(created.managerIds).toEqual(['manager-1']);
  });
});
