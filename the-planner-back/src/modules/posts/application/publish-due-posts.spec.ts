import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FakePublisherRegistry,
  FakeSocialPublisher,
  InMemoryPostRepository,
  InMemorySocialAccountRepository,
  makeAccount,
  makePost,
} from '../../../../test/support/fakes.js';
import type { Post } from '../../domain/post.js';
import { PostPublisher } from './collaborators/post-publisher.js';
import { PublishDuePostsUseCase } from './use-cases/publish-due-posts.use-case.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function harness(posts: Post[]) {
  const repository = new InMemoryPostRepository(posts);
  const publisher = new PostPublisher(
    repository,
    new InMemorySocialAccountRepository([
      makeAccount({ id: 'account-1', workspaceId: 'workspace-1' }),
    ]),
    new FakePublisherRegistry([new FakeSocialPublisher('instagram')]),
  );
  return {
    useCase: new PublishDuePostsUseCase(repository, publisher),
    repository,
  };
}

const past = () => new Date(Date.now() - 60_000);
const future = () => new Date(Date.now() + 60_000);

describe('PublishDuePostsUseCase', () => {
  it('publishes only scheduled posts whose date has passed', async () => {
    const due = makePost({ status: 'scheduled', scheduledAt: past() });
    const futurePost = makePost({ status: 'scheduled', scheduledAt: future() });
    const approved = makePost({
      status: 'approved',
      scheduledAt: past(),
    });
    const { useCase, repository } = harness([due, futurePost, approved]);

    await expect(useCase.execute()).resolves.toBe(1);

    expect((await repository.findById(due.id))?.status).toBe('published');
    expect((await repository.findById(futurePost.id))?.status).toBe(
      'scheduled',
    );
    expect((await repository.findById(approved.id))?.status).toBe('approved');
  });

  it('is idempotent across scheduler ticks because published posts are no longer due', async () => {
    const due = makePost({ status: 'scheduled', scheduledAt: past() });
    const { useCase, repository } = harness([due]);

    await expect(useCase.execute()).resolves.toBe(1);
    await expect(useCase.execute()).resolves.toBe(0);

    expect((await repository.findById(due.id))?.status).toBe('published');
    expect((await repository.findById(due.id))?.publishResults).toHaveLength(1);
  });

  it('keeps publishing the remaining due posts when one fails', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const failing = makePost({ status: 'scheduled', scheduledAt: past() });
    const healthy = makePost({ status: 'scheduled', scheduledAt: past() });
    const repository = new InMemoryPostRepository([failing, healthy]);
    const publish = vi
      .fn()
      .mockRejectedValueOnce(new Error('Database unavailable'))
      .mockImplementationOnce(async (post: Post) => {
        post.status = 'published';
        return post;
      });
    const useCase = new PublishDuePostsUseCase(repository, {
      publish,
    } as unknown as PostPublisher);

    await expect(useCase.execute()).resolves.toBe(1);

    expect(publish).toHaveBeenCalledTimes(2);
  });
});
