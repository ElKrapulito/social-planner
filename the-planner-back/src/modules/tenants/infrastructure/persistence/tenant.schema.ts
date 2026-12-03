import { Schema } from 'mongoose';
import type { TenantDocument } from './tenant.mapper.js';

export const TenantSchema = new Schema<TenantDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true, unique: true, index: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'tenants', versionKey: false },
);
