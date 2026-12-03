import { describe, expect, it } from 'vitest';
import type { PlatformPermission } from '../../../roles/domain/permission.js';
import { makeUser, makeWorkspace } from '../../../../../test/support/fakes.js';
import {
  assertWorkspaceAccess,
  requirePlatformPermission,
  scopedWorkspacesFrom,
} from './admin-scope.js';

const tenantWorkspace = makeWorkspace({
  id: 'workspace-tenant',
  tenantId: 'tenant-1',
});
const managedWorkspace = makeWorkspace({
  id: 'workspace-managed',
  tenantId: 'tenant-2',
  managerIds: ['manager-1'],
});
const unrelated = makeWorkspace({
  id: 'workspace-other',
  tenantId: 'tenant-3',
});
const all = [tenantWorkspace, managedWorkspace, unrelated];

describe('admin scope helpers', () => {
  it('returns every workspace to a superadmin', () => {
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });

    expect(scopedWorkspacesFrom(admin, all)).toEqual(all);
  });

  it('returns tenant and explicitly managed workspaces to a manager', () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });

    expect(scopedWorkspacesFrom(manager, all)).toEqual([
      tenantWorkspace,
      managedWorkspace,
    ]);
  });

  it('uses manager ids rather than memberships for admin workspace scope', () => {
    const worker = makeUser({
      id: 'worker-1',
      tenantId: 'tenant-1',
      globalRole: 'worker',
    });
    const membershipWorkspace = makeWorkspace({
      id: 'workspace-membership',
      tenantId: 'tenant-2',
      memberships: [
        {
          userId: worker.id,
          groupId: 'group-1',
          addedAt: new Date(0),
          addedBy: 'owner-1',
        },
      ],
    });

    expect(scopedWorkspacesFrom(worker, [membershipWorkspace])).toEqual([]);
  });

  it('allows access through tenant membership or workspace management', () => {
    const manager = makeUser({
      id: 'manager-1',
      globalRole: 'manager',
      tenantId: 'tenant-1',
    });
    const explicit = makeUser({ id: 'manager-1', globalRole: 'manager' });
    const admin = makeUser({ id: 'admin-1', globalRole: 'superadmin' });
    const outsider = makeUser({
      id: 'outsider-1',
      globalRole: 'manager',
      tenantId: 'tenant-9',
    });

    expect(() => assertWorkspaceAccess(admin, unrelated)).not.toThrow();
    expect(() => assertWorkspaceAccess(manager, tenantWorkspace)).not.toThrow();
    expect(() =>
      assertWorkspaceAccess(explicit, managedWorkspace),
    ).not.toThrow();
    expect(() => assertWorkspaceAccess(outsider, unrelated)).toThrow(
      'You do not manage this workspace.',
    );
  });

  it('requires the exact platform permission', () => {
    const actor = makeUser({
      id: 'manager-1',
      permissions: ['users:view'],
    });

    expect(() => requirePlatformPermission(actor, 'users:view')).not.toThrow();
    expect(() =>
      requirePlatformPermission(
        actor,
        'users:deactivate' as PlatformPermission,
      ),
    ).toThrow('Your role does not include "users:deactivate".');
  });
});
