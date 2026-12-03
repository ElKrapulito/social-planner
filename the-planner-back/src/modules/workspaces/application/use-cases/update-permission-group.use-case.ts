import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
} from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import type { PermissionGroup } from '../../domain/permission-group.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { UpdateGroupInput } from '../workspace.types.js';

@Injectable()
export class UpdatePermissionGroupUseCase {
  constructor(
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    groupId: string,
    input: UpdateGroupInput,
  ): Promise<PermissionGroup> {
    await this.access.requirePermission(user, workspaceId, 'roles:manage');
    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }
    if (group.system && group.name === 'Managers') {
      throw forbidden(
        'The Managers group is locked so the workspace cannot lose its admins.',
      );
    }

    if (input.name !== undefined) {
      const groups = await this.groups.findByWorkspace(workspaceId);
      const duplicate = groups.some(
        (entry) =>
          entry.id !== group.id &&
          entry.name.toLowerCase() === input.name!.trim().toLowerCase(),
      );
      if (duplicate) {
        throw conflict(
          'A group with that name already exists in this workspace.',
        );
      }
      group.rename(input.name);
    }
    if (input.description !== undefined) {
      group.setDescription(input.description);
    }
    if (input.permissions !== undefined) {
      group.setPermissions(input.permissions);
    }
    await this.groups.save(group);
    return group;
  }
}
