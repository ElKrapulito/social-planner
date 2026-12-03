import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../../../../shared/domain/errors.js';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { AdminWorkspaceDetail } from '../admin.types.js';
import { assertWorkspaceAccess } from '../collaborators/admin-scope.js';

@Injectable()
export class GetAdminWorkspaceUseCase {
  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(actor: User, id: string): Promise<AdminWorkspaceDetail> {
    const workspace = await this.registry.findWorkspace(id);
    if (!workspace) {
      throw notFound('Workspace');
    }
    assertWorkspaceAccess(actor, workspace);

    const [groups, accounts, users, tenants, postCount] = await Promise.all([
      this.registry.listPermissionGroups(id),
      this.registry.listSocialAccounts(id),
      this.users.list(),
      this.tenants.list(),
      this.registry.countPosts(id),
    ]);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
    const groupNames = new Map(groups.map((group) => [group.id, group.name]));
    const owner = usersById.get(workspace.ownerId);

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        ownerId: workspace.ownerId,
        tenantId: workspace.tenantId,
        createdAt: workspace.createdAt,
      },
      owner: owner ?? null,
      tenant: workspace.tenantId
        ? (tenantsById.get(workspace.tenantId) ?? null)
        : null,
      members: workspace.memberships.map((membership) => ({
        user: usersById.get(membership.userId) ?? null,
        groupId: membership.groupId,
        groupName: groupNames.get(membership.groupId) ?? null,
        addedAt: membership.addedAt,
        isOwner: workspace.ownerId === membership.userId,
      })),
      managers: workspace.managerIds
        .map((managerId) => usersById.get(managerId))
        .filter((manager): manager is User => Boolean(manager)),
      managerIds: workspace.managerIds,
      groups,
      accounts,
      postCount,
    };
  }
}
