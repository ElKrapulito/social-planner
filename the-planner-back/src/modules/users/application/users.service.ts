import { Inject, Injectable } from '@nestjs/common';
import { newId } from '../../../shared/domain/id.js';
import { conflict, notFound } from '../../../shared/domain/errors.js';
import { hashPassword } from '../../../shared/infrastructure/security/password.js';
import { USER_REPOSITORY, type UserRepositoryPort } from '../domain/user.repository.port.js';
import { User, type GlobalRole } from '../domain/user.js';

export interface CreateUserInput {
  email: string;
  displayName: string;
  password: string;
  globalRole?: GlobalRole;
  avatarUrl?: string | null;
}

export interface UpdateUserInput {
  displayName?: string;
  password?: string;
  globalRole?: GlobalRole;
  active?: boolean;
  avatarUrl?: string | null;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
  ) {}

  async create(input: CreateUserInput): Promise<User> {
    const email = input.email.toLowerCase().trim();
    if (await this.users.findByEmail(email)) {
      throw conflict('A user with that email already exists.');
    }

    const now = new Date();
    const user = new User({
      id: newId(),
      email,
      displayName: input.displayName.trim(),
      passwordHash: await hashPassword(input.password),
      globalRole: input.globalRole ?? 'user',
      active: true,
      avatarUrl: input.avatarUrl ?? null,
      createdAt: now,
      updatedAt: now,
    });

    await this.users.save(user);
    return user;
  }

  async list(search?: string): Promise<User[]> {
    return this.users.findAll(search);
  }

  async getById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFound('User');
    }
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.users.findByEmail(email);
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const user = await this.getById(id);

    if (input.displayName !== undefined) {
      user.rename(input.displayName);
    }
    if (input.avatarUrl !== undefined) {
      user.setAvatar(input.avatarUrl);
    }
    if (input.globalRole !== undefined) {
      user.setGlobalRole(input.globalRole);
    }
    if (input.active !== undefined) {
      user.setActive(input.active);
    }
    if (input.password) {
      user.setPasswordHash(await hashPassword(input.password));
    }

    await this.users.save(user);
    return user;
  }
}
