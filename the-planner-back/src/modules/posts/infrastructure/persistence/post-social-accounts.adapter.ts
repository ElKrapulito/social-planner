import { Inject, Injectable } from '@nestjs/common';
import type { SocialAccount } from '../../../workspaces/domain/social-account.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../../workspaces/domain/social-account.repository.port.js';
import type { PostSocialAccountsPort } from '../../domain/social-accounts.port.js';

/**
 * Cross-context adapter owned by posts infrastructure. It keeps the posts
 * application dependent on its own narrow query port instead of the
 * workspaces repository contract.
 */
@Injectable()
export class PostSocialAccountsAdapter implements PostSocialAccountsPort {
  constructor(
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
  ) {}

  findByWorkspace(workspaceId: string): Promise<SocialAccount[]> {
    return this.accounts.findByWorkspace(workspaceId);
  }

  findById(id: string): Promise<SocialAccount | null> {
    return this.accounts.findById(id);
  }
}
