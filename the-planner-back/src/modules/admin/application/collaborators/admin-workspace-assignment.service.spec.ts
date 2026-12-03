import { describe, expect, it } from 'vitest';
import { ALL_PLATFORM_PERMISSIONS } from '../../../roles/domain/permission.js';
import {
  InMemoryAdminRegistry,
  InMemoryPermissionGroupRepository,
  InMemoryWorkspaceRepository,
  createUsersService,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../../test/support/fakes.js';
import { AdminWorkspaceAssignmentService } from './admin-workspace-assignment.service.js';

function harness() {
  const admin = makeUser({
    id: 'admin-1',
    globalRole: 'superadmin',
    permissions: [...ALL_PLATFORM_PERMISSIONS],
  });
  const manager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    permissions: [
      'workspace-members:assign',
      'workspace-members:remove',
      'workspaces:assign-managers',
    ],
  });
  const restrictedManager = makeUser({
    id: 'manager-2',
    globalRole: 'manager',
    tenantId: 'tenant-1',
    permissions: ['workspace-members:assign'],
  });
  const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
  const tenantlessWorker = makeUser({ id: 'worker-2', tenantId: null });
  const otherTenantWorker = makeUser({
    id: 'worker-3',
    tenantId: 'tenant-2',
  });
  const assignedManager = makeUser({
    id: 'manager-3',
    globalRole: 'manager',
    tenantId: 'tenant-1',
  });

  const workspaceA = makeWorkspace({
    id: 'workspace-a',
    tenantId: 'tenant-1',
  });
  const workspaceB = makeWorkspace({
    id: 'workspace-b',
    tenantId: 'tenant-1',
  });
  const workspaceOther = makeWorkspace({
    id: 'workspace-other',
    tenantId: 'tenant-9',
  });
  const workspaceOwned = makeWorkspace({
    id: 'workspace-owned',
    tenantId: 'tenant-1',
    ownerId: assignedManager.id,
  });
  const workspaceAssigned = makeWorkspace({
    id: 'workspace-assigned',
    tenantId: 'tenant-1',
    managerIds: [assignedManager.id],
  });
  const viewersA = makeGroup({
    id: 'group-viewers-a',
    workspaceId: workspaceA.id,
    name: 'Viewers',
    permissions: ['posts:view'],
  });
  const creatorsA = makeGroup({
    id: 'group-creators-a',
    workspaceId: workspaceA.id,
    name: 'Creators',
    permissions: ['posts:create'],
  });
  const viewersB = makeGroup({
    id: 'group-viewers-b',
    workspaceId: workspaceB.id,
    name: 'Viewers',
  });
  const managersOnlyB = makeGroup({
    id: 'group-managers-b',
    workspaceId: workspaceB.id,
    name: 'Managers',
  });

  const workspaceRepository = new InMemoryWorkspaceRepository([
    workspaceA,
    workspaceB,
    workspaceOther,
    workspaceOwned,
    workspaceAssigned,
  ]);
  const groupRepository = new InMemoryPermissionGroupRepository([
    viewersA,
    creatorsA,
    viewersB,
    managersOnlyB,
  ]);
  const registry = new InMemoryAdminRegistry(
    workspaceRepository,
    groupRepository,
  );
  const users = createUsersService({
    users: [
      admin,
      manager,
      restrictedManager,
      worker,
      tenantlessWorker,
      otherTenantWorker,
      assignedManager,
    ],
  });
  return {
    admin,
    manager,
    restrictedManager,
    worker,
    tenantlessWorker,
    otherTenantWorker,
    assignedManager,
    workspaceA,
    workspaceB,
    workspaceOther,
    workspaceOwned,
    workspaceAssigned,
    workspaceRepository,
    groupRepository,
    users,
    service: new AdminWorkspaceAssignmentService(users.service, registry),
  };
}

describe('AdminWorkspaceAssignmentService worker assignments', () => {
  it('assigns an explicit group and derives the tenant from the selected workspace', async () => {
    const h = harness();

    const result = await h.service.applyAssignments(
      h.admin,
      h.tenantlessWorker,
      {
        workspaceAssignments: [
          { workspaceId: h.workspaceA.id, groupId: 'group-creators-a' },
        ],
      },
    );

    expect(result.tenantId).toBe('tenant-1');
    const stored = await h.workspaceRepository.findById(h.workspaceA.id);
    expect(stored?.membershipFor(h.tenantlessWorker.id)?.groupId).toBe(
      'group-creators-a',
    );
  });

  it('moves an existing membership to the selected group', async () => {
    const h = harness();
    const workspace = await h.workspaceRepository.findById(h.workspaceA.id);
    workspace!.addMember(h.worker.id, 'group-viewers-a', 'owner-1');
    await h.workspaceRepository.save(workspace!);

    await h.service.applyAssignments(h.admin, h.worker, {
      workspaceAssignments: [
        { workspaceId: h.workspaceA.id, groupId: 'group-creators-a' },
      ],
    });

    expect(
      (await h.workspaceRepository.findById(h.workspaceA.id))?.membershipFor(
        h.worker.id,
      )?.groupId,
    ).toBe('group-creators-a');
  });

  it('rejects groups from another workspace and duplicate workspace pairs', async () => {
    const h = harness();

    await expect(
      h.service.applyAssignments(h.admin, h.worker, {
        workspaceAssignments: [
          { workspaceId: h.workspaceA.id, groupId: 'group-viewers-b' },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: expect.stringMatching(/does not belong to the selected workspace/),
    });

    await expect(
      h.service.applyAssignments(h.admin, h.worker, {
        workspaceAssignments: [
          { workspaceId: h.workspaceA.id, groupId: 'group-viewers-a' },
          { workspaceId: h.workspaceA.id, groupId: 'group-creators-a' },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Each workspace can only be assigned one permission group.',
    });
  });

  it('rejects unknown groups', async () => {
    const h = harness();

    await expect(
      h.service.applyAssignments(h.admin, h.worker, {
        workspaceAssignments: [
          { workspaceId: h.workspaceA.id, groupId: 'missing-group' },
        ],
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('maps legacy workspace ids to the Viewers group and rejects missing Viewers', async () => {
    const h = harness();

    await h.service.applyAssignments(h.admin, h.worker, {
      workspaceIds: [h.workspaceA.id, h.workspaceA.id],
    });
    expect(
      (await h.workspaceRepository.findById(h.workspaceA.id))?.membershipFor(
        h.worker.id,
      )?.groupId,
    ).toBe('group-viewers-a');

    await h.groupRepository.delete('group-viewers-b');
    await expect(
      h.service.applyAssignments(h.admin, h.worker, {
        workspaceIds: [h.workspaceB.id],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Workspace "Northlight Studio" has no Viewers group. Choose a permission group explicitly.',
    });
  });

  it('rejects workspaces outside the manager scope or worker tenant', async () => {
    const h = harness();

    await expect(
      h.service.applyAssignments(h.manager, h.worker, {
        workspaceAssignments: [
          { workspaceId: h.workspaceOther.id, groupId: 'group-viewers-b' },
        ],
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });

    await expect(
      h.service.applyAssignments(h.manager, h.otherTenantWorker, {
        workspaceAssignments: [
          { workspaceId: h.workspaceA.id, groupId: 'group-viewers-a' },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'That worker belongs to another tenant.',
    });
  });

  it('requires the remove permission to drop a membership', async () => {
    const h = harness();
    const workspace = await h.workspaceRepository.findById(h.workspaceA.id);
    workspace!.addMember(h.worker.id, 'group-viewers-a', 'owner-1');
    await h.workspaceRepository.save(workspace!);

    await expect(
      h.service.applyAssignments(h.restrictedManager, h.worker, {
        workspaceAssignments: [],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringContaining('workspace-members:remove'),
    });
    expect(
      (await h.workspaceRepository.findById(h.workspaceA.id))?.membershipFor(
        h.worker.id,
      ),
    ).not.toBeNull();
  });

  it('removes memberships that are not in the requested assignment set', async () => {
    const h = harness();
    const workspace = await h.workspaceRepository.findById(h.workspaceA.id);
    workspace!.addMember(h.worker.id, 'group-viewers-a', 'owner-1');
    await h.workspaceRepository.save(workspace!);

    await h.service.applyAssignments(h.manager, h.worker, {
      workspaceAssignments: [],
    });

    expect(
      (await h.workspaceRepository.findById(h.workspaceA.id))?.membershipFor(
        h.worker.id,
      ),
    ).toBeNull();
  });

  it('does not apply worker assignments to managers or superadmins', async () => {
    const h = harness();

    const managerResult = await h.service.applyAssignments(h.admin, h.manager, {
      workspaceIds: [h.workspaceA.id],
    });
    const adminResult = await h.service.applyAssignments(h.admin, h.admin, {
      workspaceIds: [h.workspaceA.id],
    });

    expect(managerResult).toBe(h.manager);
    expect(adminResult).toBe(h.admin);
    expect(
      (await h.workspaceRepository.findById(h.workspaceA.id))?.membershipFor(
        h.manager.id,
      ),
    ).toBeNull();
  });
});

describe('AdminWorkspaceAssignmentService manager assignments', () => {
  it('adds and removes explicit manager assignments while respecting ownership', async () => {
    const h = harness();

    await h.service.applyAssignments(h.admin, h.assignedManager, {
      managedWorkspaceIds: [h.workspaceOther.id],
    });

    expect(
      (await h.workspaceRepository.findById(h.workspaceAssigned.id))
        ?.managerIds,
    ).not.toContain(h.assignedManager.id);
    expect(
      (await h.workspaceRepository.findById(h.workspaceOther.id))?.managerIds,
    ).toContain(h.assignedManager.id);
    expect(
      (await h.workspaceRepository.findById(h.workspaceOwned.id))?.ownerId,
    ).toBe(h.assignedManager.id);
  });

  it('restricts manager assignment to superadmins', async () => {
    const h = harness();

    await expect(
      h.service.applyAssignments(h.manager, h.assignedManager, {
        managedWorkspaceIds: [h.workspaceA.id],
      }),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Only super admins can assign managers to workspaces.',
    });
  });

  it('rejects inactive managers and unknown workspaces', async () => {
    const h = harness();
    const inactiveManager = makeUser({
      id: 'manager-inactive',
      globalRole: 'manager',
      tenantId: 'tenant-1',
      active: false,
    });

    await expect(
      h.service.applyAssignments(h.admin, inactiveManager, {
        managedWorkspaceIds: [h.workspaceA.id],
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Only users with the manager role can manage workspaces.',
    });

    await expect(
      h.service.applyAssignments(h.admin, h.assignedManager, {
        managedWorkspaceIds: ['missing-workspace'],
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});
