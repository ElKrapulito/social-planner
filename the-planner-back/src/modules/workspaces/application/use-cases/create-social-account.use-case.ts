import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { SocialAccount } from '../../domain/social-account.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../domain/social-account.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { CreateSocialAccountInput } from '../workspace.types.js';

@Injectable()
export class CreateSocialAccountUseCase {
  constructor(
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    input: CreateSocialAccountInput,
  ): Promise<SocialAccount> {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const existing = await this.accounts.findByWorkspace(workspaceId);
    const normalized = input.handle.trim().replace(/^@/, '').toLowerCase();
    if (
      existing.some(
        (account) =>
          account.platform === input.platform &&
          account.handle.toLowerCase() === normalized,
      )
    ) {
      throw conflict(
        'That social account is already linked to this workspace.',
      );
    }

    const account = SocialAccount.create({
      workspaceId,
      platform: input.platform,
      handle: input.handle,
      displayName: input.displayName,
      externalAccountId: input.externalAccountId,
      accessToken: input.accessToken,
      connectedBy: user.id,
    });
    await this.accounts.save(account);
    return account;
  }
}
