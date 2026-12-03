import { Inject, Injectable } from '@nestjs/common';
import type { PostStatus } from '../../../posts/domain/post.types.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../../domain/admin-registry.port.js';
import type { AdminStats } from '../admin.types.js';
import { scopedWorkspacesFrom } from '../collaborators/admin-scope.js';

@Injectable()
export class GetAdminStatsUseCase {
  constructor(
    private readonly users: UsersService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async execute(actor: User): Promise<AdminStats> {
    const [allUsers, allWorkspaces, allPosts] = await Promise.all([
      this.users.list(),
      this.registry.listWorkspaces(),
      this.registry.listPosts(1000),
    ]);

    const workspaces = scopedWorkspacesFrom(actor, allWorkspaces);
    const users = actor.isSuperadmin
      ? allUsers
      : allUsers.filter(
          (user) => actor.tenantId !== null && user.tenantId === actor.tenantId,
        );
    const workspaceIds = new Set(workspaces.map((workspace) => workspace.id));
    const posts = actor.isSuperadmin
      ? allPosts
      : allPosts.filter((post) => workspaceIds.has(post.workspaceId));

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
        superadmins: users.filter((user) => user.globalRole === 'superadmin')
          .length,
        managers: users.filter((user) => user.globalRole === 'manager').length,
        workers: users.filter(
          (user) =>
            user.globalRole !== 'manager' && user.globalRole !== 'superadmin',
        ).length,
      },
      workspaces: {
        total: workspaces.length,
        members: workspaces.reduce(
          (total, workspace) => total + workspace.memberships.length,
          0,
        ),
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
}
