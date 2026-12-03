import { Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import { actorFor } from '../collaborators/post-actor.js';
import { PostLoader } from '../collaborators/post-loader.js';
import { PostPublisher } from '../collaborators/post-publisher.js';

@Injectable()
export class PublishPostNowUseCase {
  constructor(
    private readonly access: WorkspaceAccessService,
    private readonly loader: PostLoader,
    private readonly publisher: PostPublisher,
  ) {}

  async execute(
    actor: User,
    workspaceId: string,
    postId: string,
  ): Promise<Post> {
    await this.access.requirePermission(actor, workspaceId, 'posts:publish');
    const post = await this.loader.load(workspaceId, postId);
    return this.publisher.publish(post, actorFor(actor));
  }
}
