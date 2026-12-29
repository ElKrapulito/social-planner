import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../domain/permission-group.repository.port.js';
import { WorkspaceAccessService } from '../workspace-access.service.js';
import { memberAccess } from '../workspace-member-access.js';
import type { MemberView } from '../workspace.types.js';

@Injectable()
export class ListWorkspaceMembersUseCase {
  constructor(
    private readonly access: WorkspaceAccessService,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    private readonly users: UsersService,
  ) {}

  async execute(user: User, workspaceId: string): Promise<MemberView[]> {
    const { workspace } = await this.access.requireMembership(
      user,
      workspaceId,
    );
    const groups = await this.groups.findByWorkspace(workspaceId);
    const groupsById = new Map(groups.map((group) => [group.id, group]));
    const members: MemberView[] = [];

    for (const membership of workspace.memberships) {
      const member = await this.users.getById(membership.userId);
      const group = groupsById.get(membership.groupId) ?? null;
      members.push({
        user: member,
        groupId: membership.groupId,
        groupName: group?.name ?? null,
        ...memberAccess(member, workspace, group),
        addedAt: membership.addedAt,
        isOwner: workspace.ownerId === member.id,
      });
    }

    return members.sort(
      (a, b) =>
        Number(b.isOwner) - Number(a.isOwner) ||
        a.user.displayName.localeCompare(b.user.displayName),
    );
  }
}
