import { Schema } from 'mongoose';
import type { SocialAccountDocument } from './social-account.mapper.js';

export const SocialAccountSchema = new Schema<SocialAccountDocument>(
  {
    _id: { type: String, required: true },
    workspaceId: { type: String, required: true, index: true },
    platform: { type: String, enum: ['instagram', 'tiktok'], required: true },
    handle: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    externalAccountId: { type: String, default: null },
    accessToken: { type: String, default: null },
    status: { type: String, enum: ['connected', 'error', 'disconnected'], required: true },
    connectedBy: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'social_accounts', versionKey: false },
);

SocialAccountSchema.index({ workspaceId: 1, platform: 1, handle: 1 }, { unique: true });
