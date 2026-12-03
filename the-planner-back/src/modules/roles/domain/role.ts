import { newId } from '../../../shared/domain/id.js';
import {
  ALL_PERMISSIONS,
  isPermission,
  type Permission as WorkspacePermission,
} from '../../workspaces/domain/permission.js';
import {
  ALL_PLATFORM_PERMISSIONS,
  isPlatformPermission,
  type PlatformPermission,
} from './permission.js';

export const ROLE_KEYS = ['superadmin', 'manager', 'worker'] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export interface RoleProps {
  id: string;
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

export class Role {
  id: string;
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

  constructor(props: RoleProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.key = props.key;
    this.name = props.name;
    this.description = props.description;
    this.permissions = this.normalizePlatform(props.permissions);
    this.workspacePermissions = this.normalizeWorkspace(
      props.workspacePermissions,
    );
    this.system = props.system;
    this.locked = props.locked;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  private normalizePlatform(permissions: string[]): PlatformPermission[] {
    return [...new Set(permissions.filter(isPlatformPermission))];
  }

  private normalizeWorkspace(permissions: string[]): WorkspacePermission[] {
    return [...new Set(permissions.filter(isPermission))];
  }

  has(permission: PlatformPermission): boolean {
    return this.permissions.includes(permission);
  }

  hasWorkspacePermission(permission: WorkspacePermission): boolean {
    return this.workspacePermissions.includes(permission);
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
    this.permissions = this.normalizePlatform(permissions);
    this.updatedAt = at;
  }

  setWorkspacePermissions(permissions: string[], at = new Date()): void {
    this.workspacePermissions = this.normalizeWorkspace(permissions);
    this.updatedAt = at;
  }


  static create(input: {
    tenantId?: string | null;
    key: string;
    name: string;
    description: string;
    permissions: string[];
    workspacePermissions?: string[];
    system?: boolean;
    locked?: boolean;
  }): Role {
    const now = new Date();
    return new Role({
      id: newId(),
      tenantId: input.tenantId ?? null,
      key: input.key,
      name: input.name.trim(),
      description: input.description.trim(),
      permissions: input.permissions as PlatformPermission[],
      workspacePermissions: (input.workspacePermissions ??
        []) as WorkspacePermission[],
      system: input.system ?? false,
      locked: input.locked ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export interface SystemRoleDefinition {
  key: RoleKey;
  name: string;
  description: string;
  permissions: PlatformPermission[];
  workspacePermissions: WorkspacePermission[];
  locked: boolean;
}

export const SYSTEM_ROLE_DEFINITIONS: SystemRoleDefinition[] = [
  {
    key: 'superadmin',
    name: 'Super admin',
    description:
      'Owns the platform. Unrestricted access to every tenant, workspace, user, role and setting.',
    permissions: ALL_PLATFORM_PERMISSIONS,
    workspacePermissions: ALL_PERMISSIONS,
    locked: true,
  },
  {
    key: 'manager',
    name: 'Manager',
    description:
      'Owns a tenant. Creates workspaces, custom roles and workers, and handles every workspace in the tenant.',
    permissions: [
      'platform:access',
      'stats:view',
      'users:view',
      'users:create',
      'users:update',
      'users:deactivate',
      'roles:view',
      'roles:manage',
      'tenants:view',
      'workspaces:view',
      'workspaces:create',
      'workspaces:update',
      'workspace-members:view',
      'workspace-members:assign',
      'workspace-members:remove',
    ],
    workspacePermissions: ALL_PERMISSIONS,
    locked: false,
  },
  {
    key: 'worker',
    name: 'Worker',
    description:
      'Creates and publishes content inside the workspaces they are assigned to. No admin console access by default.',
    permissions: [],
    workspacePermissions: [],
    locked: false,
  },
];

export const SYSTEM_ROLE_KEY_SET = new Set<string>(ROLE_KEYS);

export const isRoleKey = (value: string): value is RoleKey =>
  (ROLE_KEYS as readonly string[]).includes(value);

export const slugifyRoleKey = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || 'custom-role';
