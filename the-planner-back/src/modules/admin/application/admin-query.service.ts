import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../../../shared/domain/errors.js';
import type { Post } from '../../posts/domain/post.js';
import type { PostStatus } from '../../posts/domain/post.types.js';
import { RolesService } from '../../roles/application/roles.service.js';
import { TenantsService } from '../../tenants/application/tenants.service.js';
import type { User } from '../../users/domain/user.js';
import { UsersService } from '../../users/application/users.service.js';
import {
  ADMIN_REGISTRY,
  type AdminRegistryPort,
} from '../domain/admin-registry.port.js';
import type {
  AdminActivityEntry,
  AdminStats,
  AdminUserRow,
  AdminWorkspaceDetail,
  AdminWorkspaceRow,
} from './admin.types.js';
import {
  assertWorkspaceAccess,
  scopedWorkspacesFrom,
} from './collaborators/admin-scope.js';

const POST_STATUSES: PostStatus[] = [
  'draft',
  'pending_approval',
  'changes_requested',
  'approved',
  'scheduled',
  'publishing',
  'published',
  'failed',
];

/**
 * Admin read models: dashboard statistics, user/workspace listings and
 * workspace detail. Kept together because they share the same registry reads
 * and actor scoping, not because they mutate anything.
 */
@Injectable()
export class AdminQueryService {
  constructor(
    private readonly users: UsersService,
    private readonly roles: RolesService,
    private readonly tenants: TenantsService,
    @Inject(ADMIN_REGISTRY)
    private readonly registry: AdminRegistryPort,
  ) {}

  async getStats(actor: User): Promise<AdminStats> {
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
    const byStatus = countPostsByStatus(posts);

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
      activity: recentActivity(posts, 12),
    };
  }

  async listUsers(actor: User, search?: string): Promise<AdminUserRow[]> {
    const [users, allWorkspaces, roles, tenants] = await Promise.all([
      this.users.list(search),
      this.registry.listWorkspaces(),
      this.roles.listRoles(),
      this.tenants.list(),
    ]);
    const workspaces = scopedWorkspacesFrom(actor, allWorkspaces);
    const rolesById = new Map(roles.map((role) => [role.id, role]));
    const rolesByScope = new Map(
      roles.map((role) => [`${role.tenantId ?? 'global'}:${role.key}`, role]),
    );
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
    const groupsByWorkspace = new Map(
      await Promise.all(
        workspaces.map(
          async (workspace) =>
            [
              workspace.id,
              await this.registry.listPermissionGroups(workspace.id),
            ] as const,
        ),
      ),
    );
    const groupNames = new Map(
      [...groupsByWorkspace.values()]
        .flat()
        .map((group) => [group.id, group.name]),
    );

    return users
      .filter(
        (user) =>
          actor.isSuperadmin ||
          (actor.tenantId !== null && user.tenantId === actor.tenantId),
      )
      .map((user) => {
        const workspaceMemberships = workspaces.flatMap((workspace) => {
          const membership = workspace.membershipFor(user.id);
          return membership
            ? [
                {
                  workspaceId: workspace.id,
                  groupId: membership.groupId,
                  groupName: groupNames.get(membership.groupId) ?? null,
                },
              ]
            : [];
        });
        const managedWorkspaceIds = workspaces
          .filter((workspace) => workspace.managerIds.includes(user.id))
          .map((workspace) => workspace.id);
        const managerWorkspaceIds =
          user.globalRole === 'manager'
            ? workspaces
                .filter(
                  (workspace) =>
                    workspace.ownerId === user.id ||
                    workspace.managerIds.includes(user.id) ||
                    (user.tenantId !== null &&
                      workspace.tenantId === user.tenantId) ||
                    workspace.membershipFor(user.id) !== null,
                )
                .map((workspace) => workspace.id)
            : [];
        const role =
          rolesById.get(user.roleId ?? '') ??
          rolesByScope.get(`${user.tenantId ?? 'global'}:${user.globalRole}`) ??
          rolesByScope.get(`global:${user.globalRole}`);
        return {
          user,
          roleName: role?.name ?? user.globalRole,
          tenantName: user.tenantId
            ? (tenantsById.get(user.tenantId)?.name ?? null)
            : null,
          workspaceCount:
            user.globalRole === 'manager'
              ? managerWorkspaceIds.length
              : workspaceMemberships.length,
          workspaceIds: workspaceMemberships.map(
            (membership) => membership.workspaceId,
          ),
          workspaceMemberships,
          managedWorkspaceIds,
        };
      });
  }

  async listWorkspaces(actor: User): Promise<AdminWorkspaceRow[]> {
    const [allWorkspaces, users, tenants] = await Promise.all([
      this.registry.listWorkspaces(),
      this.users.list(),
      this.tenants.list(),
    ]);
    const workspaces = scopedWorkspacesFrom(actor, allWorkspaces);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));

    return Promise.all(
      workspaces.map(async (workspace) => {
        const owner = usersById.get(workspace.ownerId);
        const tenantManagerIds =
          workspace.tenantId === null
            ? []
            : users
                .filter(
                  (user) =>
                    user.isManager && user.tenantId === workspace.tenantId,
                )
                .map((user) => user.id);
        const effectiveManagerIds = [
          ...new Set([
            workspace.ownerId,
            ...workspace.managerIds,
            ...tenantManagerIds,
          ]),
        ];
        const [postCount, groups] = await Promise.all([
          this.registry.countPosts(workspace.id),
          this.registry.listPermissionGroups(workspace.id),
        ]);
        return {
          workspace,
          tenantName: workspace.tenantId
            ? (tenantsById.get(workspace.tenantId)?.name ?? null)
            : null,
          owner: owner ?? null,
          memberCount: workspace.memberships.length,
          managerCount: effectiveManagerIds.length,
          managerIds: workspace.managerIds,
          postCount,
          groups: groups.map((group) => ({
            id: group.id,
            name: group.name,
            system: group.system,
            permissions: group.permissions,
          })),
        };
      }),
    );
  }

  async getWorkspace(actor: User, id: string): Promise<AdminWorkspaceDetail> {
    const workspace = await this.registry.findWorkspace(id);
    if (!workspace) {
      throw notFound('Workspace');
    }
    assertWorkspaceAccess(actor, workspace);

    const [groups, accounts, users, tenants, postCount] = await Promise.all([
      this.registry.listPermissionGroups(id),
      this.registry.listSocialAccounts(id),
      this.users.list(),
      this.tenants.list(),
      this.registry.countPosts(id),
    ]);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
    const groupNames = new Map(groups.map((group) => [group.id, group.name]));
    const owner = usersById.get(workspace.ownerId);

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        ownerId: workspace.ownerId,
        tenantId: workspace.tenantId,
        createdAt: workspace.createdAt,
      },
      owner: owner ?? null,
      tenant: workspace.tenantId
        ? (tenantsById.get(workspace.tenantId) ?? null)
        : null,
      members: workspace.memberships.map((membership) => ({
        user: usersById.get(membership.userId) ?? null,
        groupId: membership.groupId,
        groupName: groupNames.get(membership.groupId) ?? null,
        addedAt: membership.addedAt,
        isOwner: workspace.ownerId === membership.userId,
      })),
      managers: workspace.managerIds
        .map((managerId) => usersById.get(managerId))
        .filter((manager): manager is User => Boolean(manager)),
      managerIds: workspace.managerIds,
      groups,
      accounts,
      postCount,
    };
  }
}

function countPostsByStatus(posts: Post[]): Record<PostStatus, number> {
  const counts = Object.fromEntries(
    POST_STATUSES.map((status) => [status, 0]),
  ) as Record<PostStatus, number>;
  for (const post of posts) {
    counts[post.status] += 1;
  }
  return counts;
}

function recentActivity(posts: Post[], limit: number): AdminActivityEntry[] {
  return posts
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
    .slice(0, limit);
}
