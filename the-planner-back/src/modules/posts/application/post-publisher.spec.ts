import { describe, expect, it } from 'vitest';
import {
  FailingSocialPublisher,
  FakePublisherRegistry,
  FakeSocialPublisher,
  InMemoryPostRepository,
  InMemorySocialAccountRepository,
  makeAccount,
  makePost,
} from '../../../../test/support/fakes.js';
import type { Post } from '../../domain/post.js';
import { PostPublisher } from './collaborators/post-publisher.js';

const actor = { id: 'publisher-1', name: 'Publisher' };

function harness(
  post: Post,
  options: { includeSecondAccount?: boolean; failTikTok?: boolean } = {},
) {
  const accounts = new InMemorySocialAccountRepository(
    [
      makeAccount({ id: 'account-1', platform: 'instagram' }),
      options.includeSecondAccount === false
        ? null
        : makeAccount({
            id: 'account-2',
            platform: 'tiktok',
            handle: 'northlight',
          }),
    ].filter((account) => account !== null),
  );
  const instagram = new FakeSocialPublisher('instagram');
  const tiktok = options.failTikTok
    ? new FailingSocialPublisher('tiktok', 'TikTok token expired.')
    : new FakeSocialPublisher('tiktok');
  const posts = new InMemoryPostRepository([post]);
  const publisher = new PostPublisher(
    posts,
    accounts,
    new FakePublisherRegistry([instagram, tiktok]),
  );
  return { publisher, posts, instagram, tiktok };
}

describe('PostPublisher', () => {
  it('publishes every target and marks the post as published', async () => {
    const post = makePost({
      status: 'approved',
      targets: [
        { accountId: 'account-1', platform: 'instagram', handle: 'studio' },
        { accountId: 'account-2', platform: 'tiktok', handle: 'northlight' },
      ],
    });
    const h = harness(post);

    const published = await h.publisher.publish(post, actor);

    expect(published.status).toBe('published');
    expect(published.publishedAt).toBeInstanceOf(Date);
    expect(published.publishResults).toHaveLength(2);
    expect(published.publishResults.map((result) => result.externalPostId)).toEqual([
      'instagram_1',
      'tiktok_1',
    ]);
    expect((await h.posts.findById(post.id))?.status).toBe('published');
  });

  it('marks the post failed when a linked account no longer exists', async () => {
    const post = makePost({
      status: 'approved',
      targets: [
        { accountId: 'account-1', platform: 'instagram', handle: 'studio' },
        { accountId: 'deleted-account', platform: 'tiktok', handle: 'gone' },
      ],
    });
    const h = harness(post);

    const failed = await h.publisher.publish(post, actor);

    expect(failed.status).toBe('failed');
    expect(failed.publishResults[1]).toMatchObject({
      accountId: 'deleted-account',
      externalPostId: null,
      error: 'The linked social account no longer exists.',
    });
    expect(h.instagram.calls).toHaveLength(1);
  });

  it('keeps successful results and records the provider error for a failed target', async () => {
    const post = makePost({
      status: 'scheduled',
      scheduledAt: new Date('2026-12-01T10:00:00.000Z'),
      targets: [
        { accountId: 'account-1', platform: 'instagram', handle: 'studio' },
        { accountId: 'account-2', platform: 'tiktok', handle: 'northlight' },
      ],
    });
    const h = harness(post, { failTikTok: true });

    const failed = await h.publisher.publish(post, actor);

    expect(failed.status).toBe('failed');
    expect(failed.publishResults[0]).toMatchObject({
      platform: 'instagram',
      externalPostId: 'instagram_1',
      error: null,
    });
    expect(failed.publishResults[1]).toMatchObject({
      platform: 'tiktok',
      externalPostId: null,
      publishedAt: null,
      error: 'TikTok token expired.',
    });
  });

  it('refuses to start publishing from a draft and leaves it untouched', async () => {
    const post = makePost({ status: 'draft' });
    const h = harness(post);

    await expect(h.publisher.publish(post, actor)).rejects.toMatchObject({
      code: 'conflict',
    });
    expect((await h.posts.findById(post.id))?.status).toBe('draft');
    expect(h.instagram.calls).toHaveLength(0);
  });
});
