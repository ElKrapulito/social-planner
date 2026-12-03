import type { SocialAccount } from '../../workspaces/domain/social-account.js';

export const POST_SOCIAL_ACCOUNTS = Symbol('POST_SOCIAL_ACCOUNTS');

/**
 * Posts-owned query port for linked social accounts. The adapter lives in
 * posts infrastructure and delegates to the workspaces repository, so the
 * posts application never injects another context's repository token.
 */
export interface PostSocialAccountsPort {
  findByWorkspace(workspaceId: string): Promise<SocialAccount[]>;
  findById(id: string): Promise<SocialAccount | null>;
}
