import { Schema } from 'mongoose';
import type { UserDocument } from './user.mapper.js';

export const UserSchema = new Schema<UserDocument>(
  {
    _id: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    globalRole: { type: String, enum: ['superadmin', 'user'], required: true },
    active: { type: Boolean, required: true, default: true },
    avatarUrl: { type: String, default: null },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'users', versionKey: false },
);
