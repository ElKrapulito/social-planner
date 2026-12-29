import type { Role } from '../../roles/domain/role.js';
import type { Tenant } from '../../tenants/domain/tenant.js';
import type { User } from '../../users/domain/user.js';
import type { PostStatus } from '../../posts/domain/post.types.js';
import type { PermissionGroup } from '../../workspaces/domain/permission-group.js';
import type { Permission } from '../../workspaces/domain/permission.js';
import type { SocialAccount } from '../../workspaces/domain/social-account.js';
import type { Workspace } from '../../workspaces/domain/workspace.js';

export interface WorkspaceAssignmentInput {
  workspaceId: string;
  groupId: string;
}

export interface CreateAdminUserInput {
  email: string;
  displayName: string;
  password: string;
  roleId?: string;
  globalRole?: string;
  tenantId?: string | null;
  tenantName?: string;
  workspaceIds?: string[];
  workspaceAssignments?: WorkspaceAssignmentInput[];
  managedWorkspaceIds?: string[];
}

export interface UpdateAdminUserInput {
  displayName?: string;
  password?: string;
  roleId?: string;
  globalRole?: string;
  tenantId?: string | null;
  tenantName?: string;
  active?: boolean;
  workspaceIds?: string[];
  workspaceAssignments?: WorkspaceAssignmentInput[];
  managedWorkspaceIds?: string[];
}

export interface CreateAdminWorkspaceInput {
  name: string;
  description?: string;
  ownerEmail?: string;
  tenantId?: string | null;
}

export interface SetWorkspaceManagersInput {
  managerIds: string[];
}

export interface AdminUserMembership {
  workspaceId: string;
  groupId: string;
  groupName: string | null;
}

export interface AdminUserRow {
  user: User;
  roleName: string;
  tenantName: string | null;
  workspaceCount: number;
  workspaceIds: string[];
  workspaceMemberships: AdminUserMembership[];
  managedWorkspaceIds: string[];
}

export interface TenantPeopleDirectory {
  tenant: Tenant;
  roles: Role[];
  workspaces: AdminWorkspaceRow[];
  users: AdminUserRow[];
}

export interface AdminActivityEntry {
  id: string;
  postId: string;
  postCaption: string;
  action: string;
  summary: string;
  actorName: string;
  at: Date;
}

export interface AdminStats {
  users: {
    total: number;
    active: number;
    superadmins: number;
    managers: number;
    workers: number;
  };
  workspaces: {
    total: number;
    members: number;
  };
  posts: {
    total: number;
    byStatus: Record<PostStatus, number>;
    pendingApprovals: number;
    published: number;
  };
  activity: AdminActivityEntry[];
}

export interface AdminWorkspaceGroupSummary {
  id: string;
  name: string;
  system: boolean;
  permissions: Permission[];
}

export interface AdminWorkspaceRow {
  workspace: Workspace;
  tenantName: string | null;
  owner: User | null;
  memberCount: number;
  managerCount: number;
  managerIds: string[];
  postCount: number;
  groups: AdminWorkspaceGroupSummary[];
}

export interface AdminWorkspaceDetail {
  workspace: {
    id: string;
    name: string;
    slug: string;
    description: string;
    ownerId: string;
    tenantId: string | null;
    createdAt: Date;
  };
  owner: User | null;
  tenant: Tenant | null;
  members: Array<{
    user: User | null;
    groupId: string;
    groupName: string | null;
    addedAt: Date;
    isOwner: boolean;
  }>;
  managers: User[];
  managerIds: string[];
  groups: PermissionGroup[];
  accounts: SocialAccount[];
  postCount: number;
}

export interface CreatedAdminWorkspace {
  id: string;
  name: string;
  slug: string;
  owner: string;
}

export interface AdminTenantRow {
  tenant: Tenant;
  workspaceCount: number;
  roleCount: number;
  userCount: number;
}

export interface AssignableRoleInput {
  roleId?: string | null;
  globalRole?: string;
  tenantId?: string | null;
}
