import { Inject, Injectable } from '@nestjs/common';
import { forbidden, notFound } from '../../../shared/domain/errors.js';
import type { User } from '../../users/domain/user.js';
import { ALL_PERMISSIONS, type Permission } from '../domain/permission.js';
import type { PermissionGroup } from '../domain/permission-group.js';
import { PERMISSION_GROUP_REPOSITORY, type PermissionGroupRepositoryPort } from '../domain/permission-group.repository.port.js';
import { WORKSPACE_REPOSITORY, type WorkspaceRepositoryPort } from '../domain/workspace.repository.port.js';
import type { Membership, Workspace } from '../domain/workspace.js';

export interface WorkspaceContext {
  workspace: Workspace;
  membership: Membership | null;
  group: PermissionGroup | null;
  permissions: Permission[];
  isSuperadmin: boolean;
}

/**
 * Single place where workspace membership and effective permissions are
 * resolved. Every workspace-scoped use case goes through this port.
 */
@Injectable()
export class WorkspaceAccessService {
  constructor(
    @Inject(WORKSPACE_REPOSITORY) private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY) private readonly groups: PermissionGroupRepositoryPort,
  ) {}

  async getContext(user: User, workspaceId: string): Promise<WorkspaceContext> {
    const workspace = await this.workspaces.findById(workspaceId);
    if (!workspace) {
      throw notFound('Workspace');
    }

    if (user.isSuperadmin) {
      return {
        workspace,
        membership: workspace.membershipFor(user.id),
        group: null,
        permissions: [...ALL_PERMISSIONS],
        isSuperadmin: true,
      };
    }

    const membership = workspace.membershipFor(user.id);
    if (!membership) {
      throw forbidden('You are not a member of this workspace.');
    }

    const group = await this.groups.findById(membership.groupId);
    if (!group) {
      throw forbidden('Your permission group is no longer available.');
    }

    return {
      workspace,
      membership,
      group,
      permissions: group.permissions,
      isSuperadmin: false,
    };
  }

  async requirePermission(
    user: User,
    workspaceId: string,
    permission: Permission,
  ): Promise<WorkspaceContext> {
    const context = await this.getContext(user, workspaceId);
    if (!context.permissions.includes(permission)) {
      throw forbidden(`Your permission group does not include "${permission}".`);
    }
    return context;
  }

  async requireMembership(user: User, workspaceId: string): Promise<WorkspaceContext> {
    return this.getContext(user, workspaceId);
  }
}
