import { Inject, Injectable } from '@nestjs/common';
import type { SocialAccount } from '../../../workspaces/domain/social-account.js';
import type { Post } from '../../domain/post.js';
import {
  POST_SOCIAL_ACCOUNTS,
  type PostSocialAccountsPort,
} from '../../domain/social-accounts.port.js';
import type { PostActor, PublishResult } from '../../domain/post.types.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import {
  SOCIAL_PUBLISHER_REGISTRY,
  type SocialPublisherRegistryPort,
} from '../../domain/social-publisher.port.js';

/**
 * Drives the post state machine through publishing. Shared by the manual
 * publish use case and the due-post scheduler use case.
 */
@Injectable()
export class PostPublisher {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    @Inject(POST_SOCIAL_ACCOUNTS)
    private readonly accounts: PostSocialAccountsPort,
    @Inject(SOCIAL_PUBLISHER_REGISTRY)
    private readonly publishers: SocialPublisherRegistryPort,
  ) {}

  async publish(post: Post, actor: PostActor): Promise<Post> {
    post.beginPublishing(actor);
    await this.posts.save(post);

    const results: PublishResult[] = [];
    for (const target of post.targets) {
      const account = await this.accounts.findById(target.accountId);
      if (!account) {
        results.push({
          accountId: target.accountId,
          platform: target.platform,
          handle: target.handle,
          externalPostId: null,
          url: null,
          publishedAt: null,
          error: 'The linked social account no longer exists.',
        });
        continue;
      }

      results.push(await this.publishToAccount(post, account));
    }

    const allSucceeded = results.every((result) => !result.error);
    if (allSucceeded) {
      post.markPublished(actor, results);
    } else {
      post.markFailed(actor, results);
    }
    await this.posts.save(post);
    return post;
  }

  private async publishToAccount(
    post: Post,
    account: SocialAccount,
  ): Promise<PublishResult> {
    try {
      const outcome = await this.publishers
        .forPlatform(account.platform)
        .publish({ post, account });
      return {
        accountId: account.id,
        platform: account.platform,
        handle: account.handle,
        externalPostId: outcome.externalPostId,
        url: outcome.url,
        publishedAt: new Date(),
        error: null,
      };
    } catch (error) {
      return {
        accountId: account.id,
        platform: account.platform,
        handle: account.handle,
        externalPostId: null,
        url: null,
        publishedAt: null,
        error:
          error instanceof Error ? error.message : 'Unknown publishing error.',
      };
    }
  }
}
