import type { Post } from '../../posts/domain/post.js';
import type { PermissionGroup } from '../../workspaces/domain/permission-group.js';
import type { SocialAccount } from '../../workspaces/domain/social-account.js';
import type { Workspace } from '../../workspaces/domain/workspace.js';

export const ADMIN_REGISTRY = Symbol('ADMIN_REGISTRY');

/**
 * Admin-owned query and mutation port over the data other bounded contexts
 * own. Admin use cases depend on this interface; the adapter in
 * `admin/infrastructure` is the only place that touches their repositories.
 */
export interface AdminRegistryPort {
  listWorkspaces(): Promise<Workspace[]>;
  findWorkspace(id: string): Promise<Workspace | null>;
  saveWorkspace(workspace: Workspace): Promise<void>;
  listPermissionGroups(workspaceId: string): Promise<PermissionGroup[]>;
  findPermissionGroup(id: string): Promise<PermissionGroup | null>;
  listSocialAccounts(workspaceId: string): Promise<SocialAccount[]>;
  countPosts(workspaceId: string): Promise<number>;
  listPosts(limit: number): Promise<Post[]>;
}
