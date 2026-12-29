import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../domain/social-account.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';

@Injectable()
export class DeleteSocialAccountUseCase {
  constructor(
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    accountId: string,
  ): Promise<void> {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const account = await this.accounts.findById(accountId);
    if (!account || account.workspaceId !== workspaceId) {
      throw notFound('Social account');
    }
    await this.accounts.delete(accountId);
  }
}
