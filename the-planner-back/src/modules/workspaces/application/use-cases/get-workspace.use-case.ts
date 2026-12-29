import { Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { WorkspaceListItem } from '../workspace.types.js';

@Injectable()
export class GetWorkspaceUseCase {
  constructor(private readonly access: WorkspaceAccessService) {}

  async execute(user: User, workspaceId: string): Promise<WorkspaceListItem> {
    const context = await this.access.getContext(user, workspaceId);
    return {
      workspace: context.workspace,
      group: context.group,
      permissions: context.permissions,
      isSuperadmin: context.isSuperadmin,
      isManager: context.isManager,
    };
  }
}
