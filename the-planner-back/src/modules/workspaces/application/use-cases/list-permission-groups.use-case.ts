import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import type { PermissionGroup } from '../../domain/permission-group.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';

@Injectable()
export class ListPermissionGroupsUseCase {
  constructor(
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(user: User, workspaceId: string): Promise<PermissionGroup[]> {
    await this.access.requireMembership(user, workspaceId);
    return this.groups.findByWorkspace(workspaceId);
  }
}
