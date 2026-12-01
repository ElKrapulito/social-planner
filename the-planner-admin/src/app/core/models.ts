export type GlobalRole = 'superadmin' | 'user';

export interface User {
  id: string;
  email: string;
  displayName: string;
  globalRole: GlobalRole;
  active: boolean;
  avatarUrl: string | null;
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
  users: { total: number; active: number; superadmins: number };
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
  workspaceCount: number;
}

export interface AdminWorkspaceRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  owner: User | null;
  memberCount: number;
  postCount: number;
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

export interface AdminWorkspaceDetail {
  workspace: {
    id: string;
    name: string;
    slug: string;
    description: string;
    ownerId: string;
    createdAt: string;
  };
  members: WorkspaceMember[];
  groups: PermissionGroupSummary[];
  accounts: SocialAccountSummary[];
  postCount: number;
}

export interface CreateUserInput {
  email: string;
  displayName: string;
  password: string;
  globalRole: GlobalRole;
}

export interface UpdateUserInput {
  displayName?: string;
  password?: string;
  globalRole?: GlobalRole;
  active?: boolean;
}

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  ownerEmail: string;
}
