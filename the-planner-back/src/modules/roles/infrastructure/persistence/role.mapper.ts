import type { PlatformPermission } from '../../domain/permission.js';
import type { Permission as WorkspacePermission } from '../../../workspaces/domain/permission.js';
import { Role } from '../../domain/role.js';

export interface RoleDocument {
  _id: string;
  tenantId: string | null;
  key: string;
  name: string;
  description: string;
  permissions: PlatformPermission[];
  workspacePermissions: WorkspacePermission[];
  system: boolean;
  locked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const toRoleDocument = (role: Role): RoleDocument => ({
  _id: role.id,
  tenantId: role.tenantId,
  key: role.key,
  name: role.name,
  description: role.description,
  permissions: [...role.permissions],
  workspacePermissions: [...role.workspacePermissions],
  system: role.system,
  locked: role.locked,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
});

export const fromRoleDocument = (doc: RoleDocument): Role =>
  new Role({
    id: String(doc._id),
    tenantId: doc.tenantId ?? null,
    key: doc.key,
    name: doc.name,
    description: doc.description,
    permissions: doc.permissions ?? [],
    workspacePermissions: doc.workspacePermissions ?? [],
    system: doc.system ?? true,
    locked: doc.locked ?? false,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
