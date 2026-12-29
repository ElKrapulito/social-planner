import type { Permission } from './permission.js';

export const PERMISSION_REPOSITORY = Symbol('PERMISSION_REPOSITORY');

export interface PermissionRepositoryPort {
  findAll(): Promise<Permission[]>;
  save(permission: Permission): Promise<void>;
}
