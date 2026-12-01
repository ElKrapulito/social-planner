import type { GlobalRole } from '../../domain/user.js';
import { User } from '../../domain/user.js';

export interface UserDocument {
  _id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole;
  active: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const toUserDocument = (user: User): UserDocument => ({
  _id: user.id,
  email: user.email,
  displayName: user.displayName,
  passwordHash: user.passwordHash,
  globalRole: user.globalRole,
  active: user.active,
  avatarUrl: user.avatarUrl,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const fromUserDocument = (doc: UserDocument): User =>
  new User({
    id: String(doc._id),
    email: doc.email,
    displayName: doc.displayName,
    passwordHash: doc.passwordHash,
    globalRole: doc.globalRole,
    active: doc.active,
    avatarUrl: doc.avatarUrl ?? null,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
