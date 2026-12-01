import type { SocialAccountStatus, SocialPlatform } from '../../domain/social-account.js';
import { SocialAccount } from '../../domain/social-account.js';

export interface SocialAccountDocument {
  _id: string;
  workspaceId: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  externalAccountId: string | null;
  accessToken: string | null;
  status: SocialAccountStatus;
  connectedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const toSocialAccountDocument = (account: SocialAccount): SocialAccountDocument => ({
  _id: account.id,
  workspaceId: account.workspaceId,
  platform: account.platform,
  handle: account.handle,
  displayName: account.displayName,
  externalAccountId: account.externalAccountId,
  accessToken: account.accessToken,
  status: account.status,
  connectedBy: account.connectedBy,
  createdAt: account.createdAt,
  updatedAt: account.updatedAt,
});

export const fromSocialAccountDocument = (doc: SocialAccountDocument): SocialAccount =>
  new SocialAccount({
    id: String(doc._id),
    workspaceId: doc.workspaceId,
    platform: doc.platform,
    handle: doc.handle,
    displayName: doc.displayName,
    externalAccountId: doc.externalAccountId ?? null,
    accessToken: doc.accessToken ?? null,
    status: doc.status,
    connectedBy: doc.connectedBy,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
