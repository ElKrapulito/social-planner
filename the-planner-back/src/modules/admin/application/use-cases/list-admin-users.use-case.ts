import { Inject, Injectable } from '@nestjs/common';
import { RolesService } from '../../../roles/application/roles.service.js';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { AdminUserRow } from '../admin.types.js';
import { scopedWorkspacesFrom } from '../collaborators/admin-scope.js';

@Injectable()
export class ListAdminUsersUseCase {
  constructor(
    private readonly users: UsersService,
    private readonly roles: RolesService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(actor: User, search?: string): Promise<AdminUserRow[]> {
    const [users, allWorkspaces, roles, tenants] = await Promise.all([
      this.users.list(search),
      this.registry.listWorkspaces(),
      this.roles.listRoles(),
      this.tenants.list(),
    ]);
    const workspaces = scopedWorkspacesFrom(actor, allWorkspaces);
    const rolesById = new Map(roles.map((role) => [role.id, role]));
    const rolesByScope = new Map(
      roles.map((role) => [`${role.tenantId ?? 'global'}:${role.key}`, role]),
    );
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
    const groupsByWorkspace = new Map(
      await Promise.all(
        workspaces.map(
          async (workspace) =>
            [
              workspace.id,
              await this.registry.listPermissionGroups(workspace.id),
            ] as const,
        ),
      ),
    );
    const groupNames = new Map(
      [...groupsByWorkspace.values()]
        .flat()
        .map((group) => [group.id, group.name]),
    );

    return users
      .filter(
        (user) =>
          actor.isSuperadmin ||
          (actor.tenantId !== null && user.tenantId === actor.tenantId),
      )
      .map((user) => {
        const workspaceMemberships = workspaces.flatMap((workspace) => {
          const membership = workspace.membershipFor(user.id);
          return membership
            ? [
                {
                  workspaceId: workspace.id,
                  groupId: membership.groupId,
                  groupName: groupNames.get(membership.groupId) ?? null,
                },
              ]
            : [];
        });
        const managedWorkspaceIds = workspaces
          .filter((workspace) => workspace.managerIds.includes(user.id))
          .map((workspace) => workspace.id);
        const managerWorkspaceIds =
          user.globalRole === 'manager'
            ? workspaces
                .filter(
                  (workspace) =>
                    workspace.ownerId === user.id ||
                    workspace.managerIds.includes(user.id) ||
                    (user.tenantId !== null &&
                      workspace.tenantId === user.tenantId) ||
                    workspace.membershipFor(user.id) !== null,
                )
                .map((workspace) => workspace.id)
            : [];
        const role =
          rolesById.get(user.roleId ?? '') ??
          rolesByScope.get(`${user.tenantId ?? 'global'}:${user.globalRole}`) ??
          rolesByScope.get(`global:${user.globalRole}`);
        return {
          user,
          roleName: role?.name ?? user.globalRole,
          tenantName: user.tenantId
            ? (tenantsById.get(user.tenantId)?.name ?? null)
            : null,
          workspaceCount:
            user.globalRole === 'manager'
              ? managerWorkspaceIds.length
              : workspaceMemberships.length,
          workspaceIds: workspaceMemberships.map(
            (membership) => membership.workspaceId,
          ),
          workspaceMemberships,
          managedWorkspaceIds,
        };
      });
  }
}
