import { forbidden } from '../../../../shared/domain/errors.js';
import type { PlatformPermission } from '../../../roles/domain/permission.js';
import type { User } from '../../../users/domain/user.js';
import type { Workspace } from '../../../workspaces/domain/workspace.js';

export function scopedWorkspacesFrom(
  actor: User,
  workspaces: Workspace[],
): Workspace[] {
  if (actor.isSuperadmin) {
    return workspaces;
  }
  return workspaces.filter(
    (workspace) =>
      (actor.tenantId !== null && workspace.tenantId === actor.tenantId) ||
      workspace.isManager(actor.id),
  );
}

export function assertWorkspaceAccess(actor: User, workspace: Workspace): void {
  if (actor.isSuperadmin) {
    return;
  }
  const inTenant =
    actor.tenantId !== null && workspace.tenantId === actor.tenantId;
  if (!inTenant && !workspace.isManager(actor.id)) {
    throw forbidden('You do not manage this workspace.');
  }
}

export function requirePlatformPermission(
  actor: User,
  permission: PlatformPermission,
): void {
  if (!actor.hasPermission(permission)) {
    throw forbidden(`Your role does not include "${permission}".`);
  }
}
