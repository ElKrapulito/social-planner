export const POST_STATUSES = [
  'draft',
  'pending_approval',
  'changes_requested',
  'approved',
  'scheduled',
  'publishing',
  'published',
  'failed',
] as const;

export type PostStatus = (typeof POST_STATUSES)[number];

export const POST_SECTIONS = [
  'caption',
  'media',
  'hashtags',
  'schedule',
  'targets',
  'general',
] as const;

export type PostSection = (typeof POST_SECTIONS)[number];

export interface MediaAsset {
  url: string;
  altText: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface PostTarget {
  accountId: string;
  platform: 'instagram' | 'tiktok';
  handle: string;
}

export interface FeedbackItem {
  id: string;
  section: PostSection;
  message: string;
  authorId: string;
  authorName: string;
  resolved: boolean;
  createdAt: Date;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  resolvedByName: string | null;
}

export interface PostHistoryEntry {
  id: string;
  action: string;
  section: PostSection | null;
  summary: string;
  actorId: string;
  actorName: string;
  at: Date;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface PublishResult {
  accountId: string;
  platform: 'instagram' | 'tiktok';
  handle: string;
  externalPostId: string | null;
  url: string | null;
  publishedAt: Date | null;
  error: string | null;
}

export interface ApprovalInfo {
  requestedAt: Date | null;
  requestedBy: string | null;
  requestedByName: string | null;
  decidedAt: Date | null;
  decidedBy: string | null;
  decidedByName: string | null;
  comment: string | null;
}

export interface PostActor {
  id: string;
  name: string;
}

export interface PostProps {
  id: string;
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
