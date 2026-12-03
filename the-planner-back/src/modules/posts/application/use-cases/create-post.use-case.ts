import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import { Post } from '../../domain/post.js';
import type { MediaAsset } from '../../domain/post.types.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { actorFor, toDate } from '../collaborators/post-actor.js';
import { PostTargetResolver } from '../collaborators/post-target-resolver.js';

export interface CreatePostInput {
  workspaceId: string;
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targetAccountIds: string[];
  scheduledAt: string | null;
  timezone: string;
  campaignId: string | null;
}

@Injectable()
export class CreatePostUseCase {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly targets: PostTargetResolver,
  ) {}

  async execute(actor: User, input: CreatePostInput): Promise<Post> {
    await this.access.requirePermission(
      actor,
      input.workspaceId,
      'posts:create',
    );
    const targets = await this.targets.resolve(
      input.workspaceId,
      input.targetAccountIds,
    );
    const post = Post.create({
      workspaceId: input.workspaceId,
      author: actorFor(actor),
      caption: input.caption,
      hashtags: input.hashtags,
      media: input.media,
      targets,
      scheduledAt: toDate(input.scheduledAt),
      timezone: input.timezone,
      campaignId: input.campaignId,
    });
    await this.posts.save(post);
    return post;
  }
}
