import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import { UsersService } from '../../../users/application/users.service.js';
import { DEFAULT_GROUPS } from '../../domain/permission.js';
import { PermissionGroup } from '../../domain/permission-group.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import { Workspace } from '../../domain/workspace.js';
import type {
  CreateWorkspaceInput,
  WorkspaceListItem,
} from '../workspace.types.js';

@Injectable()
export class CreateWorkspaceForOwnerUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly users: UsersService,
  ) {}

  async execute(
    ownerId: string,
    input: CreateWorkspaceInput,
    tenantId: string | null = null,
  ): Promise<WorkspaceListItem> {
    const owner = await this.users.getById(ownerId);
    const groups: PermissionGroup[] = [];
    for (const definition of DEFAULT_GROUPS) {
      groups.push(
        PermissionGroup.create({
          workspaceId: 'pending',
          name: definition.name,
          description: definition.description,
          permissions: definition.permissions,
          system: true,
        }),
      );
    }
    const managers = groups.find((group) => group.name === 'Managers');
    if (!managers) {
      throw conflict('Default groups are misconfigured.');
    }

    const workspace = Workspace.create({
      name: input.name,
      description: input.description,
      ownerId,
      ownerGroupId: managers.id,
      tenantId,
    });

    for (const group of groups) {
      group.workspaceId = workspace.id;
      await this.groups.save(group);
    }
    await this.workspaces.save(workspace);

    return {
      workspace,
      group: managers,
      permissions: [...managers.permissions],
      isSuperadmin: owner.isSuperadmin,
      isManager: true,
    };
  }
}
