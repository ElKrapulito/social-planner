import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { actorFor } from '../collaborators/post-actor.js';
import { PostLoader } from '../collaborators/post-loader.js';

@Injectable()
export class ResolvePostFeedbackUseCase {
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
    feedbackId: string,
  ): Promise<Post> {
    await this.access.requirePermission(actor, workspaceId, 'feedback:resolve');
    const post = await this.loader.load(workspaceId, postId);
    post.resolveFeedback(actorFor(actor), feedbackId);
    await this.posts.save(post);
    return post;
  }
}
