import { Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import { PostLoader } from '../collaborators/post-loader.js';

@Injectable()
export class GetPostUseCase {
  constructor(
    private readonly access: WorkspaceAccessService,
    private readonly loader: PostLoader,
  ) {}

  async execute(
    actor: User,
    workspaceId: string,
    postId: string,
  ): Promise<Post> {
    await this.access.requirePermission(actor, workspaceId, 'posts:view');
    return this.loader.load(workspaceId, postId);
  }
}
