import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import { WorkspaceMemberPolicy } from '../collaborators/workspace-member-policy.js';

@Injectable()
export class RemoveWorkspaceMemberUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly memberPolicy: WorkspaceMemberPolicy,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    memberId: string,
  ): Promise<void> {
    const context = await this.access.requirePermission(
      user,
      workspaceId,
      'members:manage',
    );
    if (memberId === user.id) {
      throw conflict('You cannot remove yourself from the workspace.');
    }
    await this.memberPolicy.assertCanManageTarget(user, memberId);
    context.workspace.removeMember(memberId);
    await this.workspaces.save(context.workspace);
  }
}
