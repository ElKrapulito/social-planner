import { Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import { isTenantManager } from '../workspace-member-access.js';
import type { ManagerSource, ManagerView } from '../workspace.types.js';

@Injectable()
export class ListWorkspaceManagersUseCase {
  constructor(
    private readonly access: WorkspaceAccessService,
    private readonly users: UsersService,
  ) {}

  async execute(user: User, workspaceId: string): Promise<ManagerView[]> {
    const { workspace } = await this.access.requireMembership(
      user,
      workspaceId,
    );
    const users = await this.users.list();
    const usersById = new Map(
      users.map((candidate) => [candidate.id, candidate]),
    );
    const managers: ManagerView[] = [];
    const seen = new Set<string>();

    const add = (candidate: User | undefined, source: ManagerSource): void => {
      if (!candidate || seen.has(candidate.id)) {
        return;
      }
      seen.add(candidate.id);
      managers.push({
        user: candidate,
        source,
        isOwner: workspace.ownerId === candidate.id,
        isTenantManager: isTenantManager(candidate, workspace),
      });
    };

    add(usersById.get(workspace.ownerId), 'owner');
    for (const managerId of workspace.managerIds) {
      add(usersById.get(managerId), 'assigned');
    }
    if (workspace.tenantId !== null) {
      const tenantManagers = users
        .filter(
          (candidate) =>
            candidate.isManager && candidate.tenantId === workspace.tenantId,
        )
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
      for (const manager of tenantManagers) {
        add(manager, 'tenant');
      }
    }

    return managers;
  }
}
