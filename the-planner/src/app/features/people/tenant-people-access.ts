import type { TenantDirectoryUser } from '../../core/models';

export interface TenantPeopleViewer {
  tenantId: string | null;
  permissions: string[];
}

/**
 * The tenant directory replaces the workspace roster only for users who can
 * both view platform users and belong to a tenant.
 */
export function isTenantPeopleMode(viewer: TenantPeopleViewer | null | undefined): boolean {
  return Boolean(viewer?.tenantId && viewer.permissions?.includes('users:view'));
}

export function isPrivilegedTenantUser(target: Pick<TenantDirectoryUser, 'globalRole'>): boolean {
  return target.globalRole === 'manager' || target.globalRole === 'superadmin';
}

/** Tenant managers and super admins are visible in the directory but read-only. */
export function canEditTenantUser(
  viewerId: string | null | undefined,
  permissions: readonly string[],
  target: TenantDirectoryUser,
  tenantId: string | null,
): boolean {
  return Boolean(
    tenantId &&
    target.tenantId === tenantId &&
    target.id !== viewerId &&
    permissions.includes('users:update') &&
    !isPrivilegedTenantUser(target),
  );
}

/** Workspace assignment is available only for members of the same tenant. */
export function canAssignTenantUserWorkspaces(
  viewerId: string | null | undefined,
  permissions: readonly string[],
  target: TenantDirectoryUser,
  tenantId: string | null,
): boolean {
  return Boolean(
    tenantId &&
    target.tenantId === tenantId &&
    target.id !== viewerId &&
    permissions.includes('workspace-members:assign') &&
    !isPrivilegedTenantUser(target),
  );
}

export function matchesTenantUserSearch(
  target: Pick<TenantDirectoryUser, 'displayName' | 'email'>,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return (
    target.displayName.toLowerCase().includes(needle) || target.email.toLowerCase().includes(needle)
  );
}
