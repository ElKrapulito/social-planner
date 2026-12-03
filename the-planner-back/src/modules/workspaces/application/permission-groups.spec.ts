import { describe, expect, it } from 'vitest';
import {
  createAccessService,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { CreatePermissionGroupUseCase } from './use-cases/create-permission-group.use-case.js';
import { DeletePermissionGroupUseCase } from './use-cases/delete-permission-group.use-case.js';
import { GetPermissionCatalogUseCase } from './use-cases/get-permission-catalog.use-case.js';
import { ListPermissionGroupsUseCase } from './use-cases/list-permission-groups.use-case.js';
import { UpdatePermissionGroupUseCase } from './use-cases/update-permission-group.use-case.js';

function harness(actorRole: 'manager' | 'viewer' = 'manager') {
  const actor = makeUser({
    id: 'actor-1',
    globalRole: actorRole === 'manager' ? 'manager' : 'worker',
  });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    ownerId: actorRole === 'manager' ? actor.id : 'owner-1',
    memberships: [
      {
        userId: actor.id,
        groupId: 'group-managers',
        addedAt: new Date(0),
        addedBy: actor.id,
      },
    ],
  });
  const managers = makeGroup({
    id: 'group-managers',
    workspaceId: workspace.id,
    name: 'Managers',
    permissions: [],
    system: true,
  });
  const viewers = makeGroup({
    id: 'group-viewers',
    workspaceId: workspace.id,
    name: 'Viewers',
    permissions: ['posts:view'],
    system: true,
  });
  const editors = makeGroup({
    id: 'group-editors',
    workspaceId: workspace.id,
    name: 'Editors',
    permissions: ['posts:edit'],
    system: false,
  });
  const foreign = makeGroup({
    id: 'group-foreign',
    workspaceId: 'workspace-2',
    name: 'Foreign',
  });
  const initial = [managers, viewers, editors, foreign];
  const { access, workspaces } = createAccessService([workspace], initial);
  const groups = new InMemoryPermissionGroupRepository(initial);
  return {
    actor,
    workspace,
    workspaces,
    groups,
    create: new CreatePermissionGroupUseCase(groups, access),
    update: new UpdatePermissionGroupUseCase(groups, access),
    remove: new DeletePermissionGroupUseCase(groups, access),
    list: new ListPermissionGroupsUseCase(groups, access),
  };
}

describe('CreatePermissionGroupUseCase', () => {
  it('creates a custom group with only valid unique permissions', async () => {
    const h = harness();

    const group = await h.create.execute(h.actor, h.workspace.id, {
      name: '  Reviewers  ',
      description: '  Review only  ',
      permissions: ['posts:view', 'posts:view', 'not-a-permission'],
    });

    expect(group).toMatchObject({
      workspaceId: h.workspace.id,
      name: 'Reviewers',
      description: 'Review only',
      permissions: ['posts:view'],
      system: false,
    });
    expect((await h.groups.findById(group.id))?.name).toBe('Reviewers');
  });

  it('rejects duplicate names case-insensitively', async () => {
    const h = harness();

    await expect(
      h.create.execute(h.actor, h.workspace.id, {
        name: '  editors ',
        permissions: [],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'A group with that name already exists in this workspace.',
    });
  });

  it('requires roles:manage', async () => {
    const h = harness('viewer');

    await expect(
      h.create.execute(h.actor, h.workspace.id, {
        name: 'Nope',
        permissions: [],
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('UpdatePermissionGroupUseCase', () => {
  it('renames, describes and replaces permissions on a custom group', async () => {
    const h = harness();

    const updated = await h.update.execute(
      h.actor,
      h.workspace.id,
      'group-editors',
      {
        name: '  Content Editors  ',
        description: '  Writes posts  ',
        permissions: ['posts:edit', 'posts:create', 'posts:edit'],
      },
    );

    expect(updated).toMatchObject({
      name: 'Content Editors',
      description: 'Writes posts',
      permissions: ['posts:edit', 'posts:create'],
    });
    expect((await h.groups.findById('group-editors'))?.name).toBe(
      'Content Editors',
    );
  });

  it('locks the Managers group but allows editing other system groups', async () => {
    const h = harness();

    await expect(
      h.update.execute(h.actor, h.workspace.id, 'group-managers', {
        name: 'Bosses',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringMatching(/Managers group is locked/),
    });

    const updated = await h.update.execute(
      h.actor,
      h.workspace.id,
      'group-viewers',
      {
        name: 'Read only',
        permissions: ['posts:view', 'analytics:view'],
      },
    );
    expect(updated.name).toBe('Read only');
    expect(updated.permissions).toEqual(['posts:view', 'analytics:view']);
  });

  it('rejects duplicate names but permits keeping the same name', async () => {
    const h = harness();

    await expect(
      h.update.execute(h.actor, h.workspace.id, 'group-editors', {
        name: 'viewers',
      }),
    ).rejects.toMatchObject({ code: 'conflict' });

    const same = await h.update.execute(
      h.actor,
      h.workspace.id,
      'group-editors',
      { name: 'Editors' },
    );
    expect(same.name).toBe('Editors');
  });

  it('fails for a group outside the workspace', async () => {
    const h = harness();

    await expect(
      h.update.execute(h.actor, h.workspace.id, 'group-foreign', {
        name: 'Foreign edited',
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('DeletePermissionGroupUseCase', () => {
  it('deletes an unused custom group', async () => {
    const h = harness();

    await h.remove.execute(h.actor, h.workspace.id, 'group-editors');

    expect(await h.groups.findById('group-editors')).toBeNull();
  });

  it('refuses to delete system groups or groups that still have members', async () => {
    const h = harness();

    await expect(
      h.remove.execute(h.actor, h.workspace.id, 'group-viewers'),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: expect.stringMatching(/Default groups cannot be deleted/),
    });

    const workspace = await h.workspaces.findById(h.workspace.id);
    workspace!.addMember('worker-1', 'group-editors', 'actor-1');
    await h.workspaces.save(workspace!);
    await expect(
      h.remove.execute(h.actor, h.workspace.id, 'group-editors'),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Move the people in this group to another group before deleting it.',
    });
  });

  it('fails for a group outside the workspace', async () => {
    const h = harness();

    await expect(
      h.remove.execute(h.actor, h.workspace.id, 'group-foreign'),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('Permission group listing and catalog', () => {
  it('lists groups to any workspace member', async () => {
    const h = harness('viewer');

    const groups = await h.list.execute(h.actor, h.workspace.id);

    expect(groups.map((group) => group.id)).toContain('group-viewers');
  });

  it('returns the complete permission catalog', () => {
    const catalog = new GetPermissionCatalogUseCase().execute();

    expect(catalog.permissions).toHaveLength(14);
    expect(catalog.permissions.map((entry) => entry.permission)).toContain(
      'posts:approve',
    );
    expect(
      new Set(catalog.permissions.map((entry) => entry.permission)).size,
    ).toBe(14);
  });
});
