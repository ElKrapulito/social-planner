import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import type { Role } from '../../../roles/domain/role.js';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';

/**
 * Tenant transitions for admin user writes. Managers always own a tenant, so
 * this collaborator keeps the create, update and reconciliation paths using
 * the same rules.
 */
@Injectable()
export class AdminUserTenantService {
  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async ensureManagerTenant(user: User, tenantName?: string): Promise<User> {
    if (user.globalRole !== 'manager') {
      return user;
    }
    let tenant = await this.tenants.getForOwner(user.id);
    if (!tenant && user.tenantId) {
      const candidate = await this.tenants.getById(user.tenantId);
      if (candidate.ownerId === user.id) {
        tenant = candidate;
      }
    }
    tenant ??= await this.tenants.ensureForOwner(
      user.id,
      tenantName ?? `${user.displayName} tenant`,
    );
    if (user.tenantId !== tenant.id) {
      return this.users.update(user.id, { tenantId: tenant.id });
    }
    return user;
  }

  /**
   * Works out the tenant the update will actually leave the user in. Managers
   * are always attached to their own tenant by ensureManagerTenant, so their
   * requested tenant is not necessarily the final one.
   */
  async resolvePlannedTenant(
    target: User,
    role: Role,
    requestedTenantId: string | null | undefined,
  ): Promise<{ tenantId: string | null | undefined; changes: boolean }> {
    if (role.key === 'manager') {
      const ownTenant = await this.tenants.getForOwner(target.id);
      if (ownTenant) {
        return {
          tenantId: ownTenant.id,
          changes: ownTenant.id !== target.tenantId,
        };
      }
      // ensureManagerTenant creates a brand-new tenant, so this is a move.
      return { tenantId: undefined, changes: true };
    }

    const tenantId =
      role.tenantId ??
      (requestedTenantId !== undefined ? requestedTenantId : target.tenantId);
    return { tenantId, changes: tenantId !== target.tenantId };
  }

  /**
   * Ownership transfer is not implemented. Moving a user who owns a workspace
   * tied to another tenant would silently orphan that workspace, so block it.
   * Tenant-less platform workspaces can stay with the owner.
   */
  async assertOwnedWorkspacesStayInTenant(
    user: User,
    tenantId: string | null | undefined,
  ): Promise<void> {
    const workspaces = await this.registry.listWorkspaces();
    const blocking = workspaces.find(
      (workspace) =>
        workspace.ownerId === user.id &&
        workspace.tenantId !== null &&
        (tenantId === undefined || workspace.tenantId !== tenantId),
    );
    if (blocking) {
      throw conflict(
        `Transfer ownership of "${blocking.name}" before moving ${user.displayName} to another tenant.`,
      );
    }
  }

  /**
   * Clears access that would cross the new tenant boundary: memberships and
   * explicit manager ids in workspaces owned by another tenant. Tenant-less
   * platform workspaces are intentionally kept. An explicit
   * managedWorkspaceIds in the same update runs afterwards and can re-add an
   * intentional cross-tenant manager assignment.
   */
  async reconcileTenantAccess(user: User): Promise<void> {
    const workspaces = await this.registry.listWorkspaces();
    for (const workspace of workspaces) {
      if (
        workspace.tenantId === null ||
        workspace.tenantId === user.tenantId ||
        workspace.ownerId === user.id
      ) {
        continue;
      }

      let changed = false;
      if (workspace.membershipFor(user.id)) {
        workspace.removeMember(user.id);
        changed = true;
      }
      if (workspace.managerIds.includes(user.id)) {
        workspace.removeManager(user.id);
        changed = true;
      }
      if (changed) {
        await this.registry.saveWorkspace(workspace);
      }
    }
  }

  async clearManagerAssignments(userId: string): Promise<void> {
    const workspaces = await this.registry.listWorkspaces();
    for (const workspace of workspaces) {
      if (workspace.managerIds.includes(userId)) {
        workspace.removeManager(userId);
        await this.registry.saveWorkspace(workspace);
      }
    }
  }
}
