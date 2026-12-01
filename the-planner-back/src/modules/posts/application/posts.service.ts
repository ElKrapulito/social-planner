import { Inject, Injectable, Logger } from '@nestjs/common';
import { invalid, notFound } from '../../../shared/domain/errors.js';
import type { User } from '../../users/domain/user.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../workspaces/domain/social-account.repository.port.js';
import { WorkspaceAccessService } from '../../workspaces/application/workspace-access.service.js';
import type { SocialAccount } from '../../workspaces/domain/social-account.js';
import {
  MEDIA_STORAGE,
  type MediaStoragePort,
  type UploadFileInput,
} from '../domain/media-storage.port.js';
import type {
  PostActor,
  PostSection,
  PostStatus,
  PostTarget,
  PublishResult,
} from '../domain/post.types.js';
import { Post } from '../domain/post.js';
import {
  POST_REPOSITORY,
  type PostFilters,
  type PostRepositoryPort,
} from '../domain/post.repository.port.js';
import {
  SOCIAL_PUBLISHER_REGISTRY,
  type SocialPublisherRegistryPort,
} from '../domain/social-publisher.port.js';

const toDate = (value: string | null | undefined): Date | null => {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw invalid('That date is not valid.');
  }
  return date;
};

const actorFor = (user: User): PostActor => ({ id: user.id, name: user.displayName });
const systemActor: PostActor = { id: 'system', name: 'Scheduler' };

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name);

  constructor(
    @Inject(POST_REPOSITORY) private readonly posts: PostRepositoryPort,
    @Inject(SOCIAL_ACCOUNT_REPOSITORY) private readonly accounts: SocialAccountRepositoryPort,
    @Inject(MEDIA_STORAGE) private readonly media: MediaStoragePort,
    @Inject(SOCIAL_PUBLISHER_REGISTRY) private readonly publishers: SocialPublisherRegistryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async list(user: User, workspaceId: string, query: { status?: string; from?: string; to?: string }) {
    await this.access.requirePermission(user, workspaceId, 'posts:view');
    const filters: PostFilters = {
      status: query.status as PostFilters['status'],
      from: toDate(query.from) ?? undefined,
      to: toDate(query.to) ?? undefined,
    };
    return this.posts.findByWorkspace(workspaceId, filters);
  }

  async get(user: User, workspaceId: string, postId: string): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:view');
    return this.load(workspaceId, postId);
  }

  async create(
    user: User,
    workspaceId: string,
    input: {
      caption: string;
      hashtags: string[];
      media: Post['media'];
      targetAccountIds: string[];
      scheduledAt: string | null;
      timezone: string;
      campaignId: string | null;
    },
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:create');
    const targets = await this.resolveTargets(workspaceId, input.targetAccountIds);
    const post = Post.create({
      workspaceId,
      author: actorFor(user),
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

  async update(
    user: User,
    workspaceId: string,
    postId: string,
    input: {
      caption?: string;
      hashtags?: string[];
      media?: Post['media'];
      targetAccountIds?: string[];
      scheduledAt?: string | null;
      timezone?: string;
      campaignId?: string | null;
    },
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:edit');
    const post = await this.load(workspaceId, postId);
    const targets =
      input.targetAccountIds !== undefined
        ? await this.resolveTargets(workspaceId, input.targetAccountIds)
        : undefined;

    post.update(
      {
        caption: input.caption,
        hashtags: input.hashtags,
        media: input.media,
        targets,
        scheduledAt: input.scheduledAt !== undefined ? toDate(input.scheduledAt) : undefined,
        timezone: input.timezone,
        campaignId: input.campaignId,
      },
      actorFor(user),
    );
    await this.posts.save(post);
    return post;
  }

  async submit(user: User, workspaceId: string, postId: string): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:submit');
    const post = await this.load(workspaceId, postId);
    post.submit(actorFor(user));
    await this.posts.save(post);
    return post;
  }

  async approve(
    user: User,
    workspaceId: string,
    postId: string,
    comment?: string,
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:approve');
    const post = await this.load(workspaceId, postId);
    post.approve(actorFor(user), comment);
    await this.posts.save(post);
    return post;
  }

  async requestChanges(
    user: User,
    workspaceId: string,
    postId: string,
    comment: string,
    section: PostSection,
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:approve');
    const post = await this.load(workspaceId, postId);
    post.requestChanges(actorFor(user), comment, section);
    await this.posts.save(post);
    return post;
  }

  async schedule(
    user: User,
    workspaceId: string,
    postId: string,
    scheduledAt: string,
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:publish');
    const post = await this.load(workspaceId, postId);
    post.schedule(actorFor(user), toDate(scheduledAt) as Date);
    await this.posts.save(post);
    return post;
  }

  async publishNow(user: User, workspaceId: string, postId: string): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'posts:publish');
    const post = await this.load(workspaceId, postId);
    return this.publishPost(post, actorFor(user));
  }

  async addFeedback(
    user: User,
    workspaceId: string,
    postId: string,
    section: PostSection,
    message: string,
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'feedback:create');
    const post = await this.load(workspaceId, postId);
    post.addFeedback(actorFor(user), section, message);
    await this.posts.save(post);
    return post;
  }

  async resolveFeedback(
    user: User,
    workspaceId: string,
    postId: string,
    feedbackId: string,
  ): Promise<Post> {
    await this.access.requirePermission(user, workspaceId, 'feedback:resolve');
    const post = await this.load(workspaceId, postId);
    post.resolveFeedback(actorFor(user), feedbackId);
    await this.posts.save(post);
    return post;
  }

  async uploadMedia(user: User, workspaceId: string, file: UploadFileInput) {
    await this.access.requirePermission(user, workspaceId, 'media:upload');
    return this.media.save(file);
  }

  async overview(user: User, workspaceId: string) {
    await this.access.requirePermission(user, workspaceId, 'analytics:view');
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
      .sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0))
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
      unresolvedFeedback: posts.reduce((total, post) => total + post.pendingFeedbackCount, 0),
      publishedLast30Days,
      connectedAccounts: accounts.filter((account) => account.status === 'connected').length,
      totalAccounts: accounts.length,
    };
  }

  /** Called by the scheduler adapter; no user permission context exists. */
  async publishDuePosts(): Promise<number> {
    const due = await this.posts.findDueForPublishing(new Date());
    let published = 0;
    for (const post of due) {
      try {
        await this.publishPost(post, systemActor);
        published += 1;
      } catch (error) {
        this.logger.error(
          `Scheduled publish failed for ${post.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    return published;
  }

  private async publishPost(post: Post, actor: PostActor): Promise<Post> {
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

      try {
        const outcome = await this.publishers.forPlatform(account.platform).publish({ post, account });
        results.push({
          accountId: account.id,
          platform: account.platform,
          handle: account.handle,
          externalPostId: outcome.externalPostId,
          url: outcome.url,
          publishedAt: new Date(),
          error: null,
        });
      } catch (error) {
        results.push({
          accountId: account.id,
          platform: account.platform,
          handle: account.handle,
          externalPostId: null,
          url: null,
          publishedAt: null,
          error: error instanceof Error ? error.message : 'Unknown publishing error.',
        });
      }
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

  private async load(workspaceId: string, postId: string): Promise<Post> {
    const post = await this.posts.findById(postId);
    if (!post || post.workspaceId !== workspaceId) {
      throw notFound('Post');
    }
    return post;
  }

  private async resolveTargets(workspaceId: string, accountIds: string[]): Promise<PostTarget[]> {
    const unique = [...new Set(accountIds)];
    const accounts = await this.accounts.findByWorkspace(workspaceId);
    const byId = new Map<string, SocialAccount>(accounts.map((account) => [account.id, account]));
    return unique.map((accountId) => {
      const account = byId.get(accountId);
      if (!account) {
        throw invalid('One of the selected social accounts is not linked to this workspace.');
      }
      return {
        accountId: account.id,
        platform: account.platform,
        handle: account.handle,
      };
    });
  }
}
