import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../shared/domain/errors.js';
import type { Role } from '../../roles/domain/role.js';
import { RolesService } from '../../roles/application/roles.service.js';
import { TenantsService } from '../../tenants/application/tenants.service.js';
import type { User } from '../../users/domain/user.js';
import { UsersService } from '../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../domain/admin-registry.port.js';
import type { AdminTenantRow } from './admin.types.js';

/**
 * Admin role catalog reads/deletes and tenant read model. Role creation/update
 * and the permission catalog stay on RolesService.
 */
@Injectable()
export class AdminRoleTenantService {
  constructor(
    private readonly roles: RolesService,
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  listRoles(actor: User): Promise<Role[]> {
    return this.roles.listRolesFor(actor);
  }

  async deleteRole(actor: User, id: string): Promise<void> {
    const role = await this.roles.getRoleById(id);
    const users = await this.users.list();
    if (users.some((user) => user.roleId === role.id)) {
      throw conflict(
        'Move the users in this role to another role before deleting it.',
      );
    }
    await this.roles.deleteRole(actor, id);
  }

  async listTenants(actor: User): Promise<AdminTenantRow[]> {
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
