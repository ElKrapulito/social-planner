import { describe, expect, it } from 'vitest';
import {
  createAccessService,
  createUsersService,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { WorkspaceMemberPolicy } from './collaborators/workspace-member-policy.js';
import { AddWorkspaceMemberUseCase } from './use-cases/add-workspace-member.use-case.js';
import { ListWorkspaceMembersUseCase } from './use-cases/list-workspace-members.use-case.js';
import { RemoveWorkspaceMemberUseCase } from './use-cases/remove-workspace-member.use-case.js';
import { SetWorkspaceMemberGroupUseCase } from './use-cases/set-workspace-member-group.use-case.js';

function harness(
  options: {
    actor?: ReturnType<typeof makeUser>;
  } = {},
) {
  const actor =
    options.actor ??
    makeUser({
      id: 'manager-1',
      displayName: 'Manager One',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
  const owner = makeUser({
    id: 'owner-1',
    displayName: 'Zed Owner',
    tenantId: 'tenant-1',
  });
  const targetWorker = makeUser({
    id: 'worker-1',
    displayName: 'Amy Worker',
    email: 'worker@example.com',
    tenantId: null,
  });
  const targetManager = makeUser({
    id: 'manager-2',
    globalRole: 'manager',
    email: 'manager-two@example.com',
    tenantId: 'tenant-1',
  });
  const targetSuperadmin = makeUser({
    id: 'admin-1',
    globalRole: 'superadmin',
    email: 'admin@example.com',
  });
  const inactive = makeUser({
    id: 'inactive-1',
    email: 'inactive@example.com',
    active: false,
  });
  const otherTenant = makeUser({
    id: 'other-tenant-1',
    email: 'other@example.com',
    tenantId: 'tenant-2',
  });

  const workspace = makeWorkspace({
    id: 'workspace-1',
    tenantId: 'tenant-1',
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
  const managers = makeGroup({
    id: 'group-managers',
    workspaceId: workspace.id,
    name: 'Managers',
    permissions: ['posts:view', 'members:manage'],
    system: true,
  });
  const viewers = makeGroup({
    id: 'group-viewers',
    workspaceId: workspace.id,
    name: 'Viewers',
    permissions: ['posts:view'],
    system: true,
  });
  const otherWorkspaceGroup = makeGroup({
    id: 'group-other',
    workspaceId: 'workspace-2',
    name: 'Creators',
  });
  const groups = [managers, viewers, otherWorkspaceGroup];
  const users = createUsersService({
    users: [
      actor,
      owner,
      targetWorker,
      targetManager,
      targetSuperadmin,
      inactive,
      otherTenant,
    ],
  });
  const { access, workspaces } = createAccessService([workspace], groups);
  const memberPolicy = new WorkspaceMemberPolicy(users.service);

  return {
    actor,
    owner,
    targetWorker,
    targetManager,
    workspace,
    workspaces,
    users,
    addMember: new AddWorkspaceMemberUseCase(
      workspaces,
      new InMemoryPermissionGroupRepository(groups),
      access,
      users.service,
    ),
    removeMember: new RemoveWorkspaceMemberUseCase(
      workspaces,
      access,
      memberPolicy,
    ),
    setMemberGroup: new SetWorkspaceMemberGroupUseCase(
      workspaces,
      new InMemoryPermissionGroupRepository(groups),
      access,
      memberPolicy,
    ),
    listMembers: new ListWorkspaceMembersUseCase(
      access,
      new InMemoryPermissionGroupRepository(groups),
      users.service,
    ),
  };
}

describe('AddWorkspaceMemberUseCase', () => {
  it('attaches a tenant-less worker to the workspace tenant and adds the membership', async () => {
    const h = harness();

    const view = await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });

    expect(view.user.id).toBe('worker-1');
    expect(view.user.tenantId).toBe('tenant-1');
    expect(view.groupName).toBe('Viewers');
    expect(view.groupPermissions).toEqual(['posts:view']);
    expect(view.isOwner).toBe(false);

    const stored = await h.workspaces.findById(h.workspace.id);
    expect(stored?.membershipFor('worker-1')?.groupId).toBe('group-viewers');
    expect(h.users.repository.items.get('worker-1')?.tenantId).toBe('tenant-1');
  });

  it('forbids managers from adding managers or superadmins', async () => {
    const h = harness();

    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'manager-two@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringMatching(/cannot add another manager/),
    });
    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'admin@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('rejects users from another tenant and disabled accounts', async () => {
    const h = harness();

    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'other@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'That account belongs to another tenant.',
    });
    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'inactive@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'That account is disabled.',
    });
  });

  it('attaches a tenant-less worker to the workspace tenant, not the actor tenant', async () => {
    const h = harness();
    h.workspace.tenantId = 'tenant-2';
    h.workspace.addManager(h.actor.id);
    await h.workspaces.save(h.workspace);

    const view = await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });

    expect(view.user.tenantId).toBe('tenant-2');
    expect(h.users.repository.items.get(h.targetWorker.id)?.tenantId).toBe(
      'tenant-2',
    );
  });

  it('rejects a member from another tenant even when the actor manages the workspace', async () => {
    const h = harness();
    h.workspace.tenantId = 'tenant-2';
    h.workspace.addManager(h.actor.id);
    await h.workspaces.save(h.workspace);
    h.targetWorker.tenantId = 'tenant-1';
    await h.users.repository.save(h.targetWorker);

    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'worker@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'That account belongs to another tenant.',
    });

    const stored = await h.workspaces.findById(h.workspace.id);
    expect(stored?.membershipFor(h.targetWorker.id)).toBeNull();
  });

  it('rejects unknown emails, foreign groups and duplicate members', async () => {
    const h = harness();

    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'nobody@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({ code: 'not_found' });

    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'worker@example.com',
        groupId: 'group-other',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      message: 'Permission group was not found.',
    });

    await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });
    await expect(
      h.addMember.execute(h.actor, h.workspace.id, {
        email: 'worker@example.com',
        groupId: 'group-managers',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'That person is already a member of this workspace.',
    });
  });

  it('requires members:manage', async () => {
    const actor = makeUser({
      id: 'viewer-1',
      tenantId: 'tenant-1',
    });
    const h = harness({
      actor,
    });
    // The actor needs a membership with no management permission.
    const workspace = await h.workspaces.findById(h.workspace.id);
    workspace!.addMember(actor.id, 'group-viewers', 'owner-1');
    await h.workspaces.save(workspace!);

    await expect(
      h.addMember.execute(actor, h.workspace.id, {
        email: 'worker@example.com',
        groupId: 'group-viewers',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('RemoveWorkspaceMemberUseCase', () => {
  it('removes a worker membership', async () => {
    const h = harness();
    await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });

    await h.removeMember.execute(h.actor, h.workspace.id, 'worker-1');

    expect(
      (await h.workspaces.findById(h.workspace.id))?.membershipFor('worker-1'),
    ).toBeNull();
  });

  it('blocks self-removal and owner removal', async () => {
    const h = harness();

    await expect(
      h.removeMember.execute(h.actor, h.workspace.id, h.actor.id),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'You cannot remove yourself from the workspace.',
    });
    await expect(
      h.removeMember.execute(h.actor, h.workspace.id, h.owner.id),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'The workspace owner cannot be removed.',
    });
  });

  it('lets a manager remove a worker but not another manager', async () => {
    const h = harness();
    await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });
    const workspace = await h.workspaces.findById(h.workspace.id);
    workspace!.addMember('manager-2', 'group-viewers', 'owner-1');
    await h.workspaces.save(workspace!);

    await h.removeMember.execute(h.actor, h.workspace.id, 'worker-1');
    await expect(
      h.removeMember.execute(h.actor, h.workspace.id, 'manager-2'),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers can only manage worker accounts in their workspaces.',
    });
  });

  it('fails for a member that is not in the workspace', async () => {
    const h = harness();

    await expect(
      h.removeMember.execute(h.actor, h.workspace.id, 'worker-1'),
    ).rejects.toMatchObject({ code: 'not_found', message: 'Member was not found.' });
  });
});

describe('SetWorkspaceMemberGroupUseCase', () => {
  it('moves a worker to another group in the same workspace', async () => {
    const h = harness();
    await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });

    await h.setMemberGroup.execute(
      h.actor,
      h.workspace.id,
      'worker-1',
      'group-managers',
    );

    expect(
      (await h.workspaces.findById(h.workspace.id))?.membershipFor('worker-1')
        ?.groupId,
    ).toBe('group-managers');
  });

  it('keeps the owner in the Managers group and rejects foreign groups', async () => {
    const h = harness();

    await expect(
      h.setMemberGroup.execute(
        h.actor,
        h.workspace.id,
        h.owner.id,
        'group-viewers',
      ),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'The workspace owner must stay in the Managers group.',
    });

    await h.addMember.execute(h.actor, h.workspace.id, {
      email: 'worker@example.com',
      groupId: 'group-viewers',
    });
    await expect(
      h.setMemberGroup.execute(
        h.actor,
        h.workspace.id,
        'worker-1',
        'group-other',
      ),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('does not let a manager move another manager', async () => {
    const h = harness();
    const workspace = await h.workspaces.findById(h.workspace.id);
    workspace!.addMember('manager-2', 'group-viewers', 'owner-1');
    await h.workspaces.save(workspace!);

    await expect(
      h.setMemberGroup.execute(
        h.actor,
        h.workspace.id,
        'manager-2',
        'group-viewers',
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('ListWorkspaceMembersUseCase composition', () => {
  it('returns the owner first and computes missing-group permissions', async () => {
    const h = harness({
      actor: makeUser({
        id: 'viewer-1',
        displayName: 'Viewer One',
        tenantId: 'tenant-1',
      }),
    });
    const workspace = await h.workspaces.findById(h.workspace.id);
    workspace!.addMember('worker-1', 'group-deleted', 'owner-1');
    await h.workspaces.save(workspace!);
    // The actor only needs to be able to read the workspace.
    workspace!.addMember(h.actor.id, 'group-viewers', 'owner-1');
    await h.workspaces.save(workspace!);

    const members = await h.listMembers.execute(h.actor, h.workspace.id);

    expect(members.map((member) => member.user.id)).toEqual([
      'owner-1',
      'worker-1',
      'viewer-1',
    ]);
    const ownerView = members.find((member) => member.user.id === 'owner-1');
    expect(ownerView).toMatchObject({
      groupName: 'Managers',
      isOwner: true,
      platformRole: 'worker',
      effectivePermissions: ['posts:view', 'members:manage'],
    });
    const orphan = members.find((member) => member.user.id === 'worker-1');
    expect(orphan).toMatchObject({
      groupName: null,
      groupPermissions: [],
      isOwner: false,
    });
  });
});
