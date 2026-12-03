import { Injectable } from '@nestjs/common';
import { conflict, forbidden } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import type { CreateAdminUserInput } from '../admin.types.js';
import { AdminRoleAssignmentService } from '../collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from '../collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from '../collaborators/admin-workspace-assignment.service.js';

@Injectable()
export class CreateAdminUserUseCase {
  constructor(
    private readonly users: UsersService,
    private readonly roles: AdminRoleAssignmentService,
    private readonly userTenants: AdminUserTenantService,
    private readonly assignments: AdminWorkspaceAssignmentService,
  ) {}

  async execute(actor: User, input: CreateAdminUserInput): Promise<User> {
    if (!actor.isSuperadmin && input.managedWorkspaceIds !== undefined) {
      throw forbidden('Only super admins can assign managers to workspaces.');
    }

    const role = await this.roles.resolveAssignableRole(actor, input);
    const tenantId = this.roles.resolveTenantId(actor, role, input.tenantId);
    if (role.tenantId && tenantId && role.tenantId !== tenantId) {
      throw conflict('That role belongs to a different tenant.');
    }

    let user = await this.users.create({
      email: input.email,
      displayName: input.displayName,
      password: input.password,
      roleId: role.id,
      globalRole: role.key,
      tenantId,
    });
    user = await this.userTenants.ensureManagerTenant(user, input.tenantName);

    user = await this.assignments.applyAssignments(actor, user, {
      workspaceIds: input.workspaceIds,
      workspaceAssignments: input.workspaceAssignments,
      managedWorkspaceIds: input.managedWorkspaceIds,
    });
    return user;
  }
}
