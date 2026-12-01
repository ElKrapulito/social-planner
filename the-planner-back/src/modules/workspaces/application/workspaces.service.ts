import { Inject, Injectable } from '@nestjs/common';
import { conflict, forbidden, notFound } from '../../../shared/domain/errors.js';
import type { User } from '../../users/domain/user.js';
import { UsersService } from '../../users/application/users.service.js';
import { DEFAULT_GROUPS, PERMISSION_CATALOG, type Permission } from '../domain/permission.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../domain/permission-group.repository.port.js';
import { PermissionGroup } from '../domain/permission-group.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../domain/social-account.repository.port.js';
import { SocialAccount, type SocialPlatform } from '../domain/social-account.js';
import { WorkspaceAccessService } from './workspace-access.service.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../domain/workspace.repository.port.js';
import { Workspace, type WorkspaceProps } from '../domain/workspace.js';

export interface WorkspaceListItem {
  workspace: Workspace;
  group: PermissionGroup | null;
  permissions: Permission[];
  isSuperadmin: boolean;
}

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
}

export interface MemberView {
  user: ReturnType<User['toPublic']>;
  groupId: string;
  groupName: string | null;
  addedAt: Date;
  isOwner: boolean;
}

@Injectable()
export class WorkspacesService {
  constructor(
    @Inject(WORKSPACE_REPOSITORY) private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY) private readonly groups: PermissionGroupRepositoryPort,
    @Inject(SOCIAL_ACCOUNT_REPOSITORY) private readonly accounts: SocialAccountRepositoryPort,
    private readonly access: WorkspaceAccessService,
    private readonly users: UsersService,
  ) {}

  catalog() {
    return { permissions: PERMISSION_CATALOG };
  }

  async listForUser(user: User): Promise<WorkspaceListItem[]> {
    const workspaces = user.isSuperadmin
      ? await this.workspaces.findAll()
      : await this.workspaces.findForUser(user.id);

    const result: WorkspaceListItem[] = [];
    for (const workspace of workspaces) {
      if (user.isSuperadmin) {
        result.push({
          workspace,
          group: null,
          permissions: this.allPermissions(),
          isSuperadmin: true,
        });
        continue;
      }

      const membership = workspace.membershipFor(user.id);
      const group = membership ? await this.groups.findById(membership.groupId) : null;
      result.push({
        workspace,
        group,
        permissions: group?.permissions ?? [],
        isSuperadmin: false,
      });
    }
    return result;
  }

  async get(user: User, workspaceId: string) {
    const context = await this.access.getContext(user, workspaceId);
    return {
      workspace: context.workspace,
      group: context.group,
      permissions: context.permissions,
      isSuperadmin: context.isSuperadmin,
    };
  }

  async create(user: User, input: CreateWorkspaceInput): Promise<WorkspaceListItem> {
    return this.createForOwner(user.id, input);
  }

  async createForOwner(ownerId: string, input: CreateWorkspaceInput): Promise<WorkspaceListItem> {
    const owner = await this.users.getById(ownerId);
    const groups: PermissionGroup[] = [];
    for (const definition of DEFAULT_GROUPS) {
      const group = PermissionGroup.create({
        workspaceId: 'pending',
        name: definition.name,
        description: definition.description,
        permissions: definition.permissions,
        system: true,
      });
      groups.push(group);
    }
    const managers = groups.find((group) => group.name === 'Managers');
    if (!managers) {
      throw conflict('Default groups are misconfigured.');
    }

    const workspace = Workspace.create({
      name: input.name,
      description: input.description,
      ownerId,
      ownerGroupId: managers.id,
    });

    for (const group of groups) {
      group.workspaceId = workspace.id;
      await this.groups.save(group);
    }
    await this.workspaces.save(workspace);

    return {
      workspace,
      group: managers,
      permissions: [...managers.permissions],
      isSuperadmin: owner.isSuperadmin,
    };
  }

  async update(user: User, workspaceId: string, input: { name?: string; description?: string }) {
    const context = await this.access.requirePermission(user, workspaceId, 'workspace:manage');
    if (input.name !== undefined) {
      context.workspace.rename(input.name);
    }
    if (input.description !== undefined) {
      context.workspace.setDescription(input.description);
    }
    await this.workspaces.save(context.workspace);
    return context.workspace;
  }

  async listMembers(user: User, workspaceId: string): Promise<MemberView[]> {
    const { workspace } = await this.access.requireMembership(user, workspaceId);
    const groups = await this.groups.findByWorkspace(workspaceId);
    const groupNames = new Map(groups.map((group) => [group.id, group.name]));
    const members: MemberView[] = [];

    for (const membership of workspace.memberships) {
      const member = await this.users.getById(membership.userId);
      members.push({
        user: member.toPublic(),
        groupId: membership.groupId,
        groupName: groupNames.get(membership.groupId) ?? null,
        addedAt: membership.addedAt,
        isOwner: workspace.ownerId === member.id,
      });
    }

    return members.sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.user.displayName.localeCompare(b.user.displayName));
  }

  async addMember(
    user: User,
    workspaceId: string,
    input: { email: string; groupId: string },
  ): Promise<MemberView> {
    const context = await this.access.requirePermission(user, workspaceId, 'members:manage');
    const target = await this.users.findByEmail(input.email);
    if (!target) {
      throw notFound('User with that email');
    }
    if (!target.active) {
      throw conflict('That account is disabled.');
    }

    const group = await this.groups.findById(input.groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }

    context.workspace.addMember(target.id, group.id, user.id);
    await this.workspaces.save(context.workspace);

    return {
      user: target.toPublic(),
      groupId: group.id,
      groupName: group.name,
      addedAt: new Date(),
      isOwner: false,
    };
  }

  async setMemberGroup(
    user: User,
    workspaceId: string,
    memberId: string,
    groupId: string,
  ): Promise<void> {
    const context = await this.access.requirePermission(user, workspaceId, 'members:manage');
    if (memberId === context.workspace.ownerId) {
      throw conflict('The workspace owner must stay in the Managers group.');
    }

    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }

    context.workspace.setMemberGroup(memberId, groupId);
    await this.workspaces.save(context.workspace);
  }

  async removeMember(user: User, workspaceId: string, memberId: string): Promise<void> {
    const context = await this.access.requirePermission(user, workspaceId, 'members:manage');
    if (memberId === user.id) {
      throw conflict('You cannot remove yourself from the workspace.');
    }
    context.workspace.removeMember(memberId);
    await this.workspaces.save(context.workspace);
  }

  async listGroups(user: User, workspaceId: string) {
    await this.access.requireMembership(user, workspaceId);
    return this.groups.findByWorkspace(workspaceId);
  }

  async createGroup(
    user: User,
    workspaceId: string,
    input: { name: string; description?: string; permissions: string[] },
  ): Promise<PermissionGroup> {
    await this.access.requirePermission(user, workspaceId, 'roles:manage');
    const existing = await this.groups.findByWorkspace(workspaceId);
    if (existing.some((group) => group.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw conflict('A group with that name already exists in this workspace.');
    }

    const group = PermissionGroup.create({
      workspaceId,
      name: input.name,
      description: input.description,
      permissions: input.permissions,
    });
    await this.groups.save(group);
    return group;
  }

  async updateGroup(
    user: User,
    workspaceId: string,
    groupId: string,
    input: { name?: string; description?: string; permissions?: string[] },
  ): Promise<PermissionGroup> {
    await this.access.requirePermission(user, workspaceId, 'roles:manage');
    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }
    if (group.system && group.name === 'Managers') {
      throw forbidden('The Managers group is locked so the workspace cannot lose its admins.');
    }

    if (input.name !== undefined) {
      const groups = await this.groups.findByWorkspace(workspaceId);
      const duplicate = groups.some(
        (entry) =>
          entry.id !== group.id &&
          entry.name.toLowerCase() === input.name!.trim().toLowerCase(),
      );
      if (duplicate) {
        throw conflict('A group with that name already exists in this workspace.');
      }
      group.rename(input.name);
    }
    if (input.description !== undefined) {
      group.setDescription(input.description);
    }
    if (input.permissions !== undefined) {
      group.setPermissions(input.permissions);
    }
    await this.groups.save(group);
    return group;
  }

  async deleteGroup(user: User, workspaceId: string, groupId: string): Promise<void> {
    const context = await this.access.requirePermission(user, workspaceId, 'roles:manage');
    const group = await this.groups.findById(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw notFound('Permission group');
    }
    if (group.system) {
      throw conflict('Default groups cannot be deleted. Create a custom group instead.');
    }
    if (context.workspace.memberships.some((membership) => membership.groupId === groupId)) {
      throw conflict('Move the people in this group to another group before deleting it.');
    }

    await this.groups.delete(groupId);
  }

  async listAccounts(user: User, workspaceId: string) {
    await this.access.requireMembership(user, workspaceId);
    const accounts = await this.accounts.findByWorkspace(workspaceId);
    return accounts.map((account) => account.toPublic());
  }

  async createAccount(
    user: User,
    workspaceId: string,
    input: {
      platform: SocialPlatform;
      handle: string;
      displayName?: string;
      externalAccountId?: string;
      accessToken?: string;
    },
  ) {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const existing = await this.accounts.findByWorkspace(workspaceId);
    const normalized = input.handle.trim().replace(/^@/, '').toLowerCase();
    if (existing.some((account) => account.platform === input.platform && account.handle.toLowerCase() === normalized)) {
      throw conflict('That social account is already linked to this workspace.');
    }

    const account = SocialAccount.create({
      workspaceId,
      platform: input.platform,
      handle: input.handle,
      displayName: input.displayName,
      externalAccountId: input.externalAccountId,
      accessToken: input.accessToken,
      connectedBy: user.id,
    });
    await this.accounts.save(account);
    return account.toPublic();
  }

  async updateAccount(
    user: User,
    workspaceId: string,
    accountId: string,
    input: {
      handle?: string;
      displayName?: string;
      externalAccountId?: string | null;
      accessToken?: string | null;
    },
  ) {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const account = await this.accounts.findById(accountId);
    if (!account || account.workspaceId !== workspaceId) {
      throw notFound('Social account');
    }
    account.update(input);
    await this.accounts.save(account);
    return account.toPublic();
  }

  async deleteAccount(user: User, workspaceId: string, accountId: string): Promise<void> {
    await this.access.requirePermission(user, workspaceId, 'social:manage');
    const account = await this.accounts.findById(accountId);
    if (!account || account.workspaceId !== workspaceId) {
      throw notFound('Social account');
    }
    await this.accounts.delete(accountId);
  }

  async adminSummary(workspace: WorkspaceProps) {
    const groups = await this.groups.findByWorkspace(workspace.id);
    const accounts = await this.accounts.findByWorkspace(workspace.id);
    return {
      memberCount: workspace.memberships.length,
      groupCount: groups.length,
      accountCount: accounts.length,
    };
  }

  private allPermissions(): Permission[] {
    return DEFAULT_GROUPS[0]?.permissions ?? [];
  }
}
