import { forbidden, notFound } from '../../src/shared/domain/errors.js';
import type { PasswordHasherPort } from '../../src/shared/domain/password-hasher.port.js';
import type { PermissionRepositoryPort } from '../../src/modules/roles/domain/permission.repository.port.js';
import type { Permission } from '../../src/modules/roles/domain/permission.js';
import {
  Role,
  SYSTEM_ROLE_DEFINITIONS,
  type RoleProps,
} from '../../src/modules/roles/domain/role.js';
import type { RoleRepositoryPort } from '../../src/modules/roles/domain/role.repository.port.js';
import type { RolesService } from '../../src/modules/roles/application/roles.service.js';
import { Tenant, type TenantProps } from '../../src/modules/tenants/domain/tenant.js';
import type { TenantRepositoryPort } from '../../src/modules/tenants/domain/tenant.repository.port.js';
import { TenantsService } from '../../src/modules/tenants/application/tenants.service.js';
import { User, type UserProps } from '../../src/modules/users/domain/user.js';
import type { UserRepositoryPort } from '../../src/modules/users/domain/user.repository.port.js';
import { UsersService } from '../../src/modules/users/application/users.service.js';
import type { PostFilters, PostRepositoryPort } from '../../src/modules/posts/domain/post.repository.port.js';
import type { MediaAsset, PostStatus } from '../../src/modules/posts/domain/post.types.js';
import { Post } from '../../src/modules/posts/domain/post.js';
import type { AdminRegistryPort } from '../../src/modules/admin/domain/admin-registry.port.js';
import type { UploadFileInput, MediaStoragePort, StoredMedia } from '../../src/modules/posts/domain/media-storage.port.js';
import type {
  PublishRequest,
  PublishOutcome,
  SocialPublisherPort,
  SocialPublisherRegistryPort,
} from '../../src/modules/posts/domain/social-publisher.port.js';
import {
  PermissionGroup,
  type PermissionGroupProps,
} from '../../src/modules/workspaces/domain/permission-group.js';
import type { PermissionGroupRepositoryPort } from '../../src/modules/workspaces/domain/permission-group.repository.port.js';
import {
  SocialAccount,
  type SocialAccountProps,
} from '../../src/modules/workspaces/domain/social-account.js';
import type { SocialAccountRepositoryPort } from '../../src/modules/workspaces/domain/social-account.repository.port.js';
import {
  Workspace,
  type WorkspaceProps,
} from '../../src/modules/workspaces/domain/workspace.js';
import type { WorkspaceRepositoryPort } from '../../src/modules/workspaces/domain/workspace.repository.port.js';
import { WorkspaceAccessService } from '../../src/modules/workspaces/application/workspace-access.service.js';

const epoch = new Date('2026-01-01T00:00:00.000Z');

export function makeUser(overrides: Partial<UserProps> = {}): User {
  const id = overrides.id ?? 'user-1';
  return new User({
    id,
    email: `${id}@example.com`,
    displayName: id,
    passwordHash: 'hash',
    globalRole: 'worker',
    roleId: null,
    tenantId: null,
    active: true,
    avatarUrl: null,
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makeRole(overrides: Partial<RoleProps> = {}): Role {
  const key = overrides.key ?? 'worker';
  return new Role({
    id: `role-${key}`,
    tenantId: null,
    key,
    name: `${key[0]?.toUpperCase() ?? ''}${key.slice(1)}`,
    description: '',
    permissions: [],
    workspacePermissions: [],
    system: true,
    locked: false,
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makeSystemRoles(): Role[] {
  return SYSTEM_ROLE_DEFINITIONS.map(
    (definition) =>
      new Role({
        id: `role-${definition.key}`,
        tenantId: null,
        key: definition.key,
        name: definition.name,
        description: definition.description,
        permissions: definition.permissions,
        workspacePermissions: definition.workspacePermissions,
        system: true,
        locked: definition.locked,
        createdAt: epoch,
        updatedAt: epoch,
      }),
  );
}

export function makeTenant(overrides: Partial<TenantProps> = {}): Tenant {
  const id = overrides.id ?? 'tenant-1';
  return new Tenant({
    id,
    name: 'Northlight Tenant',
    slug: id,
    ownerId: 'owner-1',
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makeWorkspace(overrides: Partial<WorkspaceProps> = {}): Workspace {
  const id = overrides.id ?? 'workspace-1';
  return new Workspace({
    id,
    tenantId: null,
    name: 'Northlight Studio',
    slug: id,
    description: '',
    ownerId: 'owner-1',
    memberships: [],
    managerIds: [],
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makeGroup(
  overrides: Partial<PermissionGroupProps> = {},
): PermissionGroup {
  return new PermissionGroup({
    id: 'group-1',
    workspaceId: 'workspace-1',
    name: 'Managers',
    description: '',
    permissions: [],
    system: false,
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makeAccount(
  overrides: Partial<SocialAccountProps> = {},
): SocialAccount {
  return new SocialAccount({
    id: 'account-1',
    workspaceId: 'workspace-1',
    platform: 'instagram',
    handle: 'northlight.studio',
    displayName: 'Northlight Studio',
    externalAccountId: null,
    accessToken: 'token',
    status: 'connected',
    connectedBy: 'owner-1',
    createdAt: epoch,
    updatedAt: epoch,
    ...overrides,
  });
}

export function makePost(
  overrides: {
    workspaceId?: string;
    status?: PostStatus;
    authorId?: string;
    authorName?: string;
    caption?: string;
    media?: MediaAsset[];
    scheduledAt?: Date | null;
    publishedAt?: Date | null;
    targets?: Array<{
      accountId: string;
      platform: 'instagram' | 'tiktok';
      handle: string;
    }>;
    history?: Array<{
      action: string;
      summary: string;
      actorName: string;
      at: Date;
    }>;
    feedback?: Array<{ resolved: boolean }>;
    createdAt?: Date;
  } = {},
): Post {
  const post = Post.create({
    workspaceId: overrides.workspaceId ?? 'workspace-1',
    author: {
      id: overrides.authorId ?? 'user-1',
      name: overrides.authorName ?? 'User One',
    },
    caption: overrides.caption ?? 'A post',
    hashtags: [],
    media: overrides.media ?? [],
    targets: overrides.targets ?? [
      { accountId: 'account-1', platform: 'instagram', handle: 'studio' },
    ],
    scheduledAt: overrides.scheduledAt ?? null,
    timezone: 'UTC',
  });
  post.status = overrides.status ?? 'draft';
  post.publishedAt = overrides.publishedAt ?? null;
  post.createdAt = overrides.createdAt ?? post.createdAt;
  post.updatedAt = post.createdAt;
  if (overrides.history) {
    post.history = overrides.history.map((entry, index) => ({
      id: `history-${index}`,
      action: entry.action,
      section: null,
      summary: entry.summary,
      actorId: 'user-1',
      actorName: entry.actorName,
      at: entry.at,
      before: null,
      after: null,
    }));
  }
  if (overrides.feedback) {
    post.feedback = overrides.feedback.map((entry, index) => ({
      id: `feedback-${index}`,
      section: 'general',
      message: 'Feedback',
      authorId: 'user-1',
      authorName: 'User One',
      resolved: entry.resolved,
      createdAt: post.createdAt,
      resolvedAt: entry.resolved ? post.createdAt : null,
      resolvedBy: entry.resolved ? 'user-1' : null,
      resolvedByName: entry.resolved ? 'User One' : null,
    }));
  }
  return post;
}

const cloneUser = (user: User): User =>
  new User({
    ...user,
    permissions: [...user.permissions],
    workspacePermissions: [...user.workspacePermissions],
    createdAt: new Date(user.createdAt),
    updatedAt: new Date(user.updatedAt),
  });

const cloneRole = (role: Role): Role =>
  new Role({
    ...role,
    permissions: [...role.permissions],
    workspacePermissions: [...role.workspacePermissions],
    createdAt: new Date(role.createdAt),
    updatedAt: new Date(role.updatedAt),
  });

const cloneTenant = (tenant: Tenant): Tenant =>
  new Tenant({
    ...tenant,
    createdAt: new Date(tenant.createdAt),
    updatedAt: new Date(tenant.updatedAt),
  });

const cloneWorkspace = (workspace: Workspace): Workspace =>
  new Workspace({
    ...workspace,
    memberships: workspace.memberships.map((membership) => ({
      ...membership,
      addedAt: new Date(membership.addedAt),
    })),
    managerIds: [...workspace.managerIds],
    createdAt: new Date(workspace.createdAt),
    updatedAt: new Date(workspace.updatedAt),
  });

const cloneGroup = (group: PermissionGroup): PermissionGroup =>
  new PermissionGroup({
    ...group,
    permissions: [...group.permissions],
    createdAt: new Date(group.createdAt),
    updatedAt: new Date(group.updatedAt),
  });

const cloneAccount = (account: SocialAccount): SocialAccount =>
  new SocialAccount({
    ...account,
    createdAt: new Date(account.createdAt),
    updatedAt: new Date(account.updatedAt),
  });

const clonePost = (post: Post): Post =>
  new Post({
    ...post,
    hashtags: [...post.hashtags],
    media: post.media.map((asset) => ({ ...asset })),
    targets: post.targets.map((target) => ({ ...target })),
    approval: { ...post.approval },
    feedback: post.feedback.map((item) => ({ ...item })),
    history: post.history.map((entry) => ({ ...entry })),
    publishResults: post.publishResults.map((result) => ({ ...result })),
    createdAt: new Date(post.createdAt),
    updatedAt: new Date(post.updatedAt),
  });

export class InMemoryUserRepository implements UserRepositoryPort {
  readonly items = new Map<string, User>();

  constructor(initial: User[] = []) {
    for (const user of initial) {
      this.items.set(user.id, cloneUser(user));
    }
  }

  async findById(id: string): Promise<User | null> {
    const user = this.items.get(id);
    return user ? cloneUser(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.items.values()) {
      if (user.email === normalized) {
        return cloneUser(user);
      }
    }
    return null;
  }

  async findAll(search?: string): Promise<User[]> {
    const term = search?.toLowerCase().trim();
    return [...this.items.values()]
      .filter(
        (user) =>
          !term ||
          user.email.includes(term) ||
          user.displayName.toLowerCase().includes(term),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(cloneUser);
  }

  async save(user: User): Promise<void> {
    this.items.set(user.id, cloneUser(user));
  }

  async count(): Promise<number> {
    return this.items.size;
  }
}

export class InMemoryRoleRepository implements RoleRepositoryPort {
  readonly items = new Map<string, Role>();

  constructor(initial: Role[] = []) {
    for (const role of initial) {
      this.items.set(role.id, cloneRole(role));
    }
  }

  async findById(id: string): Promise<Role | null> {
    const role = this.items.get(id);
    return role ? cloneRole(role) : null;
  }

  async findByKey(key: string, tenantId: string | null): Promise<Role | null> {
    for (const role of this.items.values()) {
      if (role.key === key && role.tenantId === tenantId) {
        return cloneRole(role);
      }
    }
    return null;
  }

  async findByTenant(tenantId: string): Promise<Role[]> {
    return [...this.items.values()]
      .filter((role) => role.tenantId === tenantId)
      .map(cloneRole);
  }

  async findAll(): Promise<Role[]> {
    return [...this.items.values()].map(cloneRole);
  }

  async save(role: Role): Promise<void> {
    this.items.set(role.id, cloneRole(role));
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}

export class InMemoryPermissionRepository implements PermissionRepositoryPort {
  readonly items = new Map<string, Permission>();

  async findAll(): Promise<Permission[]> {
    return [...this.items.values()];
  }

  async save(permission: Permission): Promise<void> {
    this.items.set(permission.key, permission);
  }
}

/**
 * In-memory stand-in for RolesService. It deliberately mirrors the resolution
 * order the real service uses: explicit id, tenant-scoped key, global key.
 */
export class FakeRoleCatalog {
  readonly roles: Role[];

  constructor(roles: Role[] = makeSystemRoles()) {
    this.roles = roles;
  }

  private find(key: string, tenantId: string | null): Role | undefined {
    return this.roles.find(
      (role) => role.key === key && role.tenantId === tenantId,
    );
  }

  async listRoles(tenantId?: string | null): Promise<Role[]> {
    if (tenantId === undefined) {
      return [...this.roles];
    }
    return this.roles.filter((role) => role.tenantId === tenantId);
  }

  async listRolesFor(actor: User): Promise<Role[]> {
    if (actor.isSuperadmin) {
      return this.listRoles();
    }
    if (!actor.tenantId) {
      return [];
    }
    const tenantRoles = this.roles.filter(
      (role) => role.tenantId === actor.tenantId,
    );
    const worker = this.find('worker', null);
    return worker ? [...tenantRoles, worker] : tenantRoles;
  }

  async listAssignableRoles(actor: User): Promise<Role[]> {
    const roles = await this.listRolesFor(actor);
    if (actor.isSuperadmin) {
      return roles;
    }
    return roles.filter((role) => !role.system || role.key === 'worker');
  }

  async getRole(
    key: string,
    tenantId: string | null = null,
  ): Promise<Role | null> {
    return this.find(key, tenantId) ?? null;
  }

  async getRoleById(id: string): Promise<Role> {
    const role = this.roles.find((candidate) => candidate.id === id);
    if (!role) {
      throw notFound('Role');
    }
    return role;
  }

  async getRoleForUser(
    roleId: string | null,
    key: string,
    tenantId: string | null,
  ): Promise<Role | null> {
    if (roleId) {
      const byId = this.roles.find((role) => role.id === roleId);
      if (byId) {
        return byId;
      }
    }
    if (tenantId) {
      const tenantRole = this.find(key, tenantId);
      if (tenantRole) {
        return tenantRole;
      }
    }
    return this.find(key, null) ?? null;
  }

  async resolveRoleForAssignment(
    key: string,
    tenantId: string | null,
    roleId?: string | null,
  ): Promise<Role> {
    if (roleId) {
      return this.getRoleById(roleId);
    }
    if (tenantId) {
      const tenantRole = this.find(key, tenantId);
      if (tenantRole) {
        return tenantRole;
      }
    }
    const globalRole = this.find(key, null);
    if (!globalRole) {
      throw new Error(`Unknown role "${key}".`);
    }
    return globalRole;
  }

  async assertRoleAssignable(actor: User, roleId: string): Promise<Role> {
    const role = await this.getRoleById(roleId);
    if (actor.isSuperadmin) {
      return role;
    }
    if (!actor.tenantId) {
      throw forbidden('Your account is not attached to a tenant.');
    }
    if (role.tenantId === actor.tenantId) {
      return role;
    }
    if (role.tenantId === null && role.key === 'worker') {
      return role;
    }
    throw forbidden('You cannot assign that role.');
  }
}

export class InMemoryTenantRepository implements TenantRepositoryPort {
  readonly items = new Map<string, Tenant>();

  constructor(initial: Tenant[] = []) {
    for (const tenant of initial) {
      this.items.set(tenant.id, cloneTenant(tenant));
    }
  }

  async findById(id: string): Promise<Tenant | null> {
    const tenant = this.items.get(id);
    return tenant ? cloneTenant(tenant) : null;
  }

  async findByOwnerId(ownerId: string): Promise<Tenant | null> {
    for (const tenant of this.items.values()) {
      if (tenant.ownerId === ownerId) {
        return cloneTenant(tenant);
      }
    }
    return null;
  }

  async findAll(): Promise<Tenant[]> {
    return [...this.items.values()].map(cloneTenant);
  }

  async save(tenant: Tenant): Promise<void> {
    this.items.set(tenant.id, cloneTenant(tenant));
  }
}

export class InMemoryWorkspaceRepository implements WorkspaceRepositoryPort {
  readonly items = new Map<string, Workspace>();

  constructor(initial: Workspace[] = []) {
    for (const workspace of initial) {
      this.items.set(workspace.id, cloneWorkspace(workspace));
    }
  }

  async findById(id: string): Promise<Workspace | null> {
    const workspace = this.items.get(id);
    return workspace ? cloneWorkspace(workspace) : null;
  }

  async findAll(): Promise<Workspace[]> {
    return [...this.items.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(cloneWorkspace);
  }

  async findForUser(
    userId: string,
    tenantId?: string | null,
  ): Promise<Workspace[]> {
    return [...this.items.values()]
      .filter(
        (workspace) =>
          (tenantId ? workspace.tenantId === tenantId : false) ||
          workspace.managerIds.includes(userId) ||
          workspace.membershipFor(userId) !== null,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(cloneWorkspace);
  }

  async save(workspace: Workspace): Promise<void> {
    this.items.set(workspace.id, cloneWorkspace(workspace));
  }

  async count(): Promise<number> {
    return this.items.size;
  }
}

export class InMemoryPermissionGroupRepository
  implements PermissionGroupRepositoryPort
{
  readonly items = new Map<string, PermissionGroup>();

  constructor(initial: PermissionGroup[] = []) {
    for (const group of initial) {
      this.items.set(group.id, cloneGroup(group));
    }
  }

  async findById(id: string): Promise<PermissionGroup | null> {
    const group = this.items.get(id);
    return group ? cloneGroup(group) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<PermissionGroup[]> {
    return [...this.items.values()]
      .filter((group) => group.workspaceId === workspaceId)
      .sort(
        (a, b) =>
          Number(b.system) - Number(a.system) || a.name.localeCompare(b.name),
      )
      .map(cloneGroup);
  }

  async save(group: PermissionGroup): Promise<void> {
    this.items.set(group.id, cloneGroup(group));
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }

  async deleteByWorkspace(workspaceId: string): Promise<void> {
    for (const [id, group] of this.items) {
      if (group.workspaceId === workspaceId) {
        this.items.delete(id);
      }
    }
  }
}

export class InMemorySocialAccountRepository
  implements SocialAccountRepositoryPort
{
  readonly items = new Map<string, SocialAccount>();

  constructor(initial: SocialAccount[] = []) {
    for (const account of initial) {
      this.items.set(account.id, cloneAccount(account));
    }
  }

  async findById(id: string): Promise<SocialAccount | null> {
    const account = this.items.get(id);
    return account ? cloneAccount(account) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<SocialAccount[]> {
    return [...this.items.values()]
      .filter((account) => account.workspaceId === workspaceId)
      .sort(
        (a, b) =>
          a.platform.localeCompare(b.platform) ||
          a.handle.localeCompare(b.handle),
      )
      .map(cloneAccount);
  }

  async save(account: SocialAccount): Promise<void> {
    this.items.set(account.id, cloneAccount(account));
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return [...this.items.values()].filter(
      (account) => account.workspaceId === workspaceId,
    ).length;
  }
}

export class InMemoryPostRepository implements PostRepositoryPort {
  readonly items = new Map<string, Post>();

  constructor(initial: Post[] = []) {
    for (const post of initial) {
      this.items.set(post.id, clonePost(post));
    }
  }

  async findById(id: string): Promise<Post | null> {
    const post = this.items.get(id);
    return post ? clonePost(post) : null;
  }

  async findByWorkspace(
    workspaceId: string,
    filters?: PostFilters,
  ): Promise<Post[]> {
    return [...this.items.values()]
      .filter((post) => post.workspaceId === workspaceId)
      .filter((post) => !filters?.status || post.status === filters.status)
      .filter(
        (post) =>
          (!filters?.from ||
            (post.scheduledAt !== null && post.scheduledAt >= filters.from)) &&
          (!filters?.to ||
            (post.scheduledAt !== null && post.scheduledAt <= filters.to)),
      )
      .sort((a, b) => {
        const aTime = a.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return aTime - bTime || b.createdAt.getTime() - a.createdAt.getTime();
      })
      .map(clonePost);
  }

  async findDueForPublishing(now: Date): Promise<Post[]> {
    return [...this.items.values()]
      .filter(
        (post) =>
          post.status === 'scheduled' &&
          post.scheduledAt !== null &&
          post.scheduledAt.getTime() <= now.getTime(),
      )
      .sort(
        (a, b) =>
          (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0),
      )
      .map(clonePost);
  }

  async findAll(limit = 500): Promise<Post[]> {
    return [...this.items.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map(clonePost);
  }

  async save(post: Post): Promise<void> {
    this.items.set(post.id, clonePost(post));
  }

  async count(): Promise<number> {
    return this.items.size;
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return [...this.items.values()].filter(
      (post) => post.workspaceId === workspaceId,
    ).length;
  }
}

export class InMemoryAdminRegistry implements AdminRegistryPort {
  constructor(
    private readonly workspaces: InMemoryWorkspaceRepository,
    private readonly groups = new InMemoryPermissionGroupRepository(),
    private readonly accounts = new InMemorySocialAccountRepository(),
    private readonly posts = new InMemoryPostRepository(),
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

export class FakePasswordHasher implements PasswordHasherPort {
  async hash(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    return storedHash === `hashed:${password}`;
  }
}

export class FakeMediaStorage implements MediaStoragePort {
  readonly saved: UploadFileInput[] = [];
  fail: Error | null = null;

  async save(file: UploadFileInput): Promise<StoredMedia> {
    if (this.fail) {
      throw this.fail;
    }
    this.saved.push(file);
    return {
      url: `/uploads/${file.filename}`,
      filename: file.filename,
      mimeType: file.mimeType,
      size: file.size,
    };
  }
}

export class FakeSocialPublisher implements SocialPublisherPort {
  readonly calls: PublishRequest[] = [];

  constructor(readonly platform: 'instagram' | 'tiktok') {}

  async publish(request: PublishRequest): Promise<PublishOutcome> {
    this.calls.push(request);
    return {
      externalPostId: `${this.platform}_1`,
      url: `https://example.com/${this.platform}/1`,
    };
  }
}

export class FailingSocialPublisher implements SocialPublisherPort {
  readonly calls: PublishRequest[] = [];

  constructor(
    readonly platform: 'instagram' | 'tiktok',
    readonly message = 'Provider rejected the post.',
  ) {}

  async publish(request: PublishRequest): Promise<PublishOutcome> {
    this.calls.push(request);
    throw new Error(this.message);
  }
}

export class FakePublisherRegistry implements SocialPublisherRegistryPort {
  constructor(private readonly publishers: SocialPublisherPort[]) {}

  forPlatform(platform: 'instagram' | 'tiktok'): SocialPublisherPort {
    const publisher = this.publishers.find(
      (candidate) => candidate.platform === platform,
    );
    if (!publisher) {
      throw new Error(`No publisher adapter registered for ${platform}.`);
    }
    return publisher;
  }
}

export function createUsersService(options: {
  users?: User[];
  roles?: Role[];
  roleCatalog?: FakeRoleCatalog;
  hasher?: PasswordHasherPort;
} = {}): {
  service: UsersService;
  repository: InMemoryUserRepository;
  roles: FakeRoleCatalog;
  hasher: PasswordHasherPort;
} {
  const repository = new InMemoryUserRepository(options.users ?? []);
  const roles =
    options.roleCatalog ??
    new FakeRoleCatalog(options.roles ?? makeSystemRoles());
  const hasher = options.hasher ?? new FakePasswordHasher();
  return {
    service: new UsersService(
      repository,
      roles as unknown as RolesService,
      hasher,
    ),
    repository,
    roles,
    hasher,
  };
}

export function createTenantsService(tenants: Tenant[] = []): {
  service: TenantsService;
  repository: InMemoryTenantRepository;
} {
  const repository = new InMemoryTenantRepository(tenants);
  return {
    service: new TenantsService(repository),
    repository,
  };
}

export function createAccessService(
  workspaces: Workspace[],
  groups: PermissionGroup[],
): {
  access: WorkspaceAccessService;
  workspaces: InMemoryWorkspaceRepository;
  groups: InMemoryPermissionGroupRepository;
} {
  const workspaceRepository = new InMemoryWorkspaceRepository(workspaces);
  const groupRepository = new InMemoryPermissionGroupRepository(groups);
  return {
    access: new WorkspaceAccessService(workspaceRepository, groupRepository),
    workspaces: workspaceRepository,
    groups: groupRepository,
  };
}
