import {
  Permission,
  type PlatformPermission,
} from '../../domain/permission.js';

export interface PermissionDocument {
  _id: PlatformPermission;
  label: string;
  description: string;
  group: string;
  order: number;
  system: boolean;
}

export const toPermissionDocument = (
  permission: Permission,
): PermissionDocument => ({
  _id: permission.key,
  label: permission.label,
  description: permission.description,
  group: permission.group,
  order: permission.order,
  system: permission.system,
});

export const fromPermissionDocument = (doc: PermissionDocument): Permission =>
  new Permission({
    key: doc._id,
    label: doc.label,
    description: doc.description,
    group: doc.group,
    order: doc.order,
    system: doc.system ?? true,
  });
