import { Schema } from 'mongoose';
import { PLATFORM_PERMISSIONS } from '../../domain/permission.js';
import type { PermissionDocument } from './permission.mapper.js';

export const PermissionSchema = new Schema<PermissionDocument>(
  {
    _id: { type: String, enum: PLATFORM_PERMISSIONS, required: true },
    label: { type: String, required: true },
    description: { type: String, default: '' },
    group: { type: String, required: true },
    order: { type: Number, required: true },
    system: { type: Boolean, default: true },
  },
  { collection: 'permissions', versionKey: false },
);
