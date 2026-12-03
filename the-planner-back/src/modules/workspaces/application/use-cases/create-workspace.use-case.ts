import { Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { CreateWorkspaceForOwnerUseCase } from './create-workspace-for-owner.use-case.js';
import type {
  CreateWorkspaceInput,
  WorkspaceListItem,
} from '../workspace.types.js';

@Injectable()
export class CreateWorkspaceUseCase {
  constructor(
    private readonly createForOwner: CreateWorkspaceForOwnerUseCase,
  ) {}

  execute(user: User, input: CreateWorkspaceInput): Promise<WorkspaceListItem> {
    return this.createForOwner.execute(user.id, input, user.tenantId);
  }
}
