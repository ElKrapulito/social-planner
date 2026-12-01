import type { Permission } from '../../domain/permission.js';
import { PermissionGroup } from '../../domain/permission-group.js';

export interface PermissionGroupDocument {
  _id: string;
  workspaceId: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const toPermissionGroupDocument = (group: PermissionGroup): PermissionGroupDocument => ({
  _id: group.id,
  workspaceId: group.workspaceId,
  name: group.name,
  description: group.description,
  permissions: [...group.permissions],
  system: group.system,
  createdAt: group.createdAt,
  updatedAt: group.updatedAt,
});

export const fromPermissionGroupDocument = (doc: PermissionGroupDocument): PermissionGroup =>
  new PermissionGroup({
    id: String(doc._id),
    workspaceId: doc.workspaceId,
    name: doc.name,
    description: doc.description,
    permissions: doc.permissions ?? [],
    system: doc.system,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
