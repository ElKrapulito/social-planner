import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Post } from '../../domain/post.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { SYSTEM_ACTOR } from '../collaborators/post-actor.js';
import { PostPublisher } from '../collaborators/post-publisher.js';

/** Called by the scheduler driving adapter; no user permission context exists. */
@Injectable()
export class PublishDuePostsUseCase {
  private readonly logger = new Logger(PublishDuePostsUseCase.name);

  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    private readonly publisher: PostPublisher,
  ) {}

  async execute(): Promise<number> {
    const due = await this.posts.findDueForPublishing(new Date());
    let published = 0;
    for (const post of due) {
      try {
        await this.publisher.publish(post, SYSTEM_ACTOR);
        published += 1;
      } catch (error) {
        this.logger.error(
          `Scheduled publish failed for ${post.id}: ${this.errorMessage(error)}`,
        );
      }
    }
    return published;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
