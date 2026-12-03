import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import {
  conflict,
  forbidden,
  invalid,
  notFound,
} from '../../../shared/domain/errors.js';
import type { User } from '../../users/domain/user.js';
import {
  ALL_PLATFORM_PERMISSIONS,
  PERMISSION_CATALOG,
  Permission,
  type PlatformPermission,
} from '../domain/permission.js';
import {
  PERMISSION_REPOSITORY,
  type PermissionRepositoryPort,
} from '../domain/permission.repository.port.js';
import {
  Role,
  SYSTEM_ROLE_DEFINITIONS,
  SYSTEM_ROLE_KEY_SET,
  slugifyRoleKey,
  type RoleKey,
} from '../domain/role.js';
import {
  ROLE_REPOSITORY,
  type RoleRepositoryPort,
} from '../domain/role.repository.port.js';

export interface CreateRoleInput {
  tenantId?: string | null;
  name: string;
  description?: string;
  permissions: string[];
  workspacePermissions?: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissions?: string[];
  workspacePermissions?: string[];
}

@Injectable()
export class RolesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(RolesService.name);
  private ready?: Promise<void>;

  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roles: RoleRepositoryPort,
    @Inject(PERMISSION_REPOSITORY)
    private readonly permissions: PermissionRepositoryPort,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureReady();
  }

  async listRoles(tenantId?: string | null): Promise<Role[]> {
    await this.ensureReady();
    if (tenantId === undefined) {
      return this.roles.findAll();
    }
    if (tenantId === null) {
      const all = await this.roles.findAll();
      return all.filter((role) => role.tenantId === null);
    }
    return this.roles.findByTenant(tenantId);
  }

  async listRolesFor(actor: User): Promise<Role[]> {
    if (actor.isSuperadmin) {
      return this.listRoles();
    }
    if (!actor.tenantId) {
      return [];
    }
    const [tenantRoles, worker] = await Promise.all([
      this.roles.findByTenant(actor.tenantId),
      this.roles.findByKey('worker', null),
    ]);
    return worker ? [...tenantRoles, worker] : tenantRoles;
  }

  async listAssignableRoles(actor: User): Promise<Role[]> {
    const roles = await this.listRolesFor(actor);
    if (actor.isSuperadmin) {
      return roles;
    }
    return roles.filter((role) => !role.system || role.key === 'worker');
  }

  async listPermissions(): Promise<Permission[]> {
    await this.ensureReady();
    const catalog = await this.permissions.findAll();
    const known = new Map(
      PERMISSION_CATALOG.map((permission) => [permission.key, permission]),
    );
    return catalog.filter((permission) => known.has(permission.key));
  }

  async getRole(
    key: string,
    tenantId: string | null = null,
  ): Promise<Role | null> {
    await this.ensureReady();
    return this.roles.findByKey(key, tenantId);
  }

  async getRoleById(id: string): Promise<Role> {
    await this.ensureReady();
    const role = await this.roles.findById(id);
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
    await this.ensureReady();
    if (roleId) {
      const byId = await this.roles.findById(roleId);
      if (byId) {
        return byId;
      }
    }
    if (tenantId) {
      const tenantRole = await this.roles.findByKey(key, tenantId);
      if (tenantRole) {
        return tenantRole;
      }
    }
    return this.roles.findByKey(key, null);
  }

  async permissionsFor(
    key: string,
    tenantId: string | null = null,
  ): Promise<PlatformPermission[]> {
    const role = await this.getRole(key, tenantId);
    return role?.permissions ?? [];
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

  async resolveRoleForAssignment(
    key: string,
    tenantId: string | null,
    roleId?: string | null,
  ): Promise<Role> {
    if (roleId) {
      return this.getRoleById(roleId);
    }
    if (tenantId) {
      const tenantRole = await this.roles.findByKey(key, tenantId);
      if (tenantRole) {
        return tenantRole;
      }
    }
    const globalRole = await this.roles.findByKey(key, null);
    if (!globalRole) {
      throw invalid(`Unknown role "${key}".`);
    }
    return globalRole;
  }

  async createRole(actor: User, input: CreateRoleInput): Promise<Role> {
    await this.ensureReady();
    const tenantId = actor.isSuperadmin
      ? (input.tenantId ?? null)
      : actor.tenantId;
    if (!tenantId) {
      throw invalid('Custom roles must belong to a tenant.');
    }

    const name = input.name.trim();
    const existing = await this.roles.findByTenant(tenantId);
    if (
      existing.some((role) => role.name.toLowerCase() === name.toLowerCase())
    ) {
      throw conflict('A role with that name already exists in this tenant.');
    }

    const baseKey = slugifyRoleKey(name);
    let key = baseKey;
    let suffix = 2;
    while (
      SYSTEM_ROLE_KEY_SET.has(key) ||
      Boolean(await this.roles.findByKey(key, tenantId))
    ) {
      key = `${baseKey}-${suffix}`;
      suffix += 1;
    }

    const role = Role.create({
      tenantId,
      key,
      name,
      description: input.description ?? '',
      permissions: input.permissions,
      workspacePermissions: input.workspacePermissions ?? [],
      system: false,
      locked: false,
    });
    await this.roles.save(role);
    return role;
  }

  async updateRole(
    actor: User,
    id: string,
    input: UpdateRoleInput,
  ): Promise<Role> {
    const role = await this.getRoleById(id);
    if (role.locked) {
      throw forbidden('This role is locked and cannot be changed.');
    }
    if (role.tenantId === null) {
      if (!actor.isSuperadmin) {
        throw forbidden('Only super admins can change a global role.');
      }
    } else if (!actor.isSuperadmin && role.tenantId !== actor.tenantId) {
      throw forbidden('You can only change roles in your tenant.');
    }

    if (!role.system) {
      if (input.name !== undefined) {
        await this.assertRoleNameAvailable(role, input.name);
        role.rename(input.name);
      }
      if (input.description !== undefined) {
        role.setDescription(input.description);
      }
    }
    if (input.permissions !== undefined) {
      if (role.key === 'superadmin') {
        role.setPermissions(ALL_PLATFORM_PERMISSIONS);
      } else {
        role.setPermissions(input.permissions);
      }
    }
    if (input.workspacePermissions !== undefined) {
      role.setWorkspacePermissions(input.workspacePermissions);
    }
    await this.roles.save(role);
    return role;
  }

  async deleteRole(actor: User, id: string): Promise<void> {
    const role = await this.getRoleById(id);
    if (role.system) {
      throw conflict('System roles cannot be deleted.');
    }
    if (!actor.isSuperadmin && role.tenantId !== actor.tenantId) {
      throw forbidden('You can only delete roles in your tenant.');
    }
    await this.roles.delete(id);
  }

  private async assertRoleNameAvailable(
    role: Role,
    name: string,
  ): Promise<void> {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      throw invalid('Role name must be at least 2 characters.');
    }
    if (!role.tenantId) {
      return;
    }
    const siblings = await this.roles.findByTenant(role.tenantId);
    if (
      siblings.some(
        (candidate) =>
          candidate.id !== role.id &&
          candidate.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      throw conflict('A role with that name already exists in this tenant.');
    }
  }

  private ensureReady(): Promise<void> {
    this.ready ??= this.seedSystemData();
    return this.ready;
  }

  private async seedSystemData(): Promise<void> {
    for (const definition of PERMISSION_CATALOG) {
      await this.permissions.save(
        new Permission({
          ...definition,
          system: true,
        }),
      );
    }

    for (const definition of SYSTEM_ROLE_DEFINITIONS) {
      const existing = await this.roles.findByKey(definition.key, null);
      if (!existing) {
        const role = Role.create({
          tenantId: null,
          key: definition.key as RoleKey,
          name: definition.name,
          description: definition.description,
          permissions: definition.permissions,
          workspacePermissions: definition.workspacePermissions,
          system: true,
          locked: definition.locked,
        });
        await this.roles.save(role);
        this.logger.log(`Seeded system role "${definition.key}".`);
        continue;
      }

      if (definition.key === 'superadmin') {
        existing.system = true;
        existing.locked = true;
        existing.setPermissions(ALL_PLATFORM_PERMISSIONS);
        await this.roles.save(existing);
      }
    }
  }
}
