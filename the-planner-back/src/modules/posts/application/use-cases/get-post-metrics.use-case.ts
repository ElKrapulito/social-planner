import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import type { PostStatus } from '../../domain/post.types.js';
import {
  POST_SOCIAL_ACCOUNTS,
  type PostSocialAccountsPort,
} from '../../domain/social-accounts.port.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';

export interface PostMetricsOverview {
  total: number;
  byStatus: Record<PostStatus, number>;
  upcoming: Array<{
    id: string;
    caption: string;
    status: PostStatus;
    scheduledAt: Date | null;
    platforms: Array<'instagram' | 'tiktok'>;
  }>;
  pendingApprovals: number;
  changesRequested: number;
  unresolvedFeedback: number;
  publishedLast30Days: number;
  connectedAccounts: number;
  totalAccounts: number;
}

@Injectable()
export class GetPostMetricsUseCase {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
    @Inject(POST_SOCIAL_ACCOUNTS)
    private readonly accounts: PostSocialAccountsPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    actor: User,
    workspaceId: string,
  ): Promise<PostMetricsOverview> {
    await this.access.requirePermission(actor, workspaceId, 'analytics:view');
    const [posts, accounts] = await Promise.all([
      this.posts.findByWorkspace(workspaceId),
      this.accounts.findByWorkspace(workspaceId),
    ]);
    const now = new Date();
    const byStatus: Record<PostStatus, number> = {
      draft: 0,
      pending_approval: 0,
      changes_requested: 0,
      approved: 0,
      scheduled: 0,
      publishing: 0,
      published: 0,
      failed: 0,
    };
    for (const post of posts) {
      byStatus[post.status] += 1;
    }

    const upcoming = posts
      .filter(
        (post) =>
          post.scheduledAt !== null &&
          post.scheduledAt >= now &&
          (post.status === 'scheduled' || post.status === 'approved'),
      )
      .sort(
        (a, b) =>
          (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0),
      )
      .slice(0, 5)
      .map((post) => ({
        id: post.id,
        caption: post.caption,
        status: post.status,
        scheduledAt: post.scheduledAt,
        platforms: post.targets.map((target) => target.platform),
      }));

    const publishedLast30Days = posts.filter(
      (post) =>
        post.status === 'published' &&
        post.publishedAt !== null &&
        now.getTime() - post.publishedAt.getTime() <= 30 * 24 * 60 * 60 * 1000,
    ).length;

    return {
      total: posts.length,
      byStatus,
      upcoming,
      pendingApprovals: byStatus.pending_approval,
      changesRequested: byStatus.changes_requested,
      unresolvedFeedback: posts.reduce(
        (total, post) => total + post.pendingFeedbackCount,
        0,
      ),
      publishedLast30Days,
      connectedAccounts: accounts.filter(
        (account) => account.status === 'connected',
      ).length,
      totalAccounts: accounts.length,
    };
  }
}
