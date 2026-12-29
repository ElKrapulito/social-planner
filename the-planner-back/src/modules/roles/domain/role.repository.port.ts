import type { Role } from './role.js';

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');

export interface RoleRepositoryPort {
  findById(id: string): Promise<Role | null>;
  findByKey(key: string, tenantId: string | null): Promise<Role | null>;
  findByTenant(tenantId: string): Promise<Role[]>;
  findAll(): Promise<Role[]>;
  save(role: Role): Promise<void>;
  delete(id: string): Promise<void>;
}
