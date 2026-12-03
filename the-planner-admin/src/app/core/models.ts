export type GlobalRole = 'superadmin' | 'manager' | 'worker' | (string & {});

export interface User {
  id: string;
  email: string;
  displayName: string;
  globalRole: GlobalRole;
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthResult {
  accessToken: string;
  user: User;
}

export interface ActivityEntry {
  id: string;
  postId: string;
  postCaption: string;
  action: string;
  summary: string;
  actorName: string;
  at: string;
}

export interface AdminStats {
  users: {
    total: number;
    active: number;
    superadmins: number;
    managers: number;
    workers: number;
  };
  workspaces: { total: number; members: number };
  posts: {
    total: number;
    byStatus: Record<string, number>;
    pendingApprovals: number;
    published: number;
  };
  activity: ActivityEntry[];
}

export interface AdminUserRow extends User {
  roleName: string;
  tenantName: string | null;
  workspaceCount: number;
  workspaceIds: string[];
  workspaceMemberships: WorkspaceMembership[];
  managedWorkspaceIds: string[];
}

export interface WorkspaceMembership {
  workspaceId: string;
  groupId: string;
  groupName: string | null;
}

export interface AdminWorkspaceGroup {
  id: string;
  name: string;
  system: boolean;
  permissions: string[];
}

export interface AdminWorkspaceRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  tenantId: string | null;
  tenantName: string | null;
  owner: User | null;
  memberCount: number;
  managerCount: number;
  managerIds: string[];
  postCount: number;
  groups: AdminWorkspaceGroup[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  user: User | null;
  groupId: string;
  groupName: string | null;
  addedAt: string;
  isOwner: boolean;
}

export interface PermissionGroupSummary {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
}

export interface SocialAccountSummary {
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

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  workspaceCount?: number;
  roleCount?: number;
  userCount?: number;
}

export interface AdminWorkspaceDetail {
  workspace: {
    id: string;
    name: string;
    slug: string;
    description: string;
    ownerId: string;
    tenantId: string | null;
    createdAt: string;
  };
  owner: User | null;
  tenant: Tenant | null;
  members: WorkspaceMember[];
  managers: User[];
  managerIds: string[];
  groups: PermissionGroupSummary[];
  accounts: SocialAccountSummary[];
  postCount: number;
}

export interface AdminRole {
  id: string;
  tenantId: string | null;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  workspacePermissions: string[];
  system: boolean;
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  group: string;
  order: number;
}

export interface WorkspacePermissionDefinition {
  permission: string;
  label: string;
  group: string;
}

export interface PermissionCatalog {
  platform: PermissionDefinition[];
  workspace: WorkspacePermissionDefinition[];
}

export interface WorkspaceAssignment {
  workspaceId: string;
  groupId: string;
}

export interface CreateUserInput {
  email: string;
  displayName: string;
  password: string;
  roleId?: string;
  globalRole?: GlobalRole;
  tenantId?: string | null;
  tenantName?: string;
  workspaceIds?: string[];
  workspaceAssignments?: WorkspaceAssignment[];
  managedWorkspaceIds?: string[];
}

export interface UpdateUserInput {
  displayName?: string;
  password?: string;
  roleId?: string;
  globalRole?: GlobalRole;
  tenantId?: string | null;
  tenantName?: string;
  active?: boolean;
  workspaceIds?: string[];
  workspaceAssignments?: WorkspaceAssignment[];
  managedWorkspaceIds?: string[];
}

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  ownerEmail?: string;
  tenantId?: string | null;
}

export interface CreateRoleInput {
  tenantId?: string;
  name: string;
  description?: string;
  permissions: string[];
  workspacePermissions: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissions?: string[];
  workspacePermissions?: string[];
}
