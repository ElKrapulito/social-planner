import type { User } from '../../users/domain/user.js';
import type { PermissionGroup } from '../domain/permission-group.js';
import type { Permission } from '../domain/permission.js';
import type { Workspace } from '../domain/workspace.js';

export interface WorkspaceListItem {
  workspace: Workspace;
  group: PermissionGroup | null;
  permissions: Permission[];
  isSuperadmin: boolean;
  isManager: boolean;
}

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
}

export interface UpdateWorkspaceInput {
  name?: string;
  description?: string;
}

export interface MemberView {
  user: User;
  platformRole: string;
  groupId: string;
  groupName: string | null;
  groupPermissions: Permission[];
  roleGrantedPermissions: Permission[];
  effectivePermissions: Permission[];
  addedAt: Date;
  isOwner: boolean;
}

export type ManagerSource = 'owner' | 'assigned' | 'tenant';

/**
 * A workspace access holder rather than a membership. The owner, explicitly
 * assigned manager ids and tenant managers all get full workspace access
 * without necessarily appearing in the membership roster.
 */
export interface ManagerView {
  user: User;
  source: ManagerSource;
  isOwner: boolean;
  isTenantManager: boolean;
}

export interface CreateGroupInput {
  name: string;
  description?: string;
  permissions: string[];
}

export interface UpdateGroupInput {
  name?: string;
  description?: string;
  permissions?: string[];
}

export interface CreateSocialAccountInput {
  platform: 'instagram' | 'tiktok';
  handle: string;
  displayName?: string;
  externalAccountId?: string;
  accessToken?: string;
}

export interface UpdateSocialAccountInput {
  handle?: string;
  displayName?: string;
  externalAccountId?: string | null;
  accessToken?: string | null;
}
