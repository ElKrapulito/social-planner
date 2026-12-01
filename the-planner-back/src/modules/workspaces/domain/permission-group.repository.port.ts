import type { PermissionGroup } from './permission-group.js';

export const PERMISSION_GROUP_REPOSITORY = Symbol('PERMISSION_GROUP_REPOSITORY');

export interface PermissionGroupRepositoryPort {
  findById(id: string): Promise<PermissionGroup | null>;
  findByWorkspace(workspaceId: string): Promise<PermissionGroup[]>;
  save(group: PermissionGroup): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByWorkspace(workspaceId: string): Promise<void>;
}
