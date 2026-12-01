import type { SocialAccount } from './social-account.js';

export const SOCIAL_ACCOUNT_REPOSITORY = Symbol('SOCIAL_ACCOUNT_REPOSITORY');

export interface SocialAccountRepositoryPort {
  findById(id: string): Promise<SocialAccount | null>;
  findByWorkspace(workspaceId: string): Promise<SocialAccount[]>;
  save(account: SocialAccount): Promise<void>;
  delete(id: string): Promise<void>;
  countByWorkspace(workspaceId: string): Promise<number>;
}
