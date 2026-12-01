import { Inject, Injectable } from '@nestjs/common';
import { conflict, notFound } from '../../../shared/domain/errors.js';
import { WorkspacesService } from '../../workspaces/application/workspaces.service.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../../workspaces/domain/permission-group.repository.port.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../../workspaces/domain/social-account.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../../workspaces/domain/workspace.repository.port.js';
import { UsersService } from '../../users/application/users.service.js';
import type { User } from '../../users/domain/user.js';
import { POST_REPOSITORY, type PostRepositoryPort } from '../../posts/domain/post.repository.port.js';
import type { PostStatus } from '../../posts/domain/post.types.js';
import type { CreateAdminUserDto, UpdateAdminUserDto } from '../adapters/http/admin.schemas.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly users: UsersService,
    private readonly workspaceService: WorkspacesService,
    @Inject(WORKSPACE_REPOSITORY) private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY) private readonly groups: PermissionGroupRepositoryPort,
    @Inject(SOCIAL_ACCOUNT_REPOSITORY) private readonly accounts: SocialAccountRepositoryPort,
    @Inject(POST_REPOSITORY) private readonly posts: PostRepositoryPort,
  ) {}

  async stats() {
    const [users, workspaces, posts] = await Promise.all([
      this.users.list(),
      this.workspaces.findAll(),
      this.posts.findAll(1000),
    ]);

    const byStatus: Record<PostStatus, number> = {
      draft: 0,
      pending_approval: 0,
      changes_requested: 0,
      approved: 0,
      scheduled: 0,
      publishing: 0,
      published: 0,
      failed: 0,
    };
    for (const post of posts) {
      byStatus[post.status] += 1;
    }

    const activity = posts
      .flatMap((post) =>
        post.history.map((entry) => ({
          id: entry.id,
          postId: post.id,
          postCaption: post.caption.slice(0, 80),
          action: entry.action,
          summary: entry.summary,
          actorName: entry.actorName,
          at: entry.at,
        })),
      )
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 12);

    return {
      users: {
        total: users.length,
        active: users.filter((user) => user.active).length,
        superadmins: users.filter((user) => user.globalRole === 'superadmin').length,
      },
      workspaces: {
        total: workspaces.length,
        members: workspaces.reduce((total, workspace) => total + workspace.memberships.length, 0),
      },
      posts: {
        total: posts.length,
        byStatus,
        pendingApprovals: byStatus.pending_approval,
        published: byStatus.published,
      },
      activity,
    };
  }

  async listUsers(search?: string) {
    const [users, workspaces] = await Promise.all([
      this.users.list(search),
      this.workspaces.findAll(),
    ]);
    return users.map((user) => ({
      ...user.toPublic(),
      workspaceCount: workspaces.filter((workspace) => workspace.membershipFor(user.id)).length,
    }));
  }

  createUser(input: CreateAdminUserDto) {
    return this.users.create(input).then((user) => user.toPublic());
  }

  async updateUser(actor: User, id: string, input: UpdateAdminUserDto) {
    if (id === actor.id && input.active === false) {
      throw conflict('You cannot disable your own account.');
    }
    if (id === actor.id && input.globalRole === 'user') {
      throw conflict('You cannot remove your own super admin role.');
    }
    const user = await this.users.update(id, input);
    return user.toPublic();
  }

  async listWorkspaces() {
    const [workspaces, users] = await Promise.all([
      this.workspaces.findAll(),
      this.users.list(),
    ]);
    const usersById = new Map(users.map((user) => [user.id, user]));

    return Promise.all(
      workspaces.map(async (workspace) => {
        const owner = usersById.get(workspace.ownerId);
        const postCount = await this.posts.countByWorkspace(workspace.id);
        return {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          description: workspace.description,
          owner: owner ? owner.toPublic() : null,
          memberCount: workspace.memberships.length,
          postCount,
          createdAt: workspace.createdAt,
          updatedAt: workspace.updatedAt,
        };
      }),
    );
  }

  async workspaceDetail(id: string) {
    const workspace = await this.workspaces.findById(id);
    if (!workspace) {
      throw notFound('Workspace');
    }

    const [groups, accounts, users] = await Promise.all([
      this.groups.findByWorkspace(id),
      this.accounts.findByWorkspace(id),
      this.users.list(),
    ]);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const groupNames = new Map(groups.map((group) => [group.id, group.name]));

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        ownerId: workspace.ownerId,
        createdAt: workspace.createdAt,
      },
      members: workspace.memberships.map((membership) => {
        const member = usersById.get(membership.userId);
        return {
          user: member ? member.toPublic() : null,
          groupId: membership.groupId,
          groupName: groupNames.get(membership.groupId) ?? null,
          addedAt: membership.addedAt,
          isOwner: workspace.ownerId === membership.userId,
        };
      }),
      groups: groups.map((group) => ({
        id: group.id,
        name: group.name,
        description: group.description,
        permissions: group.permissions,
        system: group.system,
      })),
      accounts: accounts.map((account) => account.toPublic()),
      postCount: await this.posts.countByWorkspace(id),
    };
  }

  async createWorkspace(input: { name: string; description?: string; ownerEmail: string }) {
    const owner = await this.users.findByEmail(input.ownerEmail);
    if (!owner) {
      throw notFound('User with that email');
    }
    const result = await this.workspaceService.createForOwner(owner.id, {
      name: input.name,
      description: input.description,
    });
    return {
      id: result.workspace.id,
      name: result.workspace.name,
      slug: result.workspace.slug,
      owner: owner.toPublic(),
    };
  }
}
