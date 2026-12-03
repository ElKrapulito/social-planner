import { Inject, Injectable } from '@nestjs/common';
import { RolesService } from '../../../roles/application/roles.service.js';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { AdminTenantRow } from '../admin.types.js';

@Injectable()
export class ListAdminTenantsUseCase {
  constructor(
    private readonly tenants: TenantsService,
    private readonly users: UsersService,
    private readonly roles: RolesService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(actor: User): Promise<AdminTenantRow[]> {
    const [allTenants, workspaces, users, roles] = await Promise.all([
      this.tenants.list(),
      this.registry.listWorkspaces(),
      this.users.list(),
      this.roles.listRoles(),
    ]);
    const tenants = actor.isSuperadmin
      ? allTenants
      : allTenants.filter((tenant) => tenant.id === actor.tenantId);
    return tenants.map((tenant) => ({
      tenant,
      workspaceCount: workspaces.filter(
        (workspace) => workspace.tenantId === tenant.id,
      ).length,
      roleCount: roles.filter((role) => role.tenantId === tenant.id).length,
      userCount: users.filter((user) => user.tenantId === tenant.id).length,
    }));
  }
}
