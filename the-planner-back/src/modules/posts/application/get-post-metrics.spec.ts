import { describe, expect, it } from 'vitest';
import type { Permission } from '../../workspaces/domain/permission.js';
import {
  createAccessService,
  InMemoryPostRepository,
  InMemorySocialAccountRepository,
  makeAccount,
  makeGroup,
  makePost,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { GetPostMetricsUseCase } from './use-cases/get-post-metrics.use-case.js';

const day = 24 * 60 * 60 * 1000;

function harness(
  posts: ReturnType<typeof makePost>[] = [],
  permissions: Permission[] = ['analytics:view'],
) {
  const actor = makeUser({ id: 'analytics-user' });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    memberships: [
      {
        userId: actor.id,
        groupId: 'group-analytics',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
    ],
  });
  const group = makeGroup({
    id: 'group-analytics',
    workspaceId: workspace.id,
    permissions: [...permissions],
  });
  const { access } = createAccessService([workspace], [group]);
  const repository = new InMemoryPostRepository(posts);
  const accounts = new InMemorySocialAccountRepository([
    makeAccount({ id: 'account-connected', status: 'connected' }),
    makeAccount({
      id: 'account-error',
      platform: 'tiktok',
      handle: 'broken',
      status: 'error',
    }),
    makeAccount({
      id: 'account-disconnected',
      handle: 'old',
      status: 'disconnected',
    }),
  ]);

  return {
    actor,
    workspace,
    useCase: new GetPostMetricsUseCase(repository, accounts, access),
  };
}

describe('GetPostMetricsUseCase', () => {
  it('aggregates status, upcoming, feedback, publishing and account metrics', async () => {
    const now = Date.now();
    const posts = [
      makePost({ status: 'draft' }),
      makePost({
        status: 'pending_approval',
        feedback: [{ resolved: false }, { resolved: true }],
      }),
      makePost({
        status: 'changes_requested',
        feedback: [{ resolved: false }, { resolved: false }],
      }),
      makePost({
        status: 'scheduled',
        scheduledAt: new Date(now + day),
        targets: [
          { accountId: 'account-connected', platform: 'instagram', handle: 'a' },
          { accountId: 'account-error', platform: 'tiktok', handle: 'b' },
        ],
      }),
      makePost({
        status: 'approved',
        scheduledAt: new Date(now + 2 * day),
      }),
      makePost({
        status: 'scheduled',
        scheduledAt: new Date(now - day),
      }),
      makePost({
        status: 'published',
        publishedAt: new Date(now - 29 * day),
      }),
      makePost({
        status: 'published',
        publishedAt: new Date(now - 31 * day),
      }),
      makePost({
        status: 'published',
        publishedAt: null,
      }),
      makePost({ status: 'failed' }),
    ];
    const h = harness(posts);

    const metrics = await h.useCase.execute(h.actor, h.workspace.id);

    expect(metrics.total).toBe(10);
    expect(metrics.byStatus).toMatchObject({
      draft: 1,
      pending_approval: 1,
      changes_requested: 1,
      scheduled: 2,
      approved: 1,
      published: 3,
      failed: 1,
    });
    expect(metrics.pendingApprovals).toBe(1);
    expect(metrics.changesRequested).toBe(1);
    expect(metrics.unresolvedFeedback).toBe(3);
    expect(metrics.publishedLast30Days).toBe(1);
    expect(metrics.connectedAccounts).toBe(1);
    expect(metrics.totalAccounts).toBe(3);
    expect(metrics.upcoming.map((post) => post.status)).toEqual([
      'scheduled',
      'approved',
    ]);
    expect(metrics.upcoming[0]?.platforms).toEqual(['instagram', 'tiktok']);
    expect(metrics.upcoming[0]?.scheduledAt).toBeInstanceOf(Date);
  });

  it('limits upcoming posts to the five nearest and sorts by date', async () => {
    const now = Date.now();
    const posts = Array.from({ length: 7 }, (_, index) =>
      makePost({
        status: 'scheduled',
        caption: `Post ${index}`,
        scheduledAt: new Date(now + (index + 1) * day),
      }),
    );
    const h = harness(posts);

    const metrics = await h.useCase.execute(h.actor, h.workspace.id);

    expect(metrics.upcoming).toHaveLength(5);
    expect(metrics.upcoming.map((post) => post.caption)).toEqual([
      'Post 0',
      'Post 1',
      'Post 2',
      'Post 3',
      'Post 4',
    ]);
  });

  it('returns zeroed counters for an empty workspace', async () => {
    const h = harness();

    const metrics = await h.useCase.execute(h.actor, h.workspace.id);

    expect(metrics.total).toBe(0);
    expect(metrics.upcoming).toEqual([]);
    expect(metrics.byStatus.published).toBe(0);
    expect(metrics.totalAccounts).toBe(3);
  });

  it('requires analytics permission', async () => {
    const h = harness([], ['posts:view']);

    await expect(
      h.useCase.execute(h.actor, h.workspace.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});
