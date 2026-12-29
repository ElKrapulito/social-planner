import { Schema } from 'mongoose';
import { PERMISSIONS } from '../../domain/permission.js';
import type { PermissionGroupDocument } from './permission-group.mapper.js';

export const PermissionGroupSchema = new Schema<PermissionGroupDocument>(
  {
    _id: { type: String, required: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    permissions: { type: [String], enum: PERMISSIONS, default: [] },
    system: { type: Boolean, default: false },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'permission_groups', versionKey: false },
);
