import type {
  ApprovalInfo,
  FeedbackItem,
  MediaAsset,
  PostHistoryEntry,
  PostStatus,
  PostTarget,
  PublishResult,
} from '../../domain/post.types.js';
import { Post } from '../../domain/post.js';

export interface PostDocument {
  _id: string;
  workspaceId: string;
  campaignId: string | null;
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targets: PostTarget[];
  scheduledAt: Date | null;
  timezone: string;
  status: PostStatus;
  authorId: string;
  authorName: string;
  approval: ApprovalInfo;
  feedback: FeedbackItem[];
  history: PostHistoryEntry[];
  publishResults: PublishResult[];
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const toPostDocument = (post: Post): PostDocument => ({
  _id: post.id,
  workspaceId: post.workspaceId,
  campaignId: post.campaignId,
  caption: post.caption,
  hashtags: [...post.hashtags],
  media: clone(post.media),
  targets: clone(post.targets),
  scheduledAt: post.scheduledAt,
  timezone: post.timezone,
  status: post.status,
  authorId: post.authorId,
  authorName: post.authorName,
  approval: clone(post.approval),
  feedback: clone(post.feedback),
  history: clone(post.history),
  publishResults: clone(post.publishResults),
  publishedAt: post.publishedAt,
  createdAt: post.createdAt,
  updatedAt: post.updatedAt,
});

export const fromPostDocument = (doc: PostDocument): Post =>
  new Post({
    id: String(doc._id),
    workspaceId: doc.workspaceId,
    campaignId: doc.campaignId ?? null,
    caption: doc.caption ?? '',
    hashtags: doc.hashtags ?? [],
    media: doc.media ?? [],
    targets: doc.targets ?? [],
    scheduledAt: doc.scheduledAt ? new Date(doc.scheduledAt) : null,
    timezone: doc.timezone ?? 'UTC',
    status: doc.status,
    authorId: doc.authorId,
    authorName: doc.authorName,
    approval: doc.approval,
    feedback: doc.feedback ?? [],
    history: doc.history ?? [],
    publishResults: doc.publishResults ?? [],
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt) : null,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
