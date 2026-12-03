import { describe, expect, it } from 'vitest';
import { Post } from './post.js';
import type { MediaAsset, PostTarget } from './post.types.js';

const actor = { id: 'user-1', name: 'Maya Quispe' };
const approver = { id: 'user-2', name: 'Sofia Rojas' };
const media: MediaAsset = {
  url: '/uploads/poster.png',
  altText: 'Poster',
  filename: 'poster.png',
  mimeType: 'image/png',
  size: 100,
};
const target: PostTarget = {
  accountId: 'account-1',
  platform: 'instagram',
  handle: 'northlight.studio',
};

function makePost(options: { scheduledAt?: Date | null; caption?: string } = {}) {
  return Post.create({
    workspaceId: 'workspace-1',
    author: actor,
    caption: options.caption ?? 'A complete caption',
    media: [media],
    targets: [target],
    scheduledAt: options.scheduledAt ?? null,
    timezone: 'UTC',
  });
}

function pendingPost(options: { scheduledAt?: Date | null } = {}) {
  const post = makePost(options);
  post.submit(actor);
  return post;
}

describe('Post state machine edge cases', () => {
  it('normalizes, de-duplicates and caps hashtags at 30', () => {
    const post = Post.create({
      workspaceId: 'workspace-1',
      author: actor,
      caption: 'Tags',
      hashtags: [
        '#One Two',
        'one two',
        ...Array.from({ length: 35 }, (_, index) => `#tag${index}`),
      ],
      targets: [target],
    });

    expect(post.hashtags).toHaveLength(30);
    expect(post.hashtags[0]).toBe('OneTwo');
    expect(new Set(post.hashtags).size).toBe(post.hashtags.length);
  });

  it('rejects updates outside draft and changes-requested states', () => {
    const approved = pendingPost();
    approved.approve(approver);

    expect(() => approved.update({ caption: 'Changed' }, actor)).toThrow(
      'Only draft or changes-requested posts can be edited.',
    );
  });

  it('does not add a history entry for a no-op update', () => {
    const post = makePost({ caption: 'Same' });
    const historyLength = post.history.length;

    post.update(
      { caption: 'Same', hashtags: [], scheduledAt: null, timezone: 'UTC' },
      actor,
    );

    expect(post.history).toHaveLength(historyLength);
  });

  it('records only the sections that actually changed', () => {
    const post = makePost();

    post.update({ caption: 'New caption', hashtags: [] }, actor);

    const update = post.history.at(-1)!;
    expect(update.action).toBe('updated');
    expect(update.section).toBe('caption');
    expect(update.before).toEqual({ caption: 'A complete caption' });
    expect(update.after).toEqual({ caption: 'New caption' });
    expect(update.summary).toContain('caption');
  });

  it('rejects an invalid scheduled date without moving the post', () => {
    const post = makePost({ scheduledAt: new Date('2026-12-01T10:00:00.000Z') });

    expect(() =>
      post.update({ scheduledAt: new Date('invalid') }, actor),
    ).toThrow('The scheduled date is invalid.');
    expect(post.scheduledAt?.toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });

  it('can only approve a pending post once', () => {
    const post = pendingPost();

    post.approve(approver);
    expect(() => post.approve(approver)).toThrow(
      'Only posts waiting for approval can be approved.',
    );
  });

  it('cannot request changes on a draft or without a comment message', () => {
    const draft = makePost();
    expect(() => draft.requestChanges(approver, 'Rework', 'caption')).toThrow(
      'Only posts waiting for approval can be sent back for changes.',
    );

    const pending = pendingPost();
    pending.requestChanges(approver, '   ', 'caption');
    expect(pending.status).toBe('changes_requested');
    expect(pending.feedback).toHaveLength(0);
    expect(pending.approval.comment).toBe('');
  });

  it('reschedules failed posts and guards invalid dates', () => {
    const post = pendingPost();
    post.approve(approver);
    post.beginPublishing(approver);
    post.markFailed(approver, []);

    post.schedule(actor, new Date('2026-12-24T18:00:00.000Z'));
    expect(post.status).toBe('scheduled');
    expect(() => post.schedule(actor, new Date('nope'))).toThrow(
      'The scheduled date is invalid.',
    );
  });

  it('only schedules approved, scheduled and failed posts', () => {
    const post = makePost();
    expect(() =>
      post.schedule(actor, new Date('2026-12-24T18:00:00.000Z')),
    ).toThrow('Only approved, scheduled or failed posts can be rescheduled.');
  });

  it('only marks publishing results while publishing', () => {
    const post = pendingPost();
    post.approve(approver);

    expect(() => post.markPublished(approver, [])).toThrow(
      'This post is not being published.',
    );
    expect(() => post.markFailed(approver, [])).toThrow(
      'This post is not being published.',
    );
  });

  it('tracks pending feedback and resolves an item only once', () => {
    const post = pendingPost();
    const item = post.addFeedback(actor, 'caption', '  Tighten this.  ');

    expect(item.message).toBe('Tighten this.');
    expect(post.pendingFeedbackCount).toBe(1);

    post.resolveFeedback(actor, item.id);
    const historyLength = post.history.length;
    post.resolveFeedback(actor, item.id);

    expect(post.pendingFeedbackCount).toBe(0);
    expect(post.history).toHaveLength(historyLength);
    expect(() => post.resolveFeedback(actor, 'missing')).toThrow(
      'That feedback comment does not exist.',
    );
  });

  it('publishes partial results as a failure and retries from failed', () => {
    const post = pendingPost();
    post.approve(approver);
    post.beginPublishing(approver);

    post.markFailed(approver, [
      {
        accountId: target.accountId,
        platform: 'instagram',
        handle: target.handle,
        externalPostId: null,
        url: null,
        publishedAt: null,
        error: 'Token expired',
      },
    ]);
    expect(post.status).toBe('failed');
    expect(post.publishResults[0]?.error).toBe('Token expired');

    post.beginPublishing(approver);
    post.markPublished(approver, []);
    expect(post.status).toBe('published');
    expect(post.publishedAt).toBeInstanceOf(Date);
    expect(post.publishResults).toEqual([]);
  });
});
