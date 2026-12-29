import { describe, expect, it } from 'vitest';
import { AdminStatsPresenter } from '../src/modules/admin/adapters/http/presenters/admin-stats.presenter.js';
import { AdminTenantPresenter } from '../src/modules/admin/adapters/http/presenters/admin-role-tenant.presenter.js';
import { AdminUserPresenter } from '../src/modules/admin/adapters/http/presenters/admin-user.presenter.js';
import { AdminWorkspacePresenter } from '../src/modules/admin/adapters/http/presenters/admin-workspace.presenter.js';
import { AuthPresenter } from '../src/modules/auth/adapters/http/presenters/auth.presenter.js';
import { UserPresenter } from '../src/shared/adapters/http/presenters/user.presenter.js';
import type { AdminStats } from '../src/modules/admin/application/admin.types.js';
import {
  makeAccount,
  makeGroup,
  makeTenant,
  makeUser,
  makeWorkspace,
} from './support/fakes.js';

const now = new Date('2026-12-03T10:00:00.000Z');
const users = new UserPresenter();

describe('admin presenter parity', () => {
  it('keeps the admin user row and list shape', () => {
    const user = makeUser({ id: 'user-1', tenantId: 'tenant-1' });
    const presenter = new AdminUserPresenter(users);
    const row = {
      user,
      roleName: 'Content Lead',
      tenantName: 'Northlight',
      workspaceCount: 1,
      workspaceIds: ['workspace-1'],
      workspaceMemberships: [
        {
          workspaceId: 'workspace-1',
          groupId: 'group-1',
          groupName: 'Creators',
        },
      ],
      managedWorkspaceIds: ['workspace-1'],
    };

    const response = presenter.toResponse(row);

    expect(response).toMatchObject({
      id: user.id,
      email: user.email,
      roleName: 'Content Lead',
      tenantName: 'Northlight',
      workspaceCount: 1,
      workspaceIds: ['workspace-1'],
      managedWorkspaceIds: ['workspace-1'],
    });
    expect(response.workspaceMemberships).toEqual(row.workspaceMemberships);
    expect(presenter.toListResponse([row])).toEqual([response]);
    expect(response).not.toHaveProperty('passwordHash');
  });

  it('serializes admin workspace rows and details with dates and null owners', () => {
    const owner = makeUser({ id: 'owner-1' });
    const workspace = makeWorkspace({
      id: 'workspace-1',
      tenantId: 'tenant-1',
      ownerId: owner.id,
      createdAt: now,
      updatedAt: now,
    });
    const group = makeGroup({
      id: 'group-1',
      workspaceId: workspace.id,
      permissions: ['posts:view'],
    });
    const account = makeAccount({
      id: 'account-1',
      workspaceId: workspace.id,
      createdAt: now,
      updatedAt: now,
    });
    const tenant = makeTenant({
      id: 'tenant-1',
      ownerId: owner.id,
      createdAt: now,
      updatedAt: now,
    });
    const presenter = new AdminWorkspacePresenter(users);

    const row = presenter.toRow({
      workspace,
      tenantName: 'Northlight',
      owner,
      memberCount: 1,
      managerCount: 1,
      managerIds: [],
      postCount: 2,
      groups: [
        {
          id: group.id,
          name: group.name,
          system: group.system,
          permissions: [...group.permissions],
        },
      ],
    });
    const noOwner = presenter.toRow({
      workspace,
      tenantName: null,
      owner: null,
      memberCount: 0,
      managerCount: 0,
      managerIds: [],
      postCount: 0,
      groups: [],
    });
    const detail = presenter.toDetail({
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        ownerId: workspace.ownerId,
        tenantId: workspace.tenantId,
        createdAt: now,
      },
      owner,
      tenant,
      members: [
        {
          user: null,
          groupId: 'group-missing',
          groupName: null,
          addedAt: now,
          isOwner: false,
        },
      ],
      managers: [owner],
      managerIds: [],
      groups: [group],
      accounts: [account],
      postCount: 2,
    });

    expect(row).toMatchObject({
      id: workspace.id,
      tenantId: 'tenant-1',
      tenantName: 'Northlight',
      memberCount: 1,
      managerCount: 1,
      postCount: 2,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      groups: [
        {
          id: group.id,
          name: group.name,
          system: group.system,
          permissions: ['posts:view'],
        },
      ],
    });
    expect(row.owner?.id).toBe(owner.id);
    expect(noOwner.owner).toBeNull();
    expect(detail.workspace.createdAt).toBe(now.toISOString());
    expect(detail.owner?.id).toBe(owner.id);
    expect(detail.tenant?.createdAt).toBe(now.toISOString());
    expect(detail.members[0]?.user).toBeNull();
    expect(detail.members[0]?.addedAt).toBe(now.toISOString());
    expect(detail.accounts[0]?.createdAt).toBe(now.toISOString());
    expect(detail.groups[0]?.permissions).toEqual(['posts:view']);

    expect(
      presenter.toCreated({
        id: 'workspace-1',
        name: 'Northlight',
        slug: 'northlight',
        owner: owner.id,
      }),
    ).toEqual({
      id: 'workspace-1',
      name: 'Northlight',
      slug: 'northlight',
      owner: owner.id,
    });
  });

  it('serializes stats activity dates and tenant counts', () => {
    const stats: AdminStats = {
      users: { total: 1, active: 1, superadmins: 1, managers: 0, workers: 0 },
      workspaces: { total: 1, members: 1 },
      posts: {
        total: 1,
        byStatus: {
          draft: 0,
          pending_approval: 0,
          changes_requested: 0,
          approved: 0,
          scheduled: 0,
          publishing: 0,
          published: 1,
          failed: 0,
        },
        pendingApprovals: 0,
        published: 1,
      },
      activity: [
        {
          id: 'history-1',
          postId: 'post-1',
          postCaption: 'Caption',
          action: 'published',
          summary: 'Published',
          actorName: 'User',
          at: now,
        },
      ],
    };

    const statsResponse = new AdminStatsPresenter().toResponse(stats);
    const tenantResponse = new AdminTenantPresenter().toResponse({
      tenant: makeTenant({
        id: 'tenant-1',
        createdAt: now,
        updatedAt: now,
      }),
      workspaceCount: 2,
      roleCount: 3,
      userCount: 4,
    });

    expect(statsResponse.activity[0]?.at).toBe(now.toISOString());
    expect(statsResponse.posts.byStatus.published).toBe(1);
    expect(tenantResponse).toMatchObject({
      id: 'tenant-1',
      workspaceCount: 2,
      roleCount: 3,
      userCount: 4,
      createdAt: now.toISOString(),
    });
  });

  it('presents auth me responses without internal user fields', () => {
    const user = makeUser({ id: 'user-1', sessionVersion: 3 });
    const presenter = new AuthPresenter(users);

    const response = presenter.toMeResponse(user);

    expect(response.user.id).toBe('user-1');
    expect(response.user).not.toHaveProperty('passwordHash');
    expect(response.user).not.toHaveProperty('sessionVersion');
  });
});
