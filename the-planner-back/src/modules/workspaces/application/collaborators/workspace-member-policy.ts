import { Injectable } from '@nestjs/common';
import { forbidden } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';

/** Shared guard for operations that act on another workspace member. */
@Injectable()
export class WorkspaceMemberPolicy {
  constructor(private readonly users: UsersService) {}

  async assertCanManageTarget(actor: User, memberId: string): Promise<void> {
    if (!actor.isManager) {
      return;
    }
    const target = await this.users.getById(memberId);
    if (target.globalRole === 'manager' || target.globalRole === 'superadmin') {
      throw forbidden(
        'Managers can only manage worker accounts in their workspaces.',
      );
    }
  }
}
