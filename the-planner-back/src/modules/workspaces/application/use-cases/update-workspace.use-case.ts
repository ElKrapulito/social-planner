import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import type { Workspace } from '../../domain/workspace.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import type { UpdateWorkspaceInput } from '../workspace.types.js';

@Injectable()
export class UpdateWorkspaceUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    input: UpdateWorkspaceInput,
  ): Promise<Workspace> {
    const context = await this.access.requirePermission(
      user,
      workspaceId,
      'workspace:manage',
    );
    if (input.name !== undefined) {
      context.workspace.rename(input.name);
    }
    if (input.description !== undefined) {
      context.workspace.setDescription(input.description);
    }
    await this.workspaces.save(context.workspace);
    return context.workspace;
  }
}
