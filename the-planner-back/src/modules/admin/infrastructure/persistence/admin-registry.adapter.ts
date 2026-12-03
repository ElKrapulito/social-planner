import { Inject, Injectable } from '@nestjs/common';
import type { Post } from '../../../posts/domain/post.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../../posts/domain/post.repository.port.js';
import type { PermissionGroup } from '../../../workspaces/domain/permission-group.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../../workspaces/domain/permission-group.repository.port.js';
import type { SocialAccount } from '../../../workspaces/domain/social-account.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../../workspaces/domain/social-account.repository.port.js';
import type { Workspace } from '../../../workspaces/domain/workspace.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../../workspaces/domain/workspace.repository.port.js';
import type { AdminRegistryPort } from '../../domain/admin-registry.port.js';

/**
 * Infrastructure adapter for the admin's cross-context registry reads. It is
 * the single seam where the admin context reaches other contexts' data.
 */
@Injectable()
export class AdminRegistryAdapter implements AdminRegistryPort {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
  ) {}

  listWorkspaces(): Promise<Workspace[]> {
    return this.workspaces.findAll();
  }

  findWorkspace(id: string): Promise<Workspace | null> {
    return this.workspaces.findById(id);
  }

  saveWorkspace(workspace: Workspace): Promise<void> {
    return this.workspaces.save(workspace);
  }

  listPermissionGroups(workspaceId: string): Promise<PermissionGroup[]> {
    return this.groups.findByWorkspace(workspaceId);
  }

  findPermissionGroup(id: string): Promise<PermissionGroup | null> {
    return this.groups.findById(id);
  }

  listSocialAccounts(workspaceId: string): Promise<SocialAccount[]> {
    return this.accounts.findByWorkspace(workspaceId);
  }

  countPosts(workspaceId: string): Promise<number> {
    return this.posts.countByWorkspace(workspaceId);
  }

  listPosts(limit: number): Promise<Post[]> {
    return this.posts.findAll(limit);
  }
}
