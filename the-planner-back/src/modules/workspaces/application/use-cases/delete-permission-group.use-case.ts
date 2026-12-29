import { Inject, Injectable } from '@nestjs/common';
import { conflict, notFound } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';

@Injectable()
export class DeletePermissionGroupUseCase {
  constructor(
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    groupId: string,
  ): Promise<void> {
    const context = await this.access.requirePermission(
      user,
      workspaceId,
      'roles:manage',
    );
    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }
    if (group.system) {
      throw conflict(
        'Default groups cannot be deleted. Create a custom group instead.',
      );
    }
    if (
      context.workspace.memberships.some(
        (membership) => membership.groupId === groupId,
      )
    ) {
      throw conflict(
        'Move the people in this group to another group before deleting it.',
      );
    }

    await this.groups.delete(groupId);
  }
}
