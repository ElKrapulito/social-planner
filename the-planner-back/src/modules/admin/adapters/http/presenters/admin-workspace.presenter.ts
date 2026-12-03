import { Injectable } from '@nestjs/common';
import {
  UserPresenter,
  type UserResponse,
} from '../../../../../shared/adapters/http/presenters/user.presenter.js';
import type { PermissionGroup } from '../../../../workspaces/domain/permission-group.js';
import type { Permission } from '../../../../workspaces/domain/permission.js';
import type { SocialAccount } from '../../../../workspaces/domain/social-account.js';
import type { Workspace } from '../../../../workspaces/domain/workspace.js';
import type {
  AdminWorkspaceDetail,
  AdminWorkspaceRow,
  CreatedAdminWorkspace,
} from '../../../application/admin.types.js';

export interface AdminWorkspaceGroupResponse {
  id: string;
  name: string;
  system: boolean;
  permissions: Permission[];
}

export interface AdminWorkspaceRowResponse {
  id: string;
  name: string;
  slug: string;
  description: string;
  tenantId: string | null;
  tenantName: string | null;
  owner: UserResponse | null;
  memberCount: number;
  managerCount: number;
  managerIds: string[];
  postCount: number;
  groups: AdminWorkspaceGroupResponse[];
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class AdminWorkspacePresenter {
  constructor(private readonly users: UserPresenter) {}

  toRow(row: AdminWorkspaceRow): AdminWorkspaceRowResponse {
    const workspace = row.workspace;
    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description,
      tenantId: workspace.tenantId,
      tenantName: row.tenantName,
      owner: row.owner ? this.users.toResponse(row.owner) : null,
      memberCount: row.memberCount,
      managerCount: row.managerCount,
      managerIds: [...row.managerIds],
      postCount: row.postCount,
      groups: row.groups.map((group) => ({
        id: group.id,
        name: group.name,
        system: group.system,
        permissions: [...group.permissions],
      })),
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  toListResponse(rows: AdminWorkspaceRow[]): AdminWorkspaceRowResponse[] {
    return rows.map((row) => this.toRow(row));
  }

  toDetail(detail: AdminWorkspaceDetail) {
    return {
      workspace: {
        id: detail.workspace.id,
        name: detail.workspace.name,
        slug: detail.workspace.slug,
        description: detail.workspace.description,
        ownerId: detail.workspace.ownerId,
        tenantId: detail.workspace.tenantId,
        createdAt: detail.workspace.createdAt.toISOString(),
      },
      owner: detail.owner ? this.users.toResponse(detail.owner) : null,
      tenant: detail.tenant
        ? {
            id: detail.tenant.id,
            name: detail.tenant.name,
            slug: detail.tenant.slug,
            ownerId: detail.tenant.ownerId,
            createdAt: detail.tenant.createdAt.toISOString(),
            updatedAt: detail.tenant.updatedAt.toISOString(),
          }
        : null,
      members: detail.members.map((member) => ({
        user: member.user ? this.users.toResponse(member.user) : null,
        groupId: member.groupId,
        groupName: member.groupName,
        addedAt: member.addedAt.toISOString(),
        isOwner: member.isOwner,
      })),
      managers: detail.managers.map((manager) =>
        this.users.toResponse(manager),
      ),
      managerIds: [...detail.managerIds],
      groups: detail.groups.map((group) => this.toDetailGroup(group)),
      accounts: detail.accounts.map((account) =>
        this.toAccountResponse(account),
      ),
      postCount: detail.postCount,
    };
  }

  toCreated(result: CreatedAdminWorkspace) {
    return {
      id: result.id,
      name: result.name,
      slug: result.slug,
      owner: result.owner,
    };
  }

  private toDetailGroup(group: PermissionGroup) {
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      permissions: [...group.permissions],
      system: group.system,
    };
  }

  private toAccountResponse(account: SocialAccount) {
    return {
      id: account.id,
      workspaceId: account.workspaceId,
      platform: account.platform,
      handle: account.handle,
      displayName: account.displayName,
      status: account.status,
      connectedBy: account.connectedBy,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    };
  }
}
