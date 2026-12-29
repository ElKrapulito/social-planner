import { Injectable } from '@nestjs/common';
import { forbidden, notFound } from '../../../../shared/domain/errors.js';
import type { Role } from '../../../roles/domain/role.js';
import { RolesService } from '../../../roles/application/roles.service.js';
import type { User } from '../../../users/domain/user.js';
import type { AssignableRoleInput } from '../admin.types.js';

/**
 * Resolves the role an admin is allowed to assign. Kept separate from the user
 * write use cases so both create and update share exactly one policy.
 */
@Injectable()
export class AdminRoleAssignmentService {
  constructor(private readonly roles: RolesService) {}

  async resolveAssignableRole(
    actor: User,
    input: AssignableRoleInput,
    fallback?: User,
  ): Promise<Role> {
    if (input.roleId) {
      return this.roles.assertRoleAssignable(actor, input.roleId);
    }

    if (input.globalRole === undefined) {
      if (fallback) {
        const current = await this.roles.getRoleForUser(
          fallback.roleId,
          fallback.globalRole,
          fallback.tenantId,
        );
        if (current) {
          return current;
        }
      } else {
        const worker = await this.roles.getRole('worker', null);
        if (worker) {
          return worker;
        }
      }
      throw notFound('Role');
    }

    if (!actor.isSuperadmin) {
      const key = input.globalRole;
      if (key === 'worker') {
        const worker = await this.roles.getRole('worker', null);
        if (!worker) {
          throw notFound('Worker role');
        }
        return worker;
      }
      const tenantRole = actor.tenantId
        ? await this.roles.getRole(key, actor.tenantId)
        : null;
      if (!tenantRole) {
        throw forbidden('You cannot assign that role.');
      }
      return tenantRole;
    }

    return this.roles.resolveRoleForAssignment(
      input.globalRole,
      input.tenantId ?? fallback?.tenantId ?? null,
    );
  }

  resolveTenantId(
    actor: User,
    role: Role,
    inputTenantId?: string | null,
  ): string | null {
    if (!actor.isSuperadmin) {
      if (!actor.tenantId) {
        throw forbidden('Your account is not attached to a tenant.');
      }
      return actor.tenantId;
    }
    if (role.tenantId) {
      return role.tenantId;
    }
    if (inputTenantId !== undefined) {
      return inputTenantId;
    }
    return null;
  }
}
