import { Post } from './post.js';
import type { MediaAsset, PostActor, PostTarget } from './post.types.js';

const actor: PostActor = { id: 'user-1', name: 'Maya Quispe' };
const approver: PostActor = { id: 'user-2', name: 'Sofia Rojas' };
const media: MediaAsset = {
  url: '/uploads/poster.svg',
  altText: 'A poster',
  filename: 'poster.svg',
  mimeType: 'image/svg+xml',
  size: 100,
};
const target: PostTarget = {
  accountId: 'account-1',
  platform: 'instagram',
  handle: 'northlight.studio',
};

const createPost = (scheduledAt: Date | null = null) =>
  Post.create({
    workspaceId: 'workspace-1',
    author: actor,
    caption: 'Winter open studio this Saturday.',
    hashtags: ['#openstudio', 'winter light', 'openstudio'],
    media: [media],
    targets: [target],
    scheduledAt,
    timezone: 'UTC',
  });

describe('Post state machine', () => {
  it('creates a draft with normalized hashtags and a history entry', () => {
    const post = createPost();
    expect(post.status).toBe('draft');
    expect(post.hashtags).toEqual(['openstudio', 'winterlight']);
    expect(post.history[0]?.action).toBe('created');
  });

  it('prevents submitting incomplete work', () => {
    const noCaption = Post.create({
      workspaceId: 'workspace-1',
      author: actor,
      caption: ' ',
      media: [media],
      targets: [target],
    });
    expect(() => noCaption.submit(actor)).toThrow('Add a caption');

    const noTargets = Post.create({
      workspaceId: 'workspace-1',
      author: actor,
      caption: 'A caption',
      media: [media],
      targets: [],
    });
    expect(() => noTargets.submit(actor)).toThrow('Select at least one');

    const noMedia = Post.create({
      workspaceId: 'workspace-1',
      author: actor,
      caption: 'A caption',
      targets: [target],
    });
    expect(() => noMedia.submit(actor)).toThrow('Add at least one image');
  });

  it('submits, approves and lands in scheduled when a date exists', () => {
    const scheduledAt = new Date('2026-12-02T10:00:00.000Z');
    const post = createPost(scheduledAt);

    post.submit(actor);
    expect(post.status).toBe('pending_approval');
    expect(post.approval.requestedByName).toBe(actor.name);

    post.approve(approver, 'Looks good.');
    expect(post.status).toBe('scheduled');
    expect(post.approval.decidedByName).toBe(approver.name);
    expect(post.history.map((entry) => entry.action)).toEqual([
      'created',
      'submitted',
      'approved',
    ]);
  });

  it('approves without a date into the approved queue', () => {
    const post = createPost();
    post.submit(actor);
    post.approve(approver);
    expect(post.status).toBe('approved');
  });

  it('sends a post back with feedback pinned to a section', () => {
    const post = createPost();
    post.submit(actor);
    post.requestChanges(approver, 'Use the 4:5 crop.', 'media');

    expect(post.status).toBe('changes_requested');
    expect(post.feedback).toHaveLength(1);
    expect(post.feedback[0]?.section).toBe('media');
    expect(post.feedback[0]?.resolved).toBe(false);

    post.resolveFeedback(actor, post.feedback[0]!.id);
    expect(post.feedback[0]?.resolved).toBe(true);
    expect(post.feedback[0]?.resolvedByName).toBe(actor.name);

    post.submit(actor);
    expect(post.status).toBe('pending_approval');
  });

  it('records edit diffs in history', () => {
    const post = createPost();
    post.update({ caption: 'Updated caption', hashtags: ['fresh'] }, actor);

    const update = post.history.find((entry) => entry.action === 'updated');
    expect(update).toBeDefined();
    expect(update?.before).toEqual({
      caption: 'Winter open studio this Saturday.',
      hashtags: ['openstudio', 'winterlight'],
    });
    expect(update?.after).toEqual({ caption: 'Updated caption', hashtags: ['fresh'] });
  });

  it('publishes and can retry after a failure', () => {
    const post = createPost();
    post.submit(actor);
    post.approve(approver);

    post.beginPublishing(approver);
    post.markFailed(approver, [
      {
        accountId: target.accountId,
        platform: target.platform,
        handle: target.handle,
        externalPostId: null,
        url: null,
        publishedAt: null,
        error: 'Token expired',
      },
    ]);
    expect(post.status).toBe('failed');

    post.beginPublishing(approver);
    post.markPublished(approver, [
      {
        accountId: target.accountId,
        platform: target.platform,
        handle: target.handle,
        externalPostId: 'ig_123',
        url: 'https://www.instagram.com/p/ig_123/',
        publishedAt: new Date(),
        error: null,
      },
    ]);
    expect(post.status).toBe('published');
    expect(post.publishedAt).not.toBeNull();
    expect(post.publishResults[0]?.externalPostId).toBe('ig_123');
  });
});
