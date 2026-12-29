import type { PlatformPermission } from '../../roles/domain/permission.js';
import type { Permission as WorkspacePermission } from '../../workspaces/domain/permission.js';

export type GlobalRole = string;

export interface UserProps {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole;
  roleId?: string | null;
  tenantId?: string | null;
  active: boolean;
  avatarUrl: string | null;
  sessionVersion?: number;
  permissions?: PlatformPermission[];
  workspacePermissions?: WorkspacePermission[];
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole;
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  sessionVersion: number;
  permissions: PlatformPermission[];
  workspacePermissions: WorkspacePermission[];
  createdAt: Date;
  updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email;
    this.displayName = props.displayName;
    this.passwordHash = props.passwordHash;
    this.globalRole = props.globalRole;
    this.roleId = props.roleId ?? null;
    this.tenantId = props.tenantId ?? null;
    this.active = props.active;
    this.avatarUrl = props.avatarUrl;
    this.sessionVersion = props.sessionVersion ?? 0;
    this.permissions = props.permissions ?? [];
    this.workspacePermissions = props.workspacePermissions ?? [];
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get isSuperadmin(): boolean {
    return this.globalRole === 'superadmin' && this.active;
  }

  get isManager(): boolean {
    return this.globalRole === 'manager' && this.active;
  }

  get isWorker(): boolean {
    return this.globalRole === 'worker' && this.active;
  }

  hasPermission(permission: PlatformPermission): boolean {
    return this.permissions.includes(permission);
  }

  setPermissions(permissions: PlatformPermission[]): void {
    this.permissions = [...permissions];
  }

  setWorkspacePermissions(permissions: WorkspacePermission[]): void {
    this.workspacePermissions = [...permissions];
  }

  setRole(roleId: string, key: string, at = new Date()): void {
    this.roleId = roleId;
    this.globalRole = key;
    this.updatedAt = at;
  }

  setTenant(tenantId: string | null, at = new Date()): void {
    this.tenantId = tenantId;
    this.updatedAt = at;
  }

  rename(displayName: string, at = new Date()): void {
    this.displayName = displayName.trim();
    this.updatedAt = at;
  }

  setAvatar(url: string | null, at = new Date()): void {
    this.avatarUrl = url;
    this.updatedAt = at;
  }

  setGlobalRole(role: GlobalRole, at = new Date()): void {
    this.globalRole = role;
    this.updatedAt = at;
  }

  setActive(active: boolean, at = new Date()): void {
    this.active = active;
    this.updatedAt = at;
  }

  setPasswordHash(hash: string, at = new Date()): void {
    this.passwordHash = hash;
    this.updatedAt = at;
  }

  /**
   * Invalidates every JWT issued for this account. Tokens carry the version
   * they were signed with, so an old token stops matching after a credential
   * or active-state change.
   */
  incrementSessionVersion(at = new Date()): void {
    this.sessionVersion += 1;
    this.updatedAt = at;
  }

}
