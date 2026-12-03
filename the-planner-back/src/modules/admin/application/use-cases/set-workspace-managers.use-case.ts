import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
} from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { SetWorkspaceManagersInput } from '../admin.types.js';
import {
  assertWorkspaceAccess,
  requirePlatformPermission,
} from '../collaborators/admin-scope.js';

@Injectable()
export class SetWorkspaceManagersUseCase {
  constructor(
    private readonly users: UsersService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(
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
}
