import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS } from '../domain/permission.js';
import type { Membership } from '../domain/workspace.js';
import {
  createAccessService,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';

const membership = (userId: string, groupId: string): Membership => ({
  userId,
  groupId,
  addedAt: new Date(0),
  addedBy: 'owner-1',
});

describe('WorkspaceAccessService context resolution', () => {
  it('fails for a workspace that does not exist', async () => {
    const { access } = createAccessService([], []);
    const user = makeUser({ id: 'user-1' });

    await expect(access.getContext(user, 'missing')).rejects.toMatchObject({
      code: 'not_found',
      message: 'Workspace was not found.',
    });
  });

  it('gives a superadmin every permission without requiring membership', async () => {
    const workspace = makeWorkspace({ id: 'workspace-1' });
    const { access } = createAccessService([workspace], []);
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    const context = await access.getContext(admin, workspace.id);

    expect(context.isSuperadmin).toBe(true);
    expect(context.isManager).toBe(true);
    expect(context.membership).toBeNull();
    expect(context.group).toBeNull();
    expect(context.permissions).toEqual(ALL_PERMISSIONS);
  });

  it('treats the owner and explicitly assigned managers as workspace managers', async () => {
    const owner = makeUser({ id: 'owner-1' });
    const assigned = makeUser({ id: 'manager-1', globalRole: 'manager' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      ownerId: owner.id,
      managerIds: [assigned.id],
      memberships: [membership(owner.id, 'group-managers')],
    });
    const managers = makeGroup({
      id: 'group-managers',
      workspaceId: workspace.id,
      permissions: [],
    });
    const { access } = createAccessService([workspace], [managers]);

    const ownerContext = await access.getContext(owner, workspace.id);
    const assignedContext = await access.getContext(assigned, workspace.id);

    expect(ownerContext.isManager).toBe(true);
    expect(ownerContext.permissions).toEqual(ALL_PERMISSIONS);
    expect(ownerContext.group?.id).toBe('group-managers');
    expect(assignedContext.isManager).toBe(true);
    expect(assignedContext.permissions).toEqual(ALL_PERMISSIONS);
    expect(assignedContext.membership).toBeNull();
  });

  it('treats an active manager from the workspace tenant as a manager', async () => {
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
    });
    const tenantManager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const otherTenantManager = makeUser({
      id: 'manager-2',
      globalRole: 'manager',
      tenantId: 'tenant-2',
    });
    const inactiveManager = makeUser({
      id: 'manager-3',
      globalRole: 'manager',
      tenantId: 'tenant-1',
      active: false,
    });
    const { access } = createAccessService([workspace], []);

    await expect(
      access.getContext(tenantManager, workspace.id),
    ).resolves.toMatchObject({ isManager: true, permissions: ALL_PERMISSIONS });
    await expect(
      access.getContext(otherTenantManager, workspace.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      access.getContext(inactiveManager, workspace.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('unions the group and tenant role permissions for a regular member', async () => {
    const member = makeUser({
      id: 'member-1',
      tenantId: 'tenant-1',
      globalRole: 'content-lead',
      workspacePermissions: ['posts:view', 'analytics:view', 'posts:approve'],
    });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      ownerId: 'owner-1',
      memberships: [membership(member.id, 'group-creators')],
    });
    const group = makeGroup({
      id: 'group-creators',
      workspaceId: workspace.id,
      permissions: ['posts:view', 'posts:create'],
    });
    const { access } = createAccessService([workspace], [group]);

    const context = await access.getContext(member, workspace.id);

    expect(context.isManager).toBe(false);
    expect(context.group?.id).toBe('group-creators');
    expect(context.permissions).toEqual([
      'posts:view',
      'posts:create',
      'analytics:view',
      'posts:approve',
    ]);
  });

  it('excludes tenant role permissions across tenant boundaries or platform workspaces', async () => {
    const member = makeUser({
      id: 'member-1',
      tenantId: 'tenant-2',
      workspacePermissions: ['posts:approve'],
    });
    const tenanted = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      memberships: [membership(member.id, 'group-viewers')],
    });
    const platform = makeWorkspace({
      id: 'workspace-2',
      tenantId: null,
      memberships: [membership(member.id, 'group-platform-viewers')],
    });
    const group = makeGroup({
      id: 'group-viewers',
      workspaceId: 'workspace-1',
      permissions: ['posts:view'],
    });
    const { access } = createAccessService(
      [tenanted, platform],
      [
        group,
        makeGroup({
          id: 'group-platform-viewers',
          workspaceId: 'workspace-2',
          permissions: ['posts:view'],
        }),
      ],
    );

    await expect(
      access.getContext(member, tenanted.id),
    ).resolves.toMatchObject({ permissions: ['posts:view'] });
    await expect(
      access.getContext(member, platform.id),
    ).resolves.toMatchObject({ permissions: ['posts:view'] });
  });

  it('rejects non-members and members whose group disappeared', async () => {
    const outsider = makeUser({ id: 'outsider-1' });
    const staleMember = makeUser({ id: 'stale-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      memberships: [membership(staleMember.id, 'group-deleted')],
    });
    const { access } = createAccessService([workspace], []);

    await expect(
      access.getContext(outsider, workspace.id),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'You are not a member of this workspace.',
    });
    await expect(
      access.getContext(staleMember, workspace.id),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Your permission group is no longer available.',
    });
  });

  it('enforces a required permission from the effective set', async () => {
    const member = makeUser({ id: 'member-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      memberships: [membership(member.id, 'group-viewers')],
    });
    const group = makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      permissions: ['posts:view'],
    });
    const { access } = createAccessService([workspace], [group]);

    await expect(
      access.requirePermission(member, workspace.id, 'posts:view'),
    ).resolves.toMatchObject({ workspace: { id: workspace.id } });
    await expect(
      access.requirePermission(member, workspace.id, 'posts:approve'),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringContaining('posts:approve'),
    });
  });
});
