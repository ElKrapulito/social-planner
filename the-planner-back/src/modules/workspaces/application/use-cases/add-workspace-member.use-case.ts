import { Inject, Injectable } from '@nestjs/common';
import {
  conflict,
  forbidden,
  notFound,
} from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../domain/workspace.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import { memberAccess } from '../workspace-member-access.js';
import type { MemberView } from '../workspace.types.js';

export interface AddWorkspaceMemberInput {
  email: string;
  groupId: string;
}

@Injectable()
export class AddWorkspaceMemberUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly users: UsersService,
  ) {}

  async execute(
    user: User,
    workspaceId: string,
    input: AddWorkspaceMemberInput,
  ): Promise<MemberView> {
    const context = await this.access.requirePermission(
      user,
      workspaceId,
      'members:manage',
    );
    const target = await this.users.findByEmail(input.email);
    if (!target) {
      throw notFound('User with that email');
    }
    if (!target.active) {
      throw conflict('That account is disabled.');
    }
    if (
      user.isManager &&
      (target.globalRole === 'manager' || target.globalRole === 'superadmin')
    ) {
      throw forbidden(
        'Managers cannot add another manager or super admin to a workspace.',
      );
    }
    if (user.tenantId && target.tenantId && target.tenantId !== user.tenantId) {
      throw forbidden('That account belongs to another tenant.');
    }
    const member =
      user.isManager && user.tenantId && !target.tenantId
        ? await this.users.update(target.id, { tenantId: user.tenantId })
        : target;

    const group = await this.groups.findById(input.groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }

    context.workspace.addMember(member.id, group.id, user.id);
    await this.workspaces.save(context.workspace);

    return {
      user: member,
      groupId: group.id,
      groupName: group.name,
      ...memberAccess(member, context.workspace, group),
      addedAt: new Date(),
      isOwner: false,
    };
  }
}
