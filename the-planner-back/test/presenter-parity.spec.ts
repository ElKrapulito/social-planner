import { describe, expect, it } from 'vitest';
import { Post } from '../src/modules/posts/domain/post.js';
import { PostPresenter } from '../src/modules/posts/adapters/http/presenters/post.presenter.js';
import { User } from '../src/modules/users/domain/user.js';
import { UserPresenter } from '../src/shared/adapters/http/presenters/user.presenter.js';
import { Workspace } from '../src/modules/workspaces/domain/workspace.js';
import { PermissionGroup } from '../src/modules/workspaces/domain/permission-group.js';
import { WorkspacePresenter } from '../src/modules/workspaces/adapters/http/presenters/workspace.presenter.js';
import { Role } from '../src/modules/roles/domain/role.js';
import { RolePresenter } from '../src/modules/admin/adapters/http/presenters/admin-role-tenant.presenter.js';
import { Tenant } from '../src/modules/tenants/domain/tenant.js';
import { SocialAccount } from '../src/modules/workspaces/domain/social-account.js';

const json = (value: unknown) => JSON.parse(JSON.stringify(value));
const now = new Date('2026-01-02T03:04:05.000Z');

describe('presenter shape parity', () => {
  it('keeps entity JSON shapes', () => {
    const user = new User({
      id: 'u1',
      email: 'u@example.com',
      displayName: 'User',
      passwordHash: 'hash',
      globalRole: 'worker',
      roleId: 'r1',
      tenantId: 't1',
      active: true,
      avatarUrl: null,
      permissions: [],
      workspacePermissions: [],
      sessionVersion: 2,
      createdAt: now,
      updatedAt: now,
    });
    expect(new UserPresenter().toResponse(user)).toEqual({
      id: 'u1',
      email: 'u@example.com',
      displayName: 'User',
      globalRole: 'worker',
      roleId: 'r1',
      tenantId: 't1',
      active: true,
      avatarUrl: null,
      permissions: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });

    const workspace = new Workspace({
      id: 'w1',
      tenantId: 't1',
      name: 'W',
      slug: 'w',
      description: '',
      ownerId: 'u1',
      memberships: [
        { userId: 'u1', groupId: 'g1', addedAt: now, addedBy: 'u1' },
      ],
      managerIds: [],
      createdAt: now,
      updatedAt: now,
    });
    const group = new PermissionGroup({
      id: 'g1',
      workspaceId: 'w1',
      name: 'Managers',
      description: '',
      permissions: ['posts:view'],
      system: true,
      createdAt: now,
      updatedAt: now,
    });
    const wp = new WorkspacePresenter(new UserPresenter());
    expect(wp.toWorkspace(workspace)).toEqual(json(workspace));
    expect(wp.toGroup(group)).toEqual(json(group));

    const role = new Role({
      id: 'r1',
      tenantId: 't1',
      key: 'worker',
      name: 'Worker',
      description: '',
      permissions: [],
      workspacePermissions: [],
      system: false,
      locked: false,
      createdAt: now,
      updatedAt: now,
    });
    expect(new RolePresenter().toResponse(role)).toEqual(json(role));

    const tenant = new Tenant({
      id: 't1',
      name: 'Tenant',
      slug: 'tenant',
      ownerId: 'u1',
      createdAt: now,
      updatedAt: now,
    });
    expect(json(tenant)).toEqual({
      id: 't1',
      name: 'Tenant',
      slug: 'tenant',
      ownerId: 'u1',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });

    const account = SocialAccount.create({
      workspaceId: 'w1',
      platform: 'instagram',
      handle: '@a',
      connectedBy: 'u1',
      accessToken: 'token',
    });
    expect(wp.toAccount(account)).toEqual({
      id: account.id,
      workspaceId: account.workspaceId,
      platform: account.platform,
      handle: account.handle,
      displayName: account.displayName,
      status: account.status,
      connectedBy: account.connectedBy,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    });

    const post = Post.create({
      workspaceId: 'w1',
      author: { id: 'u1', name: 'User' },
      caption: 'Hello',
      hashtags: ['a'],
      media: [],
      targets: [{ accountId: 'a1', platform: 'instagram', handle: 'a' }],
      scheduledAt: now,
      timezone: 'UTC',
      campaignId: null,
    });
    expect(new PostPresenter().toResponse(post)).toEqual(json(post));
  });
});
