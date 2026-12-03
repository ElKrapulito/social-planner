import { describe, expect, it } from 'vitest';
import type { Permission } from '../../workspaces/domain/permission.js';
import {
  createAccessService,
  FakePublisherRegistry,
  FakeSocialPublisher,
  InMemoryPostRepository,
  InMemorySocialAccountRepository,
  makeAccount,
  makeGroup,
  makePost,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import type { MediaAsset } from '../../domain/post.types.js';
import { AddPostFeedbackUseCase } from './use-cases/add-post-feedback.use-case.js';
import { ApprovePostUseCase } from './use-cases/approve-post.use-case.js';
import { CreatePostUseCase } from './use-cases/create-post.use-case.js';
import { GetPostUseCase } from './use-cases/get-post.use-case.js';
import { ListPostsUseCase } from './use-cases/list-posts.use-case.js';
import { PublishPostNowUseCase } from './use-cases/publish-post-now.use-case.js';
import { RequestPostChangesUseCase } from './use-cases/request-post-changes.use-case.js';
import { ResolvePostFeedbackUseCase } from './use-cases/resolve-post-feedback.use-case.js';
import { SchedulePostUseCase } from './use-cases/schedule-post.use-case.js';
import { SubmitPostUseCase } from './use-cases/submit-post.use-case.js';
import { UpdatePostUseCase } from './use-cases/update-post.use-case.js';
import { PostLoader } from './collaborators/post-loader.js';
import { PostPublisher } from './collaborators/post-publisher.js';
import { PostTargetResolver } from './collaborators/post-target-resolver.js';

const media: MediaAsset = {
  url: '/uploads/poster.svg',
  altText: 'Poster',
  filename: 'poster.svg',
  mimeType: 'image/svg+xml',
  size: 100,
};

const allPermissions: Permission[] = [
  'posts:view',
  'posts:create',
  'posts:edit',
  'posts:submit',
  'posts:approve',
  'posts:publish',
  'media:upload',
  'feedback:create',
  'feedback:resolve',
  'members:manage',
  'roles:manage',
  'social:manage',
  'workspace:manage',
  'analytics:view',
];

function harness(permissions: Permission[] = allPermissions) {
  const actor = makeUser({ id: 'actor-1' });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    memberships: [
      {
        userId: actor.id,
        groupId: 'group-creators',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
    ],
  });
  const group = makeGroup({
    id: 'group-creators',
    workspaceId: workspace.id,
    name: 'Creators',
    permissions,
  });
  const { access } = createAccessService([workspace], [group]);
  const posts = new InMemoryPostRepository();
  const accounts = new InMemorySocialAccountRepository([
    makeAccount({ id: 'account-1', workspaceId: workspace.id }),
    makeAccount({
      id: 'account-2',
      workspaceId: workspace.id,
      platform: 'tiktok',
      handle: 'northlight',
    }),
  ]);
  const loader = new PostLoader(posts);
  const targets = new PostTargetResolver(accounts);
  const instagram = new FakeSocialPublisher('instagram');
  const tiktok = new FakeSocialPublisher('tiktok');
  const publisher = new PostPublisher(
    posts,
    accounts,
    new FakePublisherRegistry([instagram, tiktok]),
  );

  return {
    actor,
    workspace,
    posts,
    accounts,
    instagram,
    tiktok,
    createPost: new CreatePostUseCase(posts, access, targets),
    updatePost: new UpdatePostUseCase(posts, access, loader, targets),
    getPost: new GetPostUseCase(access, loader),
    listPosts: new ListPostsUseCase(posts, access),
    submitPost: new SubmitPostUseCase(posts, access, loader),
    approvePost: new ApprovePostUseCase(posts, access, loader),
    requestChanges: new RequestPostChangesUseCase(posts, access, loader),
    schedulePost: new SchedulePostUseCase(posts, access, loader),
    publishNow: new PublishPostNowUseCase(access, loader, publisher),
    addFeedback: new AddPostFeedbackUseCase(posts, access, loader),
    resolveFeedback: new ResolvePostFeedbackUseCase(posts, access, loader),
  };
}

async function seedPost(
  posts: InMemoryPostRepository,
  status: NonNullable<Parameters<typeof makePost>[0]>['status'],
  overrides: Parameters<typeof makePost>[0] = {},
) {
  const post = makePost({
    status,
    caption: 'Ready to go',
    scheduledAt: null,
    ...overrides,
  });
  await posts.save(post);
  return post;
}

const createInput = {
  workspaceId: 'workspace-1',
  caption: '  Winter open studio  ',
  hashtags: ['#OpenStudio', 'winter light'],
  media: [media],
  targetAccountIds: ['account-1', 'account-1'],
  scheduledAt: '2026-12-10T10:00:00.000Z',
  timezone: 'UTC',
  campaignId: null,
};

describe('CreatePostUseCase', () => {
  it('resolves unique workspace targets and normalizes the draft', async () => {
    const h = harness();

    const post = await h.createPost.execute(h.actor, createInput);

    expect(post.targets).toEqual([
      {
        accountId: 'account-1',
        platform: 'instagram',
        handle: 'northlight.studio',
      },
    ]);
    expect(post.caption).toBe('Winter open studio');
    expect(post.hashtags).toEqual(['OpenStudio', 'winterlight']);
    expect(post.status).toBe('draft');
    expect(await h.posts.findById(post.id)).toMatchObject({
      caption: 'Winter open studio',
    });
  });

  it('rejects an account that is not linked to the workspace', async () => {
    const h = harness();

    await expect(
      h.createPost.execute(h.actor, {
        ...createInput,
        targetAccountIds: ['account-from-another-workspace'],
      }),
    ).rejects.toMatchObject({
      code: 'validation',
      message: expect.stringMatching(/not linked to this workspace/),
    });
    expect(h.posts.items.size).toBe(0);
  });

  it('rejects an invalid scheduled date', async () => {
    const h = harness();

    await expect(
      h.createPost.execute(h.actor, {
        ...createInput,
        scheduledAt: 'not-a-date',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
    expect(h.posts.items.size).toBe(0);
  });

  it('requires the create permission', async () => {
    const h = harness(allPermissions.filter((item) => item !== 'posts:create'));

    await expect(
      h.createPost.execute(h.actor, createInput),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: expect.stringContaining('posts:create'),
    });
  });
});

describe('UpdatePostUseCase', () => {
  it('re-resolves targets and applies the edit to a draft', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'draft');

    const updated = await h.updatePost.execute(h.actor, {
      workspaceId: h.workspace.id,
      postId: post.id,
      caption: 'Updated',
      targetAccountIds: ['account-2'],
      scheduledAt: '2026-12-11T09:00:00.000Z',
    });

    expect(updated.caption).toBe('Updated');
    expect(updated.targets).toEqual([
      {
        accountId: 'account-2',
        platform: 'tiktok',
        handle: 'northlight',
      },
    ]);
    expect(updated.scheduledAt?.toISOString()).toBe(
      '2026-12-11T09:00:00.000Z',
    );
    expect((await h.posts.findById(post.id))?.caption).toBe('Updated');
  });

  it('keeps the existing targets when no accounts are supplied', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'draft');

    const updated = await h.updatePost.execute(h.actor, {
      workspaceId: h.workspace.id,
      postId: post.id,
      caption: 'Caption only',
    });

    expect(updated.targets).toEqual(post.targets);
  });

  it('rejects edits to a published post', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'published');

    await expect(
      h.updatePost.execute(h.actor, {
        workspaceId: h.workspace.id,
        postId: post.id,
        caption: 'Changed',
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  it('rejects an invalid date before persisting the edit', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'draft');

    await expect(
      h.updatePost.execute(h.actor, {
        workspaceId: h.workspace.id,
        postId: post.id,
        caption: 'Changed',
        scheduledAt: 'tomorrow',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
    expect((await h.posts.findById(post.id))?.caption).toBe('Ready to go');
  });

  it('requires the edit permission', async () => {
    const h = harness(allPermissions.filter((item) => item !== 'posts:edit'));
    const post = await seedPost(h.posts, 'draft');

    await expect(
      h.updatePost.execute(h.actor, {
        workspaceId: h.workspace.id,
        postId: post.id,
        caption: 'Nope',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('Post loading and listing', () => {
  it('returns a post only inside its own workspace', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'draft');

    await expect(
      h.getPost.execute(h.actor, 'workspace-other', post.id),
    ).rejects.toMatchObject({ code: 'not_found', message: /Post/ });

    await expect(
      h.getPost.execute(h.actor, h.workspace.id, 'missing-post'),
    ).rejects.toMatchObject({ code: 'not_found', message: /Post/ });

    await expect(
      h.getPost.execute(h.actor, h.workspace.id, post.id),
    ).resolves.toMatchObject({ id: post.id });
  });

  it('passes status and date filters to the repository', async () => {
    const h = harness();
    await seedPost(h.posts, 'scheduled', {
      scheduledAt: new Date('2026-12-10T10:00:00.000Z'),
    });
    await seedPost(h.posts, 'scheduled', {
      scheduledAt: new Date('2026-12-20T10:00:00.000Z'),
    });

    const posts = await h.listPosts.execute(h.actor, {
      workspaceId: h.workspace.id,
      status: 'scheduled',
      from: '2026-12-15T00:00:00.000Z',
      to: '2026-12-31T00:00:00.000Z',
    });

    expect(posts).toHaveLength(1);
    expect(posts[0]?.scheduledAt?.toISOString()).toBe(
      '2026-12-20T10:00:00.000Z',
    );
  });

  it('requires the view permission', async () => {
    const h = harness(allPermissions.filter((item) => item !== 'posts:view'));

    await expect(
      h.listPosts.execute(h.actor, { workspaceId: h.workspace.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('Post workflow transitions', () => {
  it('submits a complete draft for approval', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'draft', { media: [media] });

    const submitted = await h.submitPost.execute(
      h.actor,
      h.workspace.id,
      post.id,
    );

    expect(submitted.status).toBe('pending_approval');
    expect(submitted.approval.requestedByName).toBe(h.actor.displayName);
    expect((await h.posts.findById(post.id))?.status).toBe(
      'pending_approval',
    );
  });

  it('does not submit when the submit permission is missing', async () => {
    const h = harness(allPermissions.filter((item) => item !== 'posts:submit'));
    const post = await seedPost(h.posts, 'draft');

    await expect(
      h.submitPost.execute(h.actor, h.workspace.id, post.id),
    ).rejects.toMatchObject({ code: 'forbidden' });
    expect((await h.posts.findById(post.id))?.status).toBe('draft');
  });

  it('approves a pending post into the scheduled queue when a date exists', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'pending_approval', {
      scheduledAt: new Date('2026-12-20T10:00:00.000Z'),
    });

    const approved = await h.approvePost.execute(
      h.actor,
      h.workspace.id,
      post.id,
      'Looks good',
    );

    expect(approved.status).toBe('scheduled');
    expect(approved.approval.comment).toBe('Looks good');
    expect(approved.approval.decidedByName).toBe(h.actor.displayName);
  });

  it('approves a pending post without a date into the approved queue', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'pending_approval');

    const approved = await h.approvePost.execute(
      h.actor,
      h.workspace.id,
      post.id,
    );

    expect(approved.status).toBe('approved');
  });

  it('rejects approval without the approve permission or from the wrong state', async () => {
    const denied = harness(
      allPermissions.filter((item) => item !== 'posts:approve'),
    );
    const deniedPost = await seedPost(denied.posts, 'pending_approval');

    await expect(
      denied.approvePost.execute(
        denied.actor,
        denied.workspace.id,
        deniedPost.id,
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });

    const h = harness();
    const draft = await seedPost(h.posts, 'draft');
    await expect(
      h.approvePost.execute(h.actor, h.workspace.id, draft.id),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  it('requests changes with section-scoped feedback', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'pending_approval');

    const changed = await h.requestChanges.execute(
      h.actor,
      h.workspace.id,
      post.id,
      'Use the 4:5 crop.',
      'media',
    );

    expect(changed.status).toBe('changes_requested');
    expect(changed.feedback).toHaveLength(1);
    expect(changed.feedback[0]).toMatchObject({
      section: 'media',
      message: 'Use the 4:5 crop.',
      resolved: false,
    });
  });

  it('requires the approve permission to request changes', async () => {
    const h = harness(allPermissions.filter((item) => item !== 'posts:approve'));
    const post = await seedPost(h.posts, 'pending_approval');

    await expect(
      h.requestChanges.execute(
        h.actor,
        h.workspace.id,
        post.id,
        'Change it',
        'caption',
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });
    expect((await h.posts.findById(post.id))?.status).toBe('pending_approval');
  });

  it('schedules an approved post and reschedules a scheduled one', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'approved');

    const scheduled = await h.schedulePost.execute(
      h.actor,
      h.workspace.id,
      post.id,
      '2026-12-24T18:00:00.000Z',
    );
    expect(scheduled.status).toBe('scheduled');

    const rescheduled = await h.schedulePost.execute(
      h.actor,
      h.workspace.id,
      post.id,
      '2026-12-26T18:00:00.000Z',
    );
    expect(rescheduled.scheduledAt?.toISOString()).toBe(
      '2026-12-26T18:00:00.000Z',
    );
  });

  it('rejects scheduling a draft, an invalid date, or without permission', async () => {
    const h = harness();
    const draft = await seedPost(h.posts, 'draft');

    await expect(
      h.schedulePost.execute(
        h.actor,
        h.workspace.id,
        draft.id,
        '2026-12-24T18:00:00.000Z',
      ),
    ).rejects.toMatchObject({ code: 'conflict' });

    const approved = await seedPost(h.posts, 'approved');
    await expect(
      h.schedulePost.execute(
        h.actor,
        h.workspace.id,
        approved.id,
        'not-a-date',
      ),
    ).rejects.toMatchObject({ code: 'validation' });

    const denied = harness(
      allPermissions.filter((item) => item !== 'posts:publish'),
    );
    const deniedPost = await seedPost(denied.posts, 'approved');
    await expect(
      denied.schedulePost.execute(
        denied.actor,
        denied.workspace.id,
        deniedPost.id,
        '2026-12-24T18:00:00.000Z',
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('publishes now through the platform adapter and persists results', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'approved');

    const published = await h.publishNow.execute(
      h.actor,
      h.workspace.id,
      post.id,
    );

    expect(published.status).toBe('published');
    expect(published.publishResults[0]).toMatchObject({
      accountId: 'account-1',
      externalPostId: 'instagram_1',
      error: null,
    });
    expect(h.instagram.calls).toHaveLength(1);
    expect((await h.posts.findById(post.id))?.status).toBe('published');
  });

  it('requires the publish permission and a publishable state', async () => {
    const denied = harness(
      allPermissions.filter((item) => item !== 'posts:publish'),
    );
    const deniedPost = await seedPost(denied.posts, 'approved');
    await expect(
      denied.publishNow.execute(
        denied.actor,
        denied.workspace.id,
        deniedPost.id,
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });

    const h = harness();
    const draft = await seedPost(h.posts, 'draft');
    await expect(
      h.publishNow.execute(h.actor, h.workspace.id, draft.id),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect((await h.posts.findById(draft.id))?.status).toBe('draft');
  });
});

describe('Post feedback use cases', () => {
  it('adds feedback with the acting user and persists it', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'pending_approval');

    const updated = await h.addFeedback.execute(
      h.actor,
      h.workspace.id,
      post.id,
      'caption',
      '  Tighten the first line.  ',
    );

    expect(updated.feedback[0]).toMatchObject({
      section: 'caption',
      message: 'Tighten the first line.',
      authorName: h.actor.displayName,
      resolved: false,
    });
    expect((await h.posts.findById(post.id))?.pendingFeedbackCount).toBe(1);
  });

  it('resolves feedback once and keeps the post status unchanged', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'changes_requested');
    const withFeedback = await h.addFeedback.execute(
      h.actor,
      h.workspace.id,
      post.id,
      'caption',
      'Please revise.',
    );
    const feedbackId = withFeedback.feedback[0]!.id;

    const resolved = await h.resolveFeedback.execute(
      h.actor,
      h.workspace.id,
      post.id,
      feedbackId,
    );

    expect(resolved.status).toBe('changes_requested');
    expect(resolved.feedback[0]).toMatchObject({
      resolved: true,
      resolvedByName: h.actor.displayName,
    });

    const resolvedAgain = await h.resolveFeedback.execute(
      h.actor,
      h.workspace.id,
      post.id,
      feedbackId,
    );
    expect(
      resolvedAgain.history.filter((entry) => entry.action === 'feedback_resolved'),
    ).toHaveLength(1);
  });

  it('rejects unknown feedback ids', async () => {
    const h = harness();
    const post = await seedPost(h.posts, 'changes_requested');

    await expect(
      h.resolveFeedback.execute(
        h.actor,
        h.workspace.id,
        post.id,
        'missing-feedback',
      ),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('requires feedback create and resolve permissions', async () => {
    const cannotCreate = harness(
      allPermissions.filter((item) => item !== 'feedback:create'),
    );
    const post = await seedPost(cannotCreate.posts, 'pending_approval');
    await expect(
      cannotCreate.addFeedback.execute(
        cannotCreate.actor,
        cannotCreate.workspace.id,
        post.id,
        'general',
        'Note',
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });

    const cannotResolve = harness(
      allPermissions.filter((item) => item !== 'feedback:resolve'),
    );
    const withFeedback = await seedPost(cannotResolve.posts, 'changes_requested');
    const added = await cannotResolve.addFeedback.execute(
      cannotResolve.actor,
      cannotResolve.workspace.id,
      withFeedback.id,
      'general',
      'Note',
    );
    await expect(
      cannotResolve.resolveFeedback.execute(
        cannotResolve.actor,
        cannotResolve.workspace.id,
        withFeedback.id,
        added.feedback[0]!.id,
      ),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});
