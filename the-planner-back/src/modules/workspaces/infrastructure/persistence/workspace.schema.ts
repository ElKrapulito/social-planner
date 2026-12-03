import { Schema } from 'mongoose';
import type { WorkspaceDocument } from './workspace.mapper.js';

const MembershipSchema = new Schema(
  {
    userId: { type: String, required: true },
    groupId: { type: String, required: true },
    addedAt: { type: Date, required: true },
    addedBy: { type: String, required: true },
  },
  { _id: false },
);

export const WorkspaceSchema = new Schema<WorkspaceDocument>(
  {
    _id: { type: String, required: true },
    tenantId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    ownerId: { type: String, required: true, index: true },
    memberships: { type: [MembershipSchema], default: [] },
    managerIds: { type: [String], default: [] },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'workspaces', versionKey: false },
);

WorkspaceSchema.index({ 'memberships.userId': 1 });
WorkspaceSchema.index({ managerIds: 1 });
