import { Injectable } from '@nestjs/common';
import { forbidden } from '../../../shared/domain/errors.js';
import { RolesService } from '../../roles/application/roles.service.js';
import type { Role } from '../../roles/domain/role.js';
import { TenantsService } from '../../tenants/application/tenants.service.js';
import { UsersService } from '../../users/application/users.service.js';
import type { User } from '../../users/domain/user.js';
import { AdminQueryService } from './admin-query.service.js';
import { AdminUserService } from './admin-user.service.js';
import type {
  TenantPeopleDirectory,
  WorkspaceAssignmentInput,
} from './admin.types.js';
import { requirePlatformPermission } from './collaborators/admin-scope.js';
import { AdminWorkspaceAssignmentService } from './collaborators/admin-workspace-assignment.service.js';

export interface CreateTenantUserInput {
  email: string;
  displayName: string;
  password: string;
  roleId?: string;
}

export interface UpdateTenantUserInput {
  displayName?: string;
  password?: string;
  roleId?: string;
  active?: boolean;
}

export interface AssignTenantWorkspacesInput {
  workspaceAssignments: WorkspaceAssignmentInput[];
}

/**
 * Tenant-facing people management used by the planner. It is a thin HTTP
 * orchestration layer over the existing admin services: directory reads reuse
 * `AdminQueryService`, writes reuse `AdminUserService`, and workspace
 * assignments reuse `AdminWorkspaceAssignmentService`, so tenant, role and
 * workspace policy stays in one place.
 */
@Injectable()
export class TenantPeopleService {
  constructor(
    private readonly query: AdminQueryService,
    private readonly roles: RolesService,
    private readonly tenants: TenantsService,
    private readonly userCommands: AdminUserService,
    private readonly assignments: AdminWorkspaceAssignmentService,
    private readonly users: UsersService,
  ) {}

  async getDirectory(actor: User): Promise<TenantPeopleDirectory> {
    requirePlatformPermission(actor, 'users:view');
    const tenantId = this.requireTenant(actor);

    const [tenant, roles, users, workspaces] = await Promise.all([
      this.tenants.getById(tenantId),
      this.roles.listAssignableRoles(actor),
      this.query.listUsers(actor),
      this.query.listWorkspaces(actor),
    ]);

    return {
      tenant,
      roles: roles.filter(
        (role) =>
          (role.tenantId === null || role.tenantId === tenantId) &&
          role.key !== 'manager' &&
          role.key !== 'superadmin',
      ),
      users,
      workspaces,
    };
  }

  async createUser(actor: User, input: CreateTenantUserInput): Promise<User> {
    requirePlatformPermission(actor, 'users:create');
    const tenantId = this.requireTenant(actor);
    await this.assertTenantRole(actor, tenantId, input.roleId);

    return this.userCommands.create(actor, {
      email: input.email,
      displayName: input.displayName,
      password: input.password,
      roleId: input.roleId,
      tenantId,
    });
  }

  async updateUser(
    actor: User,
    id: string,
    input: UpdateTenantUserInput,
  ): Promise<User> {
    requirePlatformPermission(actor, 'users:update');
    const tenantId = this.requireTenant(actor);
    if (input.active !== undefined) {
      requirePlatformPermission(actor, 'users:deactivate');
    }

    const target = await this.users.getById(id);
    this.assertManageableTarget(tenantId, target);
    await this.assertTenantRole(actor, tenantId, input.roleId);

    return this.userCommands.update(actor, id, {
      displayName: input.displayName,
      password: input.password,
      roleId: input.roleId,
      active: input.active,
      tenantId,
    });
  }

  async assignWorkspaces(
    actor: User,
    id: string,
    input: AssignTenantWorkspacesInput,
  ): Promise<User> {
    requirePlatformPermission(actor, 'workspace-members:assign');
    const tenantId = this.requireTenant(actor);

    const target = await this.users.getById(id);
    this.assertAssignableTarget(tenantId, target);

    return this.assignments.applyAssignments(actor, target, {
      workspaceAssignments: input.workspaceAssignments,
    });
  }

  private requireTenant(actor: User): string {
    if (!actor.active || !actor.tenantId) {
      throw forbidden(
        'Your account must be active and attached to a tenant to manage people.',
      );
    }
    return actor.tenantId;
  }

  /**
   * Tenant people management never creates or promotes managers/superadmins,
   * and never assigns a role owned by a different tenant. `assertRoleAssignable`
   * still owns the underlying role tenancy policy.
   */
  private async assertTenantRole(
    actor: User,
    tenantId: string,
    roleId?: string,
  ): Promise<void> {
    if (!roleId) {
      return;
    }
    const role = await this.roles.assertRoleAssignable(actor, roleId);
    this.assertNotPrivilegedRole(role);
    if (role.tenantId !== null && role.tenantId !== tenantId) {
      throw forbidden('You can only assign roles from your tenant.');
    }
  }

  private assertNotPrivilegedRole(role: Role): void {
    if (role.key === 'manager' || role.key === 'superadmin') {
      throw forbidden(
        'Managers and super admins cannot be created or assigned from tenant people management.',
      );
    }
  }

  private assertManageableTarget(tenantId: string, target: User): void {
    if (target.globalRole === 'manager' || target.globalRole === 'superadmin') {
      throw forbidden('Managers and super admins are read-only here.');
    }
    if (target.tenantId !== tenantId) {
      throw forbidden('You can only update users in your tenant.');
    }
  }

  private assertAssignableTarget(tenantId: string, target: User): void {
    if (target.globalRole === 'manager' || target.globalRole === 'superadmin') {
      throw forbidden('Managers and super admins are read-only here.');
    }
    if (target.tenantId !== tenantId) {
      throw forbidden('You can only manage users in your tenant.');
    }
  }
}
