import { newId } from '../../../shared/domain/id.js';

export type SocialPlatform = 'instagram' | 'tiktok';
export type SocialAccountStatus = 'connected' | 'error' | 'disconnected';

export interface SocialAccountProps {
  id: string;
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

export class SocialAccount {
  id: string;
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

  constructor(props: SocialAccountProps) {
    this.id = props.id;
    this.workspaceId = props.workspaceId;
    this.platform = props.platform;
    this.handle = props.handle;
    this.displayName = props.displayName;
    this.externalAccountId = props.externalAccountId;
    this.accessToken = props.accessToken;
    this.status = props.status;
    this.connectedBy = props.connectedBy;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  update(
    input: {
      handle?: string;
      displayName?: string;
      externalAccountId?: string | null;
      accessToken?: string | null;
    },
    at = new Date(),
  ): void {
    if (input.handle !== undefined) {
      this.handle = input.handle.trim().replace(/^@/, '');
    }
    if (input.displayName !== undefined) {
      this.displayName = input.displayName.trim();
    }
    if (input.externalAccountId !== undefined) {
      this.externalAccountId = input.externalAccountId || null;
    }
    if (input.accessToken !== undefined) {
      this.accessToken = input.accessToken || null;
    }
    this.status = this.accessToken ? 'connected' : 'disconnected';
    this.updatedAt = at;
  }

  toPublic() {
    return {
      id: this.id,
      workspaceId: this.workspaceId,
      platform: this.platform,
      handle: this.handle,
      displayName: this.displayName,
      status: this.status,
      connectedBy: this.connectedBy,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static create(input: {
    workspaceId: string;
    platform: SocialPlatform;
    handle: string;
    displayName?: string;
    externalAccountId?: string | null;
    accessToken?: string | null;
    connectedBy: string;
  }): SocialAccount {
    const now = new Date();
    const token = input.accessToken ?? null;
    return new SocialAccount({
      id: newId(),
      workspaceId: input.workspaceId,
      platform: input.platform,
      handle: input.handle.trim().replace(/^@/, ''),
      displayName: input.displayName?.trim() || input.handle.trim().replace(/^@/, ''),
      externalAccountId: input.externalAccountId ?? null,
      accessToken: token,
      status: token ? 'connected' : 'disconnected',
      connectedBy: input.connectedBy,
      createdAt: now,
      updatedAt: now,
    });
  }
}
