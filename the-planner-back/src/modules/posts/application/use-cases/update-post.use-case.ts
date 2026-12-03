import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { Post } from '../../domain/post.js';
import type { MediaAsset } from '../../domain/post.types.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { actorFor, toDate } from '../collaborators/post-actor.js';
import { PostLoader } from '../collaborators/post-loader.js';
import { PostTargetResolver } from '../collaborators/post-target-resolver.js';

export interface UpdatePostInput {
  workspaceId: string;
  postId: string;
  caption?: string;
  hashtags?: string[];
  media?: MediaAsset[];
  targetAccountIds?: string[];
  scheduledAt?: string | null;
  timezone?: string;
  campaignId?: string | null;
}

@Injectable()
export class UpdatePostUseCase {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly loader: PostLoader,
    private readonly targets: PostTargetResolver,
  ) {}

  async execute(actor: User, input: UpdatePostInput): Promise<Post> {
    await this.access.requirePermission(actor, input.workspaceId, 'posts:edit');
    const post = await this.loader.load(input.workspaceId, input.postId);
    const targets =
      input.targetAccountIds !== undefined
        ? await this.targets.resolve(input.workspaceId, input.targetAccountIds)
        : undefined;

    post.update(
      {
        caption: input.caption,
        hashtags: input.hashtags,
        media: input.media,
        targets,
        scheduledAt:
          input.scheduledAt !== undefined
            ? toDate(input.scheduledAt)
            : undefined,
        timezone: input.timezone,
        campaignId: input.campaignId,
      },
      actorFor(actor),
    );
    await this.posts.save(post);
    return post;
  }
}
