import type { User } from './user.js';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserRepositoryPort {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(search?: string): Promise<User[]>;
  save(user: User): Promise<void>;
  count(): Promise<number>;
}
