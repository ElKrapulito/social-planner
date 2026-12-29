import { Injectable } from '@nestjs/common';
import type {
  AdminUserMembership,
  AdminUserRow,
  AdminWorkspaceRow,
  TenantPeopleDirectory,
} from '../../../application/admin.types.js';

export interface TenantPeopleRoleResponse {
  id: string;
  name: string;
  key: string;
  tenantId: string | null;
}

export interface TenantPeopleGroupResponse {
  id: string;
  name: string;
  system: boolean;
  permissions: string[];
}

export interface TenantPeopleWorkspaceResponse {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  groups: TenantPeopleGroupResponse[];
}

export interface TenantPeopleUserResponse {
  id: string;
  email: string;
  displayName: string;
  globalRole: string;
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  roleName: string;
  workspaceMemberships: AdminUserMembership[];
}

export interface TenantPeopleDirectoryResponse {
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  roles: TenantPeopleRoleResponse[];
  workspaces: TenantPeopleWorkspaceResponse[];
  users: TenantPeopleUserResponse[];
}

/**
 * Exact JSON contract for the tenant people directory. It deliberately does
 * not expose timestamps, permissions or other admin-only user fields.
 */
@Injectable()
export class TenantPeoplePresenter {
  toDirectory(directory: TenantPeopleDirectory): TenantPeopleDirectoryResponse {
    return {
      tenant: {
        id: directory.tenant.id,
        name: directory.tenant.name,
        slug: directory.tenant.slug,
      },
      roles: directory.roles.map((role) => ({
        id: role.id,
        name: role.name,
        key: role.key,
        tenantId: role.tenantId,
      })),
      workspaces: directory.workspaces.map((row) => this.toWorkspace(row)),
      users: directory.users.map((row) => this.toUser(row)),
    };
  }

  private toWorkspace(row: AdminWorkspaceRow): TenantPeopleWorkspaceResponse {
    return {
      id: row.workspace.id,
      name: row.workspace.name,
      slug: row.workspace.slug,
      ownerId: row.workspace.ownerId,
      groups: row.groups.map((group) => ({
        id: group.id,
        name: group.name,
        system: group.system,
        permissions: [...group.permissions],
      })),
    };
  }

  private toUser(row: AdminUserRow): TenantPeopleUserResponse {
    return {
      id: row.user.id,
      email: row.user.email,
      displayName: row.user.displayName,
      globalRole: row.user.globalRole,
      roleId: row.user.roleId,
      tenantId: row.user.tenantId,
      active: row.user.active,
      avatarUrl: row.user.avatarUrl,
      roleName: row.roleName,
      workspaceMemberships: row.workspaceMemberships.map((membership) => ({
        workspaceId: membership.workspaceId,
        groupId: membership.groupId,
        groupName: membership.groupName,
      })),
    };
  }
}
