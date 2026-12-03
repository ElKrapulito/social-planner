import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { actorFor, toDate } from '../collaborators/post-actor.js';
import { PostLoader } from '../collaborators/post-loader.js';

@Injectable()
export class SchedulePostUseCase {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly loader: PostLoader,
  ) {}

  async execute(
    actor: User,
    workspaceId: string,
    postId: string,
    scheduledAt: string,
  ): Promise<Post> {
    await this.access.requirePermission(actor, workspaceId, 'posts:publish');
    const post = await this.loader.load(workspaceId, postId);
    post.schedule(actorFor(actor), toDate(scheduledAt) as Date);
    await this.posts.save(post);
    return post;
  }
}
