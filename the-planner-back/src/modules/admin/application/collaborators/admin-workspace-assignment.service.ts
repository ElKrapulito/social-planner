import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
} from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { WorkspaceAssignmentInput } from '../admin.types.js';
import {
  requirePlatformPermission,
  scopedWorkspacesFrom,
} from './admin-scope.js';

export interface AdminWorkspaceAssignmentsInput {
  workspaceIds?: string[];
  workspaceAssignments?: WorkspaceAssignmentInput[];
  managedWorkspaceIds?: string[];
}

/**
 * Worker and manager workspace assignments used by the admin user create and
 * update use cases. Focused on assignment policy, not the whole admin surface.
 */
@Injectable()
export class AdminWorkspaceAssignmentService {
  constructor(
    private readonly users: UsersService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async applyAssignments(
    actor: User,
    user: User,
    input: AdminWorkspaceAssignmentsInput,
  ): Promise<User> {
    let assigned = user;
    if (
      user.globalRole !== 'manager' &&
      user.globalRole !== 'superadmin' &&
      (input.workspaceIds !== undefined ||
        input.workspaceAssignments !== undefined)
    ) {
      assigned = await this.assignWorkerWorkspaces(actor, user, {
        workspaceIds: input.workspaceIds,
        workspaceAssignments: input.workspaceAssignments,
      });
    }
    if (
      user.globalRole === 'manager' &&
      input.managedWorkspaceIds !== undefined
    ) {
      await this.assignManagerWorkspaces(
        actor,
        user,
        input.managedWorkspaceIds,
      );
    }
    return assigned;
  }

  private async assignWorkerWorkspaces(
    actor: User,
    worker: User,
    input: {
      workspaceIds?: string[];
      workspaceAssignments?: WorkspaceAssignmentInput[];
    },
  ): Promise<User> {
    requirePlatformPermission(actor, 'workspace-members:assign');
    if (worker.globalRole === 'manager' || worker.globalRole === 'superadmin') {
      throw conflict(
        'Managers and super admins do not need worker workspace assignments.',
      );
    }

    if (!actor.isSuperadmin) {
      if (!actor.tenantId) {
        throw forbidden('Your account is not attached to a tenant.');
      }
      if (worker.tenantId && worker.tenantId !== actor.tenantId) {
        throw forbidden('That worker belongs to another tenant.');
      }
    }

    const scoped = scopedWorkspacesFrom(
      actor,
      await this.registry.listWorkspaces(),
    );
    const scopedById = new Map(
      scoped.map((workspace) => [workspace.id, workspace]),
    );
    const desired = new Map<string, string>();

    if (input.workspaceAssignments !== undefined) {
      for (const assignment of input.workspaceAssignments) {
        if (!scopedById.has(assignment.workspaceId)) {
          throw forbidden(
            'You can only assign workers to workspaces you manage.',
          );
        }
        if (desired.has(assignment.workspaceId)) {
          throw conflict(
            'Each workspace can only be assigned one permission group.',
          );
        }
        const group = await this.registry.findPermissionGroup(
          assignment.groupId,
        );
        if (!group) {
          throw notFound('Permission group');
        }
        if (group.workspaceId !== assignment.workspaceId) {
          throw conflict(
            `Permission group "${group.name}" does not belong to the selected workspace.`,
          );
        }
        desired.set(assignment.workspaceId, group.id);
      }
    } else {
      for (const workspaceId of input.workspaceIds ?? []) {
        if (!scopedById.has(workspaceId)) {
          throw forbidden(
            'You can only assign workers to workspaces you manage.',
          );
        }
        if (desired.has(workspaceId)) {
          continue;
        }
        const groups = await this.registry.listPermissionGroups(workspaceId);
        const viewers = groups.find(
          (group) => group.name.toLowerCase() === 'viewers',
        );
        if (!viewers) {
          const workspace = scopedById.get(workspaceId)!;
          throw conflict(
            `Workspace "${workspace.name}" has no Viewers group. Choose a permission group explicitly.`,
          );
        }
        desired.set(workspaceId, viewers.id);
      }
    }

    const selectedWorkspaces = [...desired.keys()].map((workspaceId) =>
      scopedById.get(workspaceId)!,
    );
    const selectedTenantIds = new Set(
      selectedWorkspaces
        .map((workspace) => workspace.tenantId)
        .filter((tenantId): tenantId is string => tenantId !== null),
    );
    if (selectedTenantIds.size > 1) {
      throw conflict(
        'Select workspaces from a single tenant before assigning them.',
      );
    }
    const selectedTenantId = selectedTenantIds.values().next().value ?? null;
    const effectiveTenantId =
      worker.tenantId ??
      (actor.isSuperadmin ? selectedTenantId : actor.tenantId);

    if (effectiveTenantId !== null) {
      for (const workspace of selectedWorkspaces) {
        if (
          workspace.tenantId !== null &&
          workspace.tenantId !== effectiveTenantId
        ) {
          throw forbidden(
            'Workers can only be assigned to workspaces in their tenant.',
          );
        }
      }
    }

    if (worker.tenantId === null && effectiveTenantId !== null) {
      worker = await this.users.update(worker.id, {
        tenantId: effectiveTenantId,
      });
    }

    for (const workspace of scoped) {
      const membership = workspace.membershipFor(worker.id);
      const groupId = desired.get(workspace.id);

      if (groupId === undefined) {
        if (membership) {
          requirePlatformPermission(actor, 'workspace-members:remove');
          workspace.removeMember(worker.id);
          await this.registry.saveWorkspace(workspace);
        }
        continue;
      }

      if (!membership) {
        workspace.addMember(worker.id, groupId, actor.id);
        await this.registry.saveWorkspace(workspace);
      } else if (membership.groupId !== groupId) {
        workspace.setMemberGroup(worker.id, groupId);
        await this.registry.saveWorkspace(workspace);
      }
    }

    return worker;
  }

  private async assignManagerWorkspaces(
    actor: User,
    manager: User,
    workspaceIds: string[],
  ): Promise<void> {
    if (!actor.isSuperadmin) {
      throw forbidden('Only super admins can assign managers to workspaces.');
    }
    if (!manager.isManager) {
      throw conflict('Only users with the manager role can manage workspaces.');
    }

    const workspaces = await this.registry.listWorkspaces();
    const byId = new Map(
      workspaces.map((workspace) => [workspace.id, workspace]),
    );
    const desired = new Set(workspaceIds);

    for (const workspaceId of desired) {
      if (!byId.has(workspaceId)) {
        throw notFound('Workspace');
      }
    }

    for (const workspace of workspaces) {
      if (workspace.ownerId === manager.id) {
        continue;
      }
      const hasAccess = workspace.managerIds.includes(manager.id);
      const wantsAccess = desired.has(workspace.id);
      if (wantsAccess && !hasAccess) {
        workspace.addManager(manager.id);
        await this.registry.saveWorkspace(workspace);
      } else if (!wantsAccess && hasAccess) {
        workspace.removeManager(manager.id);
        await this.registry.saveWorkspace(workspace);
      }
    }
  }
}
