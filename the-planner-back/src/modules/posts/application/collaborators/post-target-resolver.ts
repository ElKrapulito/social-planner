import { Inject, Injectable } from '@nestjs/common';
import { invalid } from '../../../../shared/domain/errors.js';
import type { SocialAccount } from '../../../workspaces/domain/social-account.js';
import type { PostTarget } from '../../domain/post.types.js';
import {
  POST_SOCIAL_ACCOUNTS,
  type PostSocialAccountsPort,
} from '../../domain/social-accounts.port.js';

/** Resolves requested account ids into post targets scoped to a workspace. */
@Injectable()
export class PostTargetResolver {
  constructor(
    @Inject(POST_SOCIAL_ACCOUNTS)
    private readonly accounts: PostSocialAccountsPort,
  ) {}

  async resolve(
    workspaceId: string,
    accountIds: string[],
  ): Promise<PostTarget[]> {
    const unique = [...new Set(accountIds)];
    const accounts = await this.accounts.findByWorkspace(workspaceId);
    const byId = new Map<string, SocialAccount>(
      accounts.map((account) => [account.id, account]),
    );
    return unique.map((accountId) => {
      const account = byId.get(accountId);
      if (!account) {
        throw invalid(
          'One of the selected social accounts is not linked to this workspace.',
        );
      }
      return {
        accountId: account.id,
        platform: account.platform,
        handle: account.handle,
      };
    });
  }
}
