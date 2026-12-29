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
    let member = target;
    const workspaceTenantId = context.workspace.tenantId;
    if (workspaceTenantId !== null) {
      // Membership follows the workspace tenant, not the actor's tenant: a
      // manager may administer a workspace from another tenant, but the
      // people they add must still belong to the workspace tenant.
      if (target.tenantId !== null && target.tenantId !== workspaceTenantId) {
        throw forbidden('That account belongs to another tenant.');
      }
      if (target.tenantId === null) {
        member = await this.users.update(target.id, {
          tenantId: workspaceTenantId,
        });
      }
    } else if (
      user.tenantId &&
      target.tenantId &&
      target.tenantId !== user.tenantId
    ) {
      // Tenant-less platform workspaces are the legacy escape hatch; keep the
      // historical actor-based check there.
      throw forbidden('That account belongs to another tenant.');
    }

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
