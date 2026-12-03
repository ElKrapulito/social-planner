import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
} from '../domain/permission.js';
import {
  createAccessService,
  createUsersService,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { CreateWorkspaceForOwnerUseCase } from './use-cases/create-workspace-for-owner.use-case.js';
import { CreateWorkspaceUseCase } from './use-cases/create-workspace.use-case.js';
import { GetWorkspaceUseCase } from './use-cases/get-workspace.use-case.js';
import { ListWorkspacesUseCase } from './use-cases/list-workspaces.use-case.js';
import { UpdateWorkspaceUseCase } from './use-cases/update-workspace.use-case.js';

function createHarness() {
  const owner = makeUser({
    id: 'owner-1',
    tenantId: 'tenant-1',
    globalRole: 'manager',
  });
  const users = createUsersService({ users: [owner] });
  const workspaces = new InMemoryWorkspaceRepository();
  const groups = new InMemoryPermissionGroupRepository();
  const createForOwner = new CreateWorkspaceForOwnerUseCase(
    workspaces,
    groups,
    users.service,
  );
  return {
    owner,
    users,
    workspaces,
    groups,
    createForOwner,
    createWorkspace: new CreateWorkspaceUseCase(createForOwner),
  };
}

describe('CreateWorkspaceUseCase', () => {
  it('creates the default groups and makes the owner a manager', async () => {
    const h = createHarness();

    const result = await h.createWorkspace.execute(h.owner, {
      name: '  Northlight Studio  ',
      description: '  A studio  ',
    });

    expect(result.workspace.name).toBe('Northlight Studio');
    expect(result.workspace.description).toBe('A studio');
    expect(result.workspace.ownerId).toBe(h.owner.id);
    expect(result.workspace.tenantId).toBe('tenant-1');
    expect(result.workspace.slug).toMatch(/^northlight-studio-[a-f0-9]{6}$/);
    expect(result.isManager).toBe(true);
    expect(result.isSuperadmin).toBe(false);
    expect(result.group?.name).toBe('Managers');
    expect(result.permissions).toEqual(ALL_PERMISSIONS);

    const groups = await h.groups.findByWorkspace(result.workspace.id);
    expect(groups.map((group) => group.name)).toEqual([
      'Approvers',
      'Creators',
      'Managers',
      'Viewers',
      'Workers',
    ]);
    expect(groups.every((group) => group.system)).toBe(true);
    expect(groups.every((group) => group.workspaceId === result.workspace.id)).toBe(
      true,
    );

    const stored = await h.workspaces.findById(result.workspace.id);
    expect(stored?.membershipFor(h.owner.id)?.groupId).toBe(result.group?.id);
  });

  it('reports whether the owner is a superadmin', async () => {
    const h = createHarness();
    const admin = makeUser({
      id: 'admin-1',
      globalRole: 'superadmin',
      tenantId: null,
    });
    h.users.repository.items.set(admin.id, admin);

    const result = await h.createForOwner.execute(admin.id, {
      name: 'Platform Studio',
    });

    expect(result.isSuperadmin).toBe(true);
    expect(result.isManager).toBe(true);
    expect(result.workspace.tenantId).toBeNull();
  });

  it('fails when the owner does not exist', async () => {
    const h = createHarness();

    await expect(
      h.createForOwner.execute('missing-user', { name: 'Orphan Studio' }),
    ).rejects.toMatchObject({ code: 'not_found', message: 'User was not found.' });
    expect(h.workspaces.items.size).toBe(0);
  });
});

describe('UpdateWorkspaceUseCase', () => {
  it('renames and describes a workspace the actor manages', async () => {
    const owner = makeUser({ id: 'owner-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      ownerId: owner.id,
      memberships: [
        {
          userId: owner.id,
          groupId: 'group-managers',
          addedAt: new Date(0),
          addedBy: owner.id,
        },
      ],
    });
    const group = makeGroup({
      id: 'group-managers',
      workspaceId: workspace.id,
      permissions: ['workspace:manage'],
    });
    const { access } = createAccessService([workspace], [group]);
    const workspaces = new InMemoryWorkspaceRepository([workspace]);
    const useCase = new UpdateWorkspaceUseCase(workspaces, access);

    const updated = await useCase.execute(owner, workspace.id, {
      name: '  New Name  ',
      description: '  New description  ',
    });

    expect(updated.name).toBe('New Name');
    expect(updated.description).toBe('New description');
    expect((await workspaces.findById(workspace.id))?.name).toBe('New Name');
  });

  it('requires workspace:manage', async () => {
    const member = makeUser({ id: 'member-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      memberships: [
        {
          userId: member.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const group = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      permissions: ['posts:view'],
    });
    const { access } = createAccessService([workspace], [group]);
    const useCase = new UpdateWorkspaceUseCase(
      new InMemoryWorkspaceRepository([workspace]),
      access,
    );

    await expect(
      useCase.execute(member, workspace.id, { name: 'Nope' }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('GetWorkspaceUseCase and ListWorkspacesUseCase', () => {
  it('returns the access context of one workspace', async () => {
    const member = makeUser({ id: 'member-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      name: 'Northlight',
      memberships: [
        {
          userId: member.id,
          groupId: 'group-viewers',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });
    const group = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      permissions: ['posts:view'],
    });
    const { access } = createAccessService([workspace], [group]);
    const useCase = new GetWorkspaceUseCase(access);

    const item = await useCase.execute(member, workspace.id);

    expect(item.workspace.name).toBe('Northlight');
    expect(item.group?.id).toBe('group-viewers');
    expect(item.permissions).toEqual(['posts:view']);
    expect(item.isManager).toBe(false);
  });

  it('scopes listings for superadmins, managers and workers', async () => {
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
    const tenantWorkspace = makeWorkspace({
      id: 'workspace-tenant',
      tenantId: 'tenant-1',
      ownerId: 'owner-2',
    });
    const managedWorkspace = makeWorkspace({
      id: 'workspace-managed',
      tenantId: 'tenant-2',
      ownerId: 'owner-2',
      managerIds: [manager.id],
    });
    const memberWorkspace = makeWorkspace({
      id: 'workspace-member',
      tenantId: 'tenant-1',
      ownerId: 'owner-2',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-workers',
          addedAt: new Date(0),
          addedBy: 'owner-2',
        },
      ],
    });
    const unrelated = makeWorkspace({
      id: 'workspace-unrelated',
      tenantId: 'tenant-3',
      ownerId: 'owner-2',
    });
    const workerGroup = makeGroup({
      id: 'group-workers',
      workspaceId: memberWorkspace.id,
      permissions: ['posts:view'],
    });
    const workspaces = new InMemoryWorkspaceRepository([
      tenantWorkspace,
      managedWorkspace,
      memberWorkspace,
      unrelated,
    ]);
    const groups = new InMemoryPermissionGroupRepository([workerGroup]);
    const useCase = new ListWorkspacesUseCase(workspaces, groups);

    const adminRows = await useCase.execute(admin);
    expect(adminRows).toHaveLength(4);
    expect(adminRows[0]).toMatchObject({
      isSuperadmin: true,
      isManager: true,
      permissions: ALL_PERMISSIONS,
    });

    const managerRows = await useCase.execute(manager);
    expect(managerRows.map((row) => row.workspace.id).sort()).toEqual([
      'workspace-managed',
      'workspace-member',
      'workspace-tenant',
    ]);
    expect(
      managerRows.every(
        (row) => row.isManager && row.permissions.length === ALL_PERMISSIONS.length,
      ),
    ).toBe(true);

    const workerRows = await useCase.execute(worker);
    expect(workerRows.map((row) => row.workspace.id)).toEqual([
      'workspace-member',
    ]);
    expect(workerRows[0]).toMatchObject({
      isManager: false,
      permissions: ['posts:view'],
    });
  });
});
