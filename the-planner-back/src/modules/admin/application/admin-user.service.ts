import { Injectable } from '@nestjs/common';
import { conflict, forbidden } from '../../../shared/domain/errors.js';
import type { Role } from '../../roles/domain/role.js';
import type { User } from '../../users/domain/user.js';
import { UsersService } from '../../users/application/users.service.js';
import type {
  CreateAdminUserInput,
  UpdateAdminUserInput,
} from './admin.types.js';
import { requirePlatformPermission } from './collaborators/admin-scope.js';
import { AdminRoleAssignmentService } from './collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from './collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from './collaborators/admin-workspace-assignment.service.js';

/**
 * Admin user commands. Role, tenant and workspace assignment policies stay in
 * their focused collaborators; this service sequences them for create/update.
 */
@Injectable()
export class AdminUserService {
  constructor(
    private readonly users: UsersService,
    private readonly roles: AdminRoleAssignmentService,
    private readonly userTenants: AdminUserTenantService,
    private readonly assignments: AdminWorkspaceAssignmentService,
  ) {}

  async create(actor: User, input: CreateAdminUserInput): Promise<User> {
    if (!actor.isSuperadmin && input.managedWorkspaceIds !== undefined) {
      throw forbidden('Only super admins can assign managers to workspaces.');
    }

    const role = await this.roles.resolveAssignableRole(actor, input);
    const tenantId = this.roles.resolveTenantId(actor, role, input.tenantId);
    this.assertRoleMatchesTenant(role.tenantId, tenantId);

    let user = await this.users.create({
      email: input.email,
      displayName: input.displayName,
      password: input.password,
      roleId: role.id,
      globalRole: role.key,
      tenantId,
    });
    user = await this.userTenants.ensureManagerTenant(user, input.tenantName);

    return this.assignments.applyAssignments(actor, user, {
      workspaceIds: input.workspaceIds,
      workspaceAssignments: input.workspaceAssignments,
      managedWorkspaceIds: input.managedWorkspaceIds,
    });
  }

  async update(
    actor: User,
    id: string,
    input: UpdateAdminUserInput,
  ): Promise<User> {
    const target = await this.users.getById(id);
    this.assertCanUpdate(actor, target, input);
    this.assertCanChangeState(actor, id, input);

    const role = await this.roles.resolveAssignableRole(actor, input, target);
    const tenantId =
      input.tenantId !== undefined
        ? input.tenantId
        : (role.tenantId ?? undefined);
    this.assertRoleMatchesTenant(role.tenantId, tenantId);
    if (id === actor.id && actor.isSuperadmin && role.key !== 'superadmin') {
      throw conflict('You cannot change your own super admin role.');
    }

    await this.assertTenantMoveAllowed(target, role, tenantId);

    const previousTenantId = target.tenantId;
    let user = await this.users.update(id, {
      displayName: input.displayName,
      password: input.password,
      roleId: role.id,
      globalRole: role.key,
      tenantId,
      active: input.active,
    });
    user = await this.userTenants.ensureManagerTenant(user, input.tenantName);

    if (role.key !== 'manager') {
      await this.userTenants.clearManagerAssignments(user.id);
    }

    // ensureManagerTenant can adjust the tenant again for managers, so compare
    // against the effective tenant after the update rather than the input.
    if (user.tenantId !== previousTenantId) {
      await this.userTenants.reconcileTenantAccess(user);
    }

    return this.assignments.applyAssignments(actor, user, {
      workspaceIds: input.workspaceIds,
      workspaceAssignments: input.workspaceAssignments,
      managedWorkspaceIds: input.managedWorkspaceIds,
    });
  }

  private assertCanUpdate(
    actor: User,
    target: User,
    input: UpdateAdminUserInput,
  ): void {
    if (actor.isSuperadmin) {
      return;
    }
    if (!actor.tenantId) {
      throw forbidden('Your account is not attached to a tenant yet.');
    }
    if (target.tenantId !== actor.tenantId) {
      throw forbidden('You can only update users in your tenant.');
    }
    if (target.globalRole === 'superadmin' || target.globalRole === 'manager') {
      throw forbidden('You cannot update this account.');
    }
    if (input.tenantId !== undefined && input.tenantId !== actor.tenantId) {
      throw forbidden('You cannot move users to another tenant.');
    }
    if (input.managedWorkspaceIds !== undefined) {
      throw forbidden('Only super admins can assign managers to workspaces.');
    }
  }

  private assertCanChangeState(
    actor: User,
    targetId: string,
    input: UpdateAdminUserInput,
  ): void {
    if (targetId === actor.id && input.active === false) {
      throw conflict('You cannot disable your own account.');
    }
    if (input.active !== undefined) {
      requirePlatformPermission(actor, 'users:deactivate');
    }
  }

  private assertRoleMatchesTenant(
    roleTenantId: string | null,
    tenantId: string | null | undefined,
  ): void {
    if (roleTenantId && tenantId && roleTenantId !== tenantId) {
      throw conflict('That role belongs to a different tenant.');
    }
  }

  private async assertTenantMoveAllowed(
    target: User,
    role: Role,
    tenantId: string | null | undefined,
  ): Promise<void> {
    const plannedTenant = await this.userTenants.resolvePlannedTenant(
      target,
      role,
      tenantId,
    );
    if (plannedTenant.changes) {
      await this.userTenants.assertOwnedWorkspacesStayInTenant(
        target,
        plannedTenant.tenantId,
      );
    }
  }
}
