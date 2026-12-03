import type { GlobalRole } from '../../domain/user.js';
import { User } from '../../domain/user.js';

export interface UserDocument {
  _id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole | 'user';
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  sessionVersion?: number;
  createdAt: Date;
  updatedAt: Date;
}

export const toUserDocument = (user: User): UserDocument => ({
  _id: user.id,
  email: user.email,
  displayName: user.displayName,
  passwordHash: user.passwordHash,
  globalRole: user.globalRole,
  roleId: user.roleId,
  tenantId: user.tenantId,
  active: user.active,
  avatarUrl: user.avatarUrl,
  sessionVersion: user.sessionVersion,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const fromUserDocument = (doc: UserDocument): User =>
  new User({
    id: String(doc._id),
    email: doc.email,
    displayName: doc.displayName,
    passwordHash: doc.passwordHash,
    // "user" was the original worker role. Normalise old documents on read so
    // the rest of the application only deals with explicit role keys.
    globalRole: doc.globalRole === 'user' ? 'worker' : doc.globalRole,
    roleId: doc.roleId ?? null,
    tenantId: doc.tenantId ?? null,
    active: doc.active,
    avatarUrl: doc.avatarUrl ?? null,
    // Documents written before session revocation existed have no version.
    sessionVersion: doc.sessionVersion ?? 0,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
