import { Inject, Injectable } from '@nestjs/common';
import { conflict, notFound } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import { WorkspaceMemberPolicy } from '../collaborators/workspace-member-policy.js';

@Injectable()
export class SetWorkspaceMemberGroupUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly memberPolicy: WorkspaceMemberPolicy,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    memberId: string,
    groupId: string,
  ): Promise<void> {
    const context = await this.access.requirePermission(
      user,
      workspaceId,
      'members:manage',
    );
    if (memberId === context.workspace.ownerId) {
      throw conflict('The workspace owner must stay in the Managers group.');
    }
    await this.memberPolicy.assertCanManageTarget(user, memberId);

    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }

    context.workspace.setMemberGroup(memberId, groupId);
    await this.workspaces.save(context.workspace);
  }
}
