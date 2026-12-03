import { Injectable } from '@nestjs/common';
import {
  UserPresenter,
  type UserResponse,
} from '../../../../../shared/adapters/http/presenters/user.presenter.js';
import type { PermissionGroup } from '../../../domain/permission-group.js';
import type { Permission } from '../../../domain/permission.js';
import type { SocialAccount } from '../../../domain/social-account.js';
import type { Workspace } from '../../../domain/workspace.js';
import type { PermissionCatalogResult } from '../../../application/use-cases/get-permission-catalog.use-case.js';
import type {
  ManagerView,
  MemberView,
  WorkspaceListItem,
} from '../../../application/workspace.types.js';

export interface WorkspaceResponse {
  id: string;
  tenantId: string | null;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberships: Array<{
    userId: string;
    groupId: string;
    addedAt: string;
    addedBy: string;
  }>;
  managerIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PermissionGroupResponse {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountResponse {
  id: string;
  workspaceId: string;
  platform: 'instagram' | 'tiktok';
  handle: string;
  displayName: string;
  status: string;
  connectedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceItemResponse {
  workspace: WorkspaceResponse;
  group: PermissionGroupResponse | null;
  permissions: Permission[];
  isSuperadmin: boolean;
  isManager: boolean;
}

export interface WorkspaceMemberResponse {
  user: UserResponse;
  platformRole: string;
  groupId: string;
  groupName: string | null;
  groupPermissions: Permission[];
  roleGrantedPermissions: Permission[];
  effectivePermissions: Permission[];
  addedAt: string;
  isOwner: boolean;
}

export interface WorkspaceManagerResponse {
  user: UserResponse;
  source: 'owner' | 'assigned' | 'tenant';
  isOwner: boolean;
  isTenantManager: boolean;
}

export interface PermissionCatalogResponse {
  permissions: PermissionCatalogResult['permissions'];
}

@Injectable()
export class WorkspacePresenter {
  constructor(private readonly users: UserPresenter) {}

  toItem(item: WorkspaceListItem): WorkspaceItemResponse {
    return {
      workspace: this.toWorkspace(item.workspace),
      group: item.group ? this.toGroup(item.group) : null,
      permissions: [...item.permissions],
      isSuperadmin: item.isSuperadmin,
      isManager: item.isManager,
    };
  }

  toWorkspace(workspace: Workspace): WorkspaceResponse {
    return {
      id: workspace.id,
      tenantId: workspace.tenantId,
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description,
      ownerId: workspace.ownerId,
      memberships: workspace.memberships.map((membership) => ({
        userId: membership.userId,
        groupId: membership.groupId,
        addedAt: membership.addedAt.toISOString(),
        addedBy: membership.addedBy,
      })),
      managerIds: [...workspace.managerIds],
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  toGroup(group: PermissionGroup): PermissionGroupResponse {
    return {
      id: group.id,
      workspaceId: group.workspaceId,
      name: group.name,
      description: group.description,
      permissions: [...group.permissions],
      system: group.system,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt.toISOString(),
    };
  }

  toMember(member: MemberView): WorkspaceMemberResponse {
    return {
      user: this.users.toResponse(member.user),
      platformRole: member.platformRole,
      groupId: member.groupId,
      groupName: member.groupName,
      groupPermissions: [...member.groupPermissions],
      roleGrantedPermissions: [...member.roleGrantedPermissions],
      effectivePermissions: [...member.effectivePermissions],
      addedAt: member.addedAt.toISOString(),
      isOwner: member.isOwner,
    };
  }

  toManager(manager: ManagerView): WorkspaceManagerResponse {
    return {
      user: this.users.toResponse(manager.user),
      source: manager.source,
      isOwner: manager.isOwner,
      isTenantManager: manager.isTenantManager,
    };
  }

  toAccount(account: SocialAccount): SocialAccountResponse {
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

  toCatalog(catalog: PermissionCatalogResult): PermissionCatalogResponse {
    return { permissions: catalog.permissions };
  }
}
