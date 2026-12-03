import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { PermissionGroup } from '../../domain/permission-group.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { CreateGroupInput } from '../workspace.types.js';

@Injectable()
export class CreatePermissionGroupUseCase {
  constructor(
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    input: CreateGroupInput,
  ): Promise<PermissionGroup> {
    await this.access.requirePermission(user, workspaceId, 'roles:manage');
    const existing = await this.groups.findByWorkspace(workspaceId);
    if (
      existing.some(
        (group) => group.name.toLowerCase() === input.name.trim().toLowerCase(),
      )
    ) {
      throw conflict(
        'A group with that name already exists in this workspace.',
      );
    }

    const group = PermissionGroup.create({
      workspaceId,
      name: input.name,
      description: input.description,
      permissions: input.permissions,
    });
    await this.groups.save(group);
    return group;
  }
}
