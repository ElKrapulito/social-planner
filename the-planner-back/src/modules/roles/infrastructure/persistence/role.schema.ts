import { Schema } from 'mongoose';
import { PLATFORM_PERMISSIONS } from '../../domain/permission.js';
import { PERMISSIONS } from '../../../workspaces/domain/permission.js';
import type { RoleDocument } from './role.mapper.js';

export const RoleSchema = new Schema<RoleDocument>(
  {
    _id: { type: String, required: true },
    tenantId: { type: String, default: null, index: true },
    key: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    permissions: { type: [String], enum: PLATFORM_PERMISSIONS, default: [] },
    workspacePermissions: { type: [String], enum: PERMISSIONS, default: [] },
    system: { type: Boolean, default: false },
    locked: { type: Boolean, default: false },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'roles', versionKey: false },
);

RoleSchema.index({ tenantId: 1, key: 1 }, { unique: true });
