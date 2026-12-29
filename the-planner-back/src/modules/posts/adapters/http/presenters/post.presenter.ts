import { Injectable } from '@nestjs/common';
import type { Post } from '../../../domain/post.js';
import type {
  ApprovalInfo,
  FeedbackItem,
  MediaAsset,
  PostHistoryEntry,
  PostSection,
  PostStatus,
  PostTarget,
  PublishResult,
} from '../../../domain/post.types.js';

export interface PostResponse {
  id: string;
  workspaceId: string;
  campaignId: string | null;
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targets: PostTarget[];
  scheduledAt: string | null;
  timezone: string;
  status: PostStatus;
  authorId: string;
  authorName: string;
  approval: {
    requestedAt: string | null;
    requestedBy: string | null;
    requestedByName: string | null;
    decidedAt: string | null;
    decidedBy: string | null;
    decidedByName: string | null;
    comment: string | null;
  };
  feedback: Array<{
    id: string;
    section: PostSection;
    message: string;
    authorId: string;
    authorName: string;
    resolved: boolean;
    createdAt: string;
    resolvedAt: string | null;
    resolvedBy: string | null;
    resolvedByName: string | null;
  }>;
  history: Array<{
    id: string;
    action: string;
    section: PostSection | null;
    summary: string;
    actorId: string;
    actorName: string;
    at: string;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
  }>;
  publishResults: Array<{
    accountId: string;
    platform: 'instagram' | 'tiktok';
    handle: string;
    externalPostId: string | null;
    url: string | null;
    publishedAt: string | null;
    error: string | null;
  }>;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class PostPresenter {
  toResponse(post: Post): PostResponse {
    return {
      id: post.id,
      workspaceId: post.workspaceId,
      campaignId: post.campaignId,
      caption: post.caption,
      hashtags: [...post.hashtags],
      media: post.media.map((asset) => ({ ...asset })),
      targets: post.targets.map((target) => ({ ...target })),
      scheduledAt: post.scheduledAt?.toISOString() ?? null,
      timezone: post.timezone,
      status: post.status,
      authorId: post.authorId,
      authorName: post.authorName,
      approval: this.approval(post.approval),
      feedback: post.feedback.map((item) => this.feedback(item)),
      history: post.history.map((entry) => this.history(entry)),
      publishResults: post.publishResults.map((result) =>
        this.publishResult(result),
      ),
      publishedAt: post.publishedAt?.toISOString() ?? null,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
    };
  }

  private approval(approval: ApprovalInfo) {
    return {
      requestedAt: approval.requestedAt?.toISOString() ?? null,
      requestedBy: approval.requestedBy,
      requestedByName: approval.requestedByName,
      decidedAt: approval.decidedAt?.toISOString() ?? null,
      decidedBy: approval.decidedBy,
      decidedByName: approval.decidedByName,
      comment: approval.comment,
    };
  }

  private feedback(item: FeedbackItem) {
    return {
      id: item.id,
      section: item.section,
      message: item.message,
      authorId: item.authorId,
      authorName: item.authorName,
      resolved: item.resolved,
      createdAt: item.createdAt.toISOString(),
      resolvedAt: item.resolvedAt?.toISOString() ?? null,
      resolvedBy: item.resolvedBy,
      resolvedByName: item.resolvedByName,
    };
  }

  private history(entry: PostHistoryEntry) {
    return {
      id: entry.id,
      action: entry.action,
      section: entry.section,
      summary: entry.summary,
      actorId: entry.actorId,
      actorName: entry.actorName,
      at: entry.at.toISOString(),
      before: entry.before,
      after: entry.after,
    };
  }

  private publishResult(result: PublishResult) {
    return {
      accountId: result.accountId,
      platform: result.platform,
      handle: result.handle,
      externalPostId: result.externalPostId,
      url: result.url,
      publishedAt: result.publishedAt?.toISOString() ?? null,
      error: result.error,
    };
  }
}
