import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import type { SocialAccount } from '../../domain/social-account.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../domain/social-account.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';

@Injectable()
export class ListSocialAccountsUseCase {
  constructor(
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(user: User, workspaceId: string): Promise<SocialAccount[]> {
    await this.access.requireMembership(user, workspaceId);
    return this.accounts.findByWorkspace(workspaceId);
  }
}
