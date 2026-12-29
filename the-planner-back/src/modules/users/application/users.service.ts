import { Inject, Injectable } from '@nestjs/common';
import { newId } from '../../../shared/domain/id.js';
import { conflict, notFound } from '../../../shared/domain/errors.js';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../../shared/domain/password-hasher.port.js';
import { RolesService } from '../../roles/application/roles.service.js';
import type { Role } from '../../roles/domain/role.js';
import {
  USER_REPOSITORY,
  type UserRepositoryPort,
} from '../domain/user.repository.port.js';
import { User, type GlobalRole } from '../domain/user.js';

export interface CreateUserInput {
  email: string;
  displayName: string;
  password: string;
  globalRole?: GlobalRole;
  roleId?: string | null;
  tenantId?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  password?: string;
  globalRole?: GlobalRole;
  roleId?: string | null;
  tenantId?: string | null;
  active?: boolean;
  avatarUrl?: string | null;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    private readonly roles: RolesService,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async create(input: CreateUserInput): Promise<User> {
    const email = input.email.toLowerCase().trim();
    if (await this.users.findByEmail(email)) {
      throw conflict('A user with that email already exists.');
    }

    const role = await this.resolveRole(input);
    const tenantId = role.tenantId ?? input.tenantId ?? null;

    const now = new Date();
    const user = new User({
      id: newId(),
      email,
      displayName: input.displayName.trim(),
      passwordHash: await this.passwordHasher.hash(input.password),
      globalRole: role.key,
      roleId: role.id,
      tenantId,
      active: true,
      avatarUrl: input.avatarUrl ?? null,
      createdAt: now,
      updatedAt: now,
    });

    await this.users.save(user);
    return this.hydrate(user);
  }

  async list(search?: string): Promise<User[]> {
    const [users, roles] = await Promise.all([
      this.users.findAll(search),
      this.roles.listRoles(),
    ]);
    const rolesById = new Map(roles.map((role) => [role.id, role]));
    const rolesByScope = new Map(
      roles.map((role) => [`${role.tenantId ?? 'global'}:${role.key}`, role]),
    );
    for (const user of users) {
      const role =
        rolesById.get(user.roleId ?? '') ??
        rolesByScope.get(`${user.tenantId ?? 'global'}:${user.globalRole}`) ??
        rolesByScope.get(`global:${user.globalRole}`);
      this.applyRole(user, role);
    }
    return users;
  }

  async getById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFound('User');
    }
    return this.hydrate(user);
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.users.findByEmail(email);
    return user ? this.hydrate(user) : null;
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const user = await this.getById(id);
    let resolvedRole: Role | null = null;

    if (input.roleId !== undefined || input.globalRole !== undefined) {
      resolvedRole = await this.resolveRole({
        roleId: input.roleId,
        globalRole: input.globalRole ?? user.globalRole,
        tenantId: input.tenantId !== undefined ? input.tenantId : user.tenantId,
      });
      user.setRole(resolvedRole.id, resolvedRole.key);
      if (input.tenantId === undefined && resolvedRole.tenantId) {
        user.setTenant(resolvedRole.tenantId);
      }
    }
    if (input.tenantId !== undefined) {
      user.setTenant(resolvedRole?.tenantId ?? input.tenantId);
    }

    if (input.displayName !== undefined) {
      user.rename(input.displayName);
    }
    if (input.avatarUrl !== undefined) {
      user.setAvatar(input.avatarUrl);
    }
    if (input.active !== undefined && input.active !== user.active) {
      user.setActive(input.active);
      user.incrementSessionVersion();
    }
    if (input.password) {
      user.setPasswordHash(await this.passwordHasher.hash(input.password));
      user.incrementSessionVersion();
    }

    await this.users.save(user);
    return this.hydrate(user);
  }

  private async resolveRole(input: {
    roleId?: string | null;
    globalRole?: string;
    tenantId?: string | null;
  }): Promise<Role> {
    return this.roles.resolveRoleForAssignment(
      input.globalRole ?? 'worker',
      input.tenantId ?? null,
      input.roleId,
    );
  }

  private async hydrate(user: User): Promise<User> {
    const role = await this.roles.getRoleForUser(
      user.roleId,
      user.globalRole,
      user.tenantId,
    );
    this.applyRole(user, role);
    return user;
  }

  private applyRole(user: User, role: Role | null | undefined): void {
    if (!role) {
      user.setPermissions([]);
      user.setWorkspacePermissions([]);
      return;
    }
    user.roleId = role.id;
    user.globalRole = role.key;
    if (role.tenantId && !user.tenantId) {
      user.tenantId = role.tenantId;
    }
    user.setPermissions(role.permissions);
    user.setWorkspacePermissions(role.workspacePermissions);
  }
}
