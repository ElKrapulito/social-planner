import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import {
  POST_REPOSITORY,
  type PostFilters,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { toDate } from '../collaborators/post-actor.js';

export interface ListPostsInput {
  workspaceId: string;
  status?: string;
  from?: string;
  to?: string;
}

@Injectable()
export class ListPostsUseCase {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(actor: User, input: ListPostsInput): Promise<Post[]> {
    await this.access.requirePermission(actor, input.workspaceId, 'posts:view');
    const filters: PostFilters = {
      status: input.status as PostFilters['status'],
      from: toDate(input.from) ?? undefined,
      to: toDate(input.to) ?? undefined,
    };
    return this.posts.findByWorkspace(input.workspaceId, filters);
  }
}
