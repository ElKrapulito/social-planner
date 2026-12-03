import { Inject, Injectable } from '@nestjs/common';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { AdminWorkspaceRow } from '../admin.types.js';
import { scopedWorkspacesFrom } from '../collaborators/admin-scope.js';

@Injectable()
export class ListAdminWorkspacesUseCase {
  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(actor: User): Promise<AdminWorkspaceRow[]> {
    const [allWorkspaces, users, tenants] = await Promise.all([
      this.registry.listWorkspaces(),
      this.users.list(),
      this.tenants.list(),
    ]);
    const workspaces = scopedWorkspacesFrom(actor, allWorkspaces);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));

    return Promise.all(
      workspaces.map(async (workspace) => {
        const owner = usersById.get(workspace.ownerId);
        const tenantManagerIds =
          workspace.tenantId === null
            ? []
            : users
                .filter(
                  (user) =>
                    user.isManager && user.tenantId === workspace.tenantId,
                )
                .map((user) => user.id);
        const effectiveManagerIds = [
          ...new Set([
            workspace.ownerId,
            ...workspace.managerIds,
            ...tenantManagerIds,
          ]),
        ];
        const [postCount, groups] = await Promise.all([
          this.registry.countPosts(workspace.id),
          this.registry.listPermissionGroups(workspace.id),
        ]);
        return {
          workspace,
          tenantName: workspace.tenantId
            ? (tenantsById.get(workspace.tenantId)?.name ?? null)
            : null,
          owner: owner ?? null,
          memberCount: workspace.memberships.length,
          managerCount: effectiveManagerIds.length,
          managerIds: workspace.managerIds,
          postCount,
          groups: groups.map((group) => ({
            id: group.id,
            name: group.name,
            system: group.system,
            permissions: group.permissions,
          })),
        };
      }),
    );
  }
}
