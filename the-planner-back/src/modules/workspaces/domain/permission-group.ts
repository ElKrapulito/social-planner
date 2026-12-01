import { newId } from '../../../shared/domain/id.js';
import { ALL_PERMISSIONS, isPermission, type Permission } from './permission.js';

export interface PermissionGroupProps {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class PermissionGroup {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: PermissionGroupProps) {
    this.id = props.id;
    this.workspaceId = props.workspaceId;
    this.name = props.name;
    this.description = props.description;
    this.permissions = this.normalize(props.permissions);
    this.system = props.system;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  private normalize(permissions: string[]): Permission[] {
    const valid = permissions.filter(isPermission);
    return [...new Set(valid)];
  }

  has(permission: Permission): boolean {
    return this.permissions.includes(permission);
  }

  rename(name: string, at = new Date()): void {
    this.name = name.trim();
    this.updatedAt = at;
  }

  setDescription(description: string, at = new Date()): void {
    this.description = description.trim();
    this.updatedAt = at;
  }

  setPermissions(permissions: string[], at = new Date()): void {
    this.permissions = this.normalize(permissions);
    this.updatedAt = at;
  }

  static create(input: {
    workspaceId: string;
    name: string;
    description?: string;
    permissions: string[];
    system?: boolean;
  }): PermissionGroup {
    const now = new Date();
    return new PermissionGroup({
      id: newId(),
      workspaceId: input.workspaceId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      permissions: input.permissions.length ? [...input.permissions] as Permission[] : ALL_PERMISSIONS,
      system: input.system ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }
}
