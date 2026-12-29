import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { ALL_PERMISSIONS } from '../../domain/permission.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import type { WorkspaceListItem } from '../workspace.types.js';

@Injectable()
export class ListWorkspacesUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
  ) {}

  async execute(user: User): Promise<WorkspaceListItem[]> {
    const workspaces = user.isSuperadmin
      ? await this.workspaces.findAll()
      : user.isManager
        ? await this.workspaces.findForUser(user.id, user.tenantId)
        : await this.workspaces.findForUser(user.id);

    const result: WorkspaceListItem[] = [];
    for (const workspace of workspaces) {
      if (user.isSuperadmin) {
        result.push({
          workspace,
          group: null,
          permissions: [...ALL_PERMISSIONS],
          isSuperadmin: true,
          isManager: true,
        });
        continue;
      }

      const membership = workspace.membershipFor(user.id);
      const group = membership
        ? await this.groups.findById(membership.groupId)
        : null;
      const isManager =
        workspace.isManager(user.id) ||
        (user.isManager &&
          user.tenantId !== null &&
          workspace.tenantId === user.tenantId);
      const tenantPermissions =
        workspace.tenantId !== null && workspace.tenantId === user.tenantId
          ? user.workspacePermissions
          : [];
      result.push({
        workspace,
        group,
        permissions: isManager
          ? [...ALL_PERMISSIONS]
          : [...new Set([...(group?.permissions ?? []), ...tenantPermissions])],
        isSuperadmin: false,
        isManager,
      });
    }
    return result;
  }
}
