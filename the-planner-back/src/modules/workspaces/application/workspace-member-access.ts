import type { User } from '../../users/domain/user.js';
import type { PermissionGroup } from '../domain/permission-group.js';
import type { Workspace } from '../domain/workspace.js';
import type { MemberView } from './workspace.types.js';

/**
 * The same two-source union WorkspaceAccessService applies to members:
 * the workspace group plus the tenant role's workspace baseline, but only
 * while the workspace and the user belong to the same tenant.
 */
export function memberAccess(
  member: User,
  workspace: Workspace,
  group: PermissionGroup | null,
): Pick<
  MemberView,
  | 'platformRole'
  | 'groupPermissions'
  | 'roleGrantedPermissions'
  | 'effectivePermissions'
> {
  const groupPermissions = [...(group?.permissions ?? [])];
  const tenantPermissions =
    workspace.tenantId !== null && workspace.tenantId === member.tenantId
      ? [...new Set(member.workspacePermissions)]
      : [];
  return {
    platformRole: member.globalRole,
    groupPermissions,
    roleGrantedPermissions: tenantPermissions.filter(
      (permission) => !groupPermissions.includes(permission),
    ),
    effectivePermissions: [
      ...new Set([...groupPermissions, ...tenantPermissions]),
    ],
  };
}

export function isTenantManager(
  candidate: User,
  workspace: Workspace,
): boolean {
  return (
    candidate.isManager &&
    workspace.tenantId !== null &&
    candidate.tenantId === workspace.tenantId
  );
}
