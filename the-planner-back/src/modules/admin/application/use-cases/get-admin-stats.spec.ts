import { describe, expect, it } from 'vitest';
import {
  InMemoryAdminRegistry,
  InMemoryPostRepository,
  InMemoryWorkspaceRepository,
  createUsersService,
  makePost,
  makeUser,
  makeWorkspace,
} from '../../../../../test/support/fakes.js';
import { GetAdminStatsUseCase } from '../use-cases/get-admin-stats.use-case.js';

const day = 24 * 60 * 60 * 1000;

function harness() {
  const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
  const manager = makeUser({
    id: 'manager-1',
    globalRole: 'manager',
    tenantId: 'tenant-1',
  });
  const worker = makeUser({ id: 'worker-1', tenantId: 'tenant-1' });
  const outsider = makeUser({ id: 'worker-2', tenantId: 'tenant-2' });
  const inactive = makeUser({
    id: 'worker-3',
    tenantId: 'tenant-1',
    active: false,
  });
  const workspaceA = makeWorkspace({
    id: 'workspace-a',
    tenantId: 'tenant-1',
    memberships: [
      {
        userId: worker.id,
        groupId: 'group-1',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
      {
        userId: manager.id,
        groupId: 'group-2',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
    ],
  });
  const workspaceB = makeWorkspace({ id: 'workspace-b', tenantId: 'tenant-2' });
  const workspaceManaged = makeWorkspace({
    id: 'workspace-managed',
    tenantId: 'tenant-2',
    managerIds: [manager.id],
  });
  const workspaceUnrelated = makeWorkspace({
    id: 'workspace-unrelated',
    tenantId: 'tenant-3',
  });

  const now = Date.now();
  const longCaption = 'x'.repeat(100);
  const pending = makePost({
    workspaceId: workspaceA.id,
    status: 'pending_approval',
    caption: longCaption,
    createdAt: new Date(now - 4 * day),
    history: [
      { action: 'created', summary: 'Created', actorName: 'Worker', at: new Date(now - 3 * day) },
      { action: 'submitted', summary: 'Submitted', actorName: 'Worker', at: new Date(now - 2 * day) },
    ],
  });
  const draft = makePost({
    workspaceId: workspaceB.id,
    status: 'draft',
    createdAt: new Date(now - 5 * day),
    history: [
      { action: 'created', summary: 'Created B', actorName: 'Worker Two', at: new Date(now - day) },
    ],
  });
  const published = makePost({
    workspaceId: workspaceManaged.id,
    status: 'published',
    publishedAt: new Date(now - day),
    createdAt: new Date(now - 6 * day),
    history: [
      { action: 'published', summary: 'Published', actorName: 'Manager', at: new Date(now) },
    ],
  });
  const failed = makePost({
    workspaceId: workspaceUnrelated.id,
    status: 'failed',
    createdAt: new Date(now - 7 * day),
    history: [
      {
        action: 'created',
        summary: 'Created failed',
        actorName: 'Worker',
        at: new Date(now - 8 * day),
      },
    ],
  });
  const posts = new InMemoryPostRepository([pending, draft, published, failed]);
  const workspaces = new InMemoryWorkspaceRepository([
    workspaceA,
    workspaceB,
    workspaceManaged,
    workspaceUnrelated,
  ]);
  const registry = new InMemoryAdminRegistry(
    workspaces,
    undefined,
    undefined,
    posts,
  );
  const users = createUsersService({
    users: [admin, manager, worker, outsider, inactive],
  });
  return {
    admin,
    manager,
    worker,
    service: new GetAdminStatsUseCase(users.service, registry),
    posts,
  };
}

describe('GetAdminStatsUseCase', () => {
  it('composes global stats for a superadmin', async () => {
    const h = harness();

    const stats = await h.service.execute(h.admin);

    expect(stats.users).toEqual({
      total: 5,
      active: 4,
      superadmins: 1,
      managers: 1,
      workers: 3,
    });
    expect(stats.workspaces).toEqual({ total: 4, members: 2 });
    expect(stats.posts.total).toBe(4);
    expect(stats.posts.byStatus).toMatchObject({
      pending_approval: 1,
      draft: 1,
      published: 1,
      failed: 1,
    });
    expect(stats.posts.pendingApprovals).toBe(1);
    expect(stats.posts.published).toBe(1);
    expect(stats.activity).toHaveLength(5);
    expect(stats.activity[0]?.summary).toBe('Published');
    expect(
      stats.activity.find((entry) => entry.summary === 'Submitted')
        ?.postCaption,
    ).toHaveLength(80);
  });

  it('scopes users, workspaces, posts and activity to a tenant manager', async () => {
    const h = harness();

    const stats = await h.service.execute(h.manager);

    expect(stats.users).toEqual({
      total: 3,
      active: 2,
      superadmins: 0,
      managers: 1,
      workers: 2,
    });
    expect(stats.workspaces).toEqual({ total: 2, members: 2 });
    expect(stats.posts.total).toBe(2);
    expect(stats.posts.byStatus).toMatchObject({
      pending_approval: 1,
      published: 1,
      draft: 0,
      failed: 0,
    });
    expect(stats.activity.map((entry) => entry.summary)).toEqual([
      'Published',
      'Submitted',
      'Created',
    ]);
  });

  it('limits the activity feed to the twelve most recent entries', async () => {
    const h = harness();
    const now = Date.now();
    const post = makePost({
      workspaceId: 'workspace-a',
      status: 'draft',
      history: Array.from({ length: 15 }, (_, index) => ({
        action: 'updated',
        summary: `Entry ${index}`,
        actorName: 'Worker',
        at: new Date(now - index * 60_000),
      })),
    });
    const service = new GetAdminStatsUseCase(
      createUsersService({ users: [h.admin] }).service,
      new InMemoryAdminRegistry(
        new InMemoryWorkspaceRepository(),
        undefined,
        undefined,
        new InMemoryPostRepository([post]),
      ),
    );

    const stats = await service.execute(h.admin);

    expect(stats.activity).toHaveLength(12);
    expect(stats.activity[0]?.summary).toBe('Entry 0');
    expect(stats.activity[11]?.summary).toBe('Entry 11');
  });

  it('returns zeroed post and workspace figures when nothing is in scope', async () => {
    const h = harness();
    const outsiderManager = makeUser({
      id: 'manager-9',
      globalRole: 'manager',
      tenantId: 'tenant-9',
    });
    h.service = new GetAdminStatsUseCase(
      createUsersService({ users: [outsiderManager] }).service,
      new InMemoryAdminRegistry(new InMemoryWorkspaceRepository()),
    );

    const stats = await h.service.execute(outsiderManager);

    expect(stats.users.total).toBe(1);
    expect(stats.workspaces.total).toBe(0);
    expect(stats.posts.total).toBe(0);
    expect(stats.activity).toEqual([]);
  });
});
