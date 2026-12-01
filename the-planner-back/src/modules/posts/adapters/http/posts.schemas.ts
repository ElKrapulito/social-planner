import { z } from 'zod';
import { POST_SECTIONS, POST_STATUSES } from '../../domain/post.types.js';

const dateString = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

const mediaSchema = z.object({
  url: z.string().trim().min(1).max(2000),
  altText: z.string().max(500).default(''),
  filename: z.string().max(255).default(''),
  mimeType: z.string().max(120).default(''),
  size: z.number().int().nonnegative().default(0),
});

const postFields = {
  caption: z.string().max(2200),
  hashtags: z.array(z.string().trim().max(80)).max(30),
  media: z.array(mediaSchema).max(10),
  targetAccountIds: z.array(z.string().min(1)).min(1).max(10),
  scheduledAt: dateString.nullable(),
  timezone: z.string().trim().max(80),
  campaignId: z.string().trim().max(80).nullable(),
};

export const createPostSchema = z.object({
  caption: postFields.caption.default(''),
  hashtags: postFields.hashtags.default([]),
  media: postFields.media.default([]),
  targetAccountIds: postFields.targetAccountIds,
  scheduledAt: postFields.scheduledAt.default(null),
  timezone: postFields.timezone.default('UTC'),
  campaignId: postFields.campaignId.default(null),
});
export type CreatePostDto = z.infer<typeof createPostSchema>;

export const updatePostSchema = z.object({
  caption: postFields.caption.optional(),
  hashtags: postFields.hashtags.optional(),
  media: postFields.media.optional(),
  targetAccountIds: postFields.targetAccountIds.optional(),
  scheduledAt: postFields.scheduledAt.optional(),
  timezone: postFields.timezone.optional(),
  campaignId: postFields.campaignId.optional(),
});
export type UpdatePostDto = z.infer<typeof updatePostSchema>;

export const listPostsQuerySchema = z.object({
  status: z.enum(POST_STATUSES).optional(),
  from: dateString.optional(),
  to: dateString.optional(),
});
export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;

export const schedulePostSchema = z.object({
  scheduledAt: dateString,
});
export type SchedulePostDto = z.infer<typeof schedulePostSchema>;

export const approvePostSchema = z.object({
  comment: z.string().trim().max(2000).optional(),
});
export type ApprovePostDto = z.infer<typeof approvePostSchema>;

export const requestChangesSchema = z.object({
  comment: z.string().trim().min(1).max(2000),
  section: z.enum(POST_SECTIONS).default('general'),
});
export type RequestChangesDto = z.infer<typeof requestChangesSchema>;

export const addFeedbackSchema = z.object({
  section: z.enum(POST_SECTIONS),
  message: z.string().trim().min(1).max(2000),
});
export type AddFeedbackDto = z.infer<typeof addFeedbackSchema>;
