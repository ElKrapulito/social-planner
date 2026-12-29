import { Schema } from 'mongoose';
import { POST_SECTIONS, POST_STATUSES } from '../../domain/post.types.js';
import type { PostDocument } from './post.mapper.js';

const MediaSchema = new Schema(
  {
    url: { type: String, required: true },
    altText: { type: String, default: '' },
    filename: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
  },
  { _id: false },
);

const TargetSchema = new Schema(
  {
    accountId: { type: String, required: true },
    platform: { type: String, enum: ['instagram', 'tiktok'], required: true },
    handle: { type: String, required: true },
  },
  { _id: false },
);

const ApprovalSchema = new Schema(
  {
    requestedAt: { type: Date, default: null },
    requestedBy: { type: String, default: null },
    requestedByName: { type: String, default: null },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
    decidedByName: { type: String, default: null },
    comment: { type: String, default: null },
  },
  { _id: false },
);

const FeedbackSchema = new Schema(
  {
    id: { type: String, required: true },
    section: { type: String, enum: POST_SECTIONS, required: true },
    message: { type: String, required: true },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    resolved: { type: Boolean, default: false },
    createdAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, default: null },
    resolvedByName: { type: String, default: null },
  },
  { _id: false },
);

const HistorySchema = new Schema(
  {
    id: { type: String, required: true },
    action: { type: String, required: true },
    section: { type: String, enum: POST_SECTIONS, default: null },
    summary: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    at: { type: Date, required: true },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
  },
  { _id: false },
);

const PublishResultSchema = new Schema(
  {
    accountId: { type: String, required: true },
    platform: { type: String, enum: ['instagram', 'tiktok'], required: true },
    handle: { type: String, required: true },
    externalPostId: { type: String, default: null },
    url: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    error: { type: String, default: null },
  },
  { _id: false },
);

export const PostSchema = new Schema<PostDocument>(
  {
    _id: { type: String, required: true },
    workspaceId: { type: String, required: true, index: true },
    campaignId: { type: String, default: null },
    caption: { type: String, default: '' },
    hashtags: { type: [String], default: [] },
    media: { type: [MediaSchema], default: [] },
    targets: { type: [TargetSchema], default: [] },
    scheduledAt: { type: Date, default: null },
    timezone: { type: String, default: 'UTC' },
    status: { type: String, enum: POST_STATUSES, default: 'draft' },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    approval: { type: ApprovalSchema, default: () => ({}) },
    feedback: { type: [FeedbackSchema], default: [] },
    history: { type: [HistorySchema], default: [] },
    publishResults: { type: [PublishResultSchema], default: [] },
    publishedAt: { type: Date, default: null },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'posts', versionKey: false },
);

PostSchema.index({ workspaceId: 1, scheduledAt: 1 });
PostSchema.index({ workspaceId: 1, status: 1 });
PostSchema.index({ status: 1, scheduledAt: 1 });
