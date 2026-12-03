import { Inject, Injectable } from '@nestjs/common';
import { conflict, notFound } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import type { SocialAccount } from '../../domain/social-account.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../domain/social-account.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { UpdateSocialAccountInput } from '../workspace.types.js';

@Injectable()
export class UpdateSocialAccountUseCase {
  constructor(
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    accountId: string,
    input: UpdateSocialAccountInput,
  ): Promise<SocialAccount> {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const account = await this.accounts.findById(accountId);
    if (!account || account.workspaceId !== workspaceId) {
      throw notFound('Social account');
    }
    if (input.handle !== undefined) {
      const normalized = input.handle.trim().replace(/^@/, '').toLowerCase();
      const siblings = await this.accounts.findByWorkspace(workspaceId);
      if (
        siblings.some(
          (candidate) =>
            candidate.id !== account.id &&
            candidate.platform === account.platform &&
            candidate.handle.toLowerCase() === normalized,
        )
      ) {
        throw conflict(
          'That social account is already linked to this workspace.',
        );
      }
    }
    account.update(input);
    await this.accounts.save(account);
    return account;
  }
}
