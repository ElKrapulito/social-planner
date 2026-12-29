export type GlobalRole = 'superadmin' | 'manager' | 'worker' | (string & {});

export const PERMISSIONS = [
  'posts:view',
  'posts:create',
  'posts:edit',
  'posts:submit',
  'posts:approve',
  'posts:publish',
  'media:upload',
  'feedback:create',
  'feedback:resolve',
  'members:manage',
  'roles:manage',
  'social:manage',
  'workspace:manage',
  'analytics:view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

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

export interface TenantDirectoryTenant {
  id: string;
  name: string;
  slug: string;
}

export interface TenantDirectoryRole {
  id: string;
  name: string;
  key: string;
  tenantId: string | null;
}

export interface TenantDirectoryGroup {
  id: string;
  name: string;
  system: boolean;
  permissions: string[];
}

export interface TenantDirectoryWorkspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  groups: TenantDirectoryGroup[];
}

export interface TenantDirectoryMembership {
  workspaceId: string;
  groupId: string;
  groupName: string | null;
}

export interface TenantDirectoryUser {
  id: string;
  email: string;
  displayName: string;
  globalRole: string;
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  roleName: string;
  workspaceMemberships: TenantDirectoryMembership[];
}

export interface TenantPeopleDirectory {
  tenant: TenantDirectoryTenant;
  roles: TenantDirectoryRole[];
  workspaces: TenantDirectoryWorkspace[];
  users: TenantDirectoryUser[];
}

export interface CreateTenantUserInput {
  email: string;
  displayName: string;
  password: string;
  roleId?: string;
}

export interface UpdateTenantUserInput {
  displayName?: string;
  password?: string;
  roleId?: string;
  active?: boolean;
}

export interface TenantWorkspaceAssignment {
  workspaceId: string;
  groupId: string;
}

export interface SetTenantUserWorkspacesInput {
  workspaceAssignments: TenantWorkspaceAssignment[];
}

export interface Membership {
  userId: string;
  groupId: string;
  addedAt: string;
  addedBy: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberships: Membership[];
  createdAt: string;
  updatedAt: string;
}

export interface PermissionGroup {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceContext {
  workspace: Workspace;
  group: PermissionGroup | null;
  permissions: Permission[];
  isSuperadmin: boolean;
  isManager: boolean;
}

export type WorkspaceManagerSource = 'owner' | 'assigned' | 'tenant';

export interface WorkspaceManager {
  user: User;
  source: WorkspaceManagerSource;
  isOwner: boolean;
  isTenantManager: boolean;
}

export type SocialPlatform = 'instagram' | 'tiktok';
export type SocialAccountStatus = 'connected' | 'error' | 'disconnected';

export interface SocialAccount {
  id: string;
  workspaceId: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  status: SocialAccountStatus;
  connectedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemberView {
  user: User;
  platformRole: string;
  groupId: string;
  groupName: string | null;
  groupPermissions: Permission[];
  roleGrantedPermissions: Permission[];
  effectivePermissions: Permission[];
  addedAt: string;
  isOwner: boolean;
}

export type PostStatus =
  | 'draft'
  | 'pending_approval'
  | 'changes_requested'
  | 'approved'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed';

export type PostSection = 'caption' | 'media' | 'hashtags' | 'schedule' | 'targets' | 'general';

export interface MediaAsset {
  url: string;
  altText: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface PostTarget {
  accountId: string;
  platform: SocialPlatform;
  handle: string;
}

export interface FeedbackItem {
  id: string;
  section: PostSection;
  message: string;
  authorId: string;
  authorName: string;
  resolved: boolean;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolvedByName: string | null;
}

export interface PostHistoryEntry {
  id: string;
  action: string;
  section: PostSection | null;
  summary: string;
  actorId: string;
  actorName: string;
  at: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface PublishResult {
  accountId: string;
  platform: SocialPlatform;
  handle: string;
  externalPostId: string | null;
  url: string | null;
  publishedAt: string | null;
  error: string | null;
}

export interface ApprovalInfo {
  requestedAt: string | null;
  requestedBy: string | null;
  requestedByName: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  comment: string | null;
}

export interface Post {
  id: string;
  workspaceId: string;
  campaignId: string | null;
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targets: PostTarget[];
  scheduledAt: string | null;
  timezone: string;
  status: PostStatus;
  authorId: string;
  authorName: string;
  approval: ApprovalInfo;
  feedback: FeedbackItem[];
  history: PostHistoryEntry[];
  publishResults: PublishResult[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MetricsOverview {
  total: number;
  byStatus: Record<PostStatus, number>;
  upcoming: Array<{
    id: string;
    caption: string;
    status: PostStatus;
    scheduledAt: string | null;
    platforms: SocialPlatform[];
  }>;
  pendingApprovals: number;
  changesRequested: number;
  unresolvedFeedback: number;
  publishedLast30Days: number;
  connectedAccounts: number;
  totalAccounts: number;
}

export interface AuthResult {
  accessToken: string;
  user: User;
}

export interface CreatePostPayload {
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targetAccountIds: string[];
  scheduledAt: string | null;
  timezone: string;
  campaignId: string | null;
}

export type UpdatePostPayload = Partial<CreatePostPayload>;

export interface StoredMedia {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}
