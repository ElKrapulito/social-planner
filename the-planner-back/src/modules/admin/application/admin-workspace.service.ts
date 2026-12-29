import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
} from '../../../shared/domain/errors.js';
import { TenantsService } from '../../tenants/application/tenants.service.js';
import type { User } from '../../users/domain/user.js';
import { UsersService } from '../../users/application/users.service.js';
import { CreateWorkspaceForOwnerUseCase } from '../../workspaces/application/use-cases/create-workspace-for-owner.use-case.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../domain/admin-registry.port.js';
import type {
  CreateAdminWorkspaceInput,
  CreatedAdminWorkspace,
  SetWorkspaceManagersInput,
} from './admin.types.js';
import {
  assertWorkspaceAccess,
  requirePlatformPermission,
} from './collaborators/admin-scope.js';

/**
 * Admin workspace commands: creation through the shared owner-workspace policy
 * and explicit manager assignment.
 */
@Injectable()
export class AdminWorkspaceService {
  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    private readonly createForOwner: CreateWorkspaceForOwnerUseCase,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async create(
    actor: User,
    input: CreateAdminWorkspaceInput,
  ): Promise<CreatedAdminWorkspace> {
    let ownerId = actor.id;
    let tenantId = actor.tenantId;

    if (actor.isSuperadmin) {
      const owner = input.ownerEmail
        ? await this.users.findByEmail(input.ownerEmail)
        : actor;
      if (!owner) {
        throw notFound('User with that email');
      }
      ownerId = owner.id;
      tenantId = input.tenantId !== undefined ? input.tenantId : owner.tenantId;
    } else if (!tenantId) {
      throw forbidden('Create a tenant before adding workspaces.');
    }

    if (actor.isSuperadmin && ownerId !== actor.id) {
      tenantId = await this.ensureOwnerTenant(ownerId, tenantId);
    }

    const result = await this.createForOwner.execute(
      ownerId,
      { name: input.name, description: input.description },
      tenantId,
    );
    return {
      id: result.workspace.id,
      name: result.workspace.name,
      slug: result.workspace.slug,
      owner: result.workspace.ownerId,
    };
  }

  async setManagers(
    actor: User,
    workspaceId: string,
    input: SetWorkspaceManagersInput,
  ): Promise<{ ok: true }> {
    requirePlatformPermission(actor, 'workspaces:assign-managers');

    const workspace = await this.registry.findWorkspace(workspaceId);
    if (!workspace) {
      throw notFound('Workspace');
    }
    assertWorkspaceAccess(actor, workspace);

    const desired = new Set(
      input.managerIds.filter((managerId) => managerId !== workspace.ownerId),
    );
    const managers = await Promise.all(
      [...desired].map((managerId) => this.users.getById(managerId)),
    );
    for (const manager of managers) {
      if (!manager.isManager) {
        throw conflict(
          `${manager.displayName} does not have the manager role.`,
        );
      }
      if (!actor.isSuperadmin && manager.tenantId !== actor.tenantId) {
        throw forbidden('Managers must belong to your tenant.');
      }
    }

    let changed = false;
    for (const managerId of [...workspace.managerIds]) {
      if (!desired.has(managerId)) {
        workspace.removeManager(managerId);
        changed = true;
      }
    }
    for (const managerId of desired) {
      if (!workspace.managerIds.includes(managerId)) {
        workspace.addManager(managerId);
        changed = true;
      }
    }

    if (changed) {
      await this.registry.saveWorkspace(workspace);
    }
    return { ok: true };
  }

  /**
   * A manager owner must own a tenant. Reuse it when present, otherwise
   * provision one and attach the owner before the workspace is created.
   */
  private async ensureOwnerTenant(
    ownerId: string,
    tenantId: string | null,
  ): Promise<string | null> {
    const owner = await this.users.getById(ownerId);
    if (owner.globalRole !== 'manager' || owner.tenantId) {
      return tenantId;
    }
    const tenant = await this.tenants.ensureForOwner(
      owner.id,
      `${owner.displayName} tenant`,
    );
    await this.users.update(owner.id, { tenantId: tenant.id });
    return tenant.id;
  }
}
