import { describe, expect, it } from 'vitest';
import type { TenantDirectoryUser } from '../../core/models';
import {
  canAssignTenantUserWorkspaces,
  canEditTenantUser,
  isPrivilegedTenantUser,
  isTenantPeopleMode,
  matchesTenantUserSearch,
} from './tenant-people-access';

const viewerId = 'viewer-1';
const tenantId = 'tenant-1';

function tenantUser(overrides: Partial<TenantDirectoryUser> = {}): TenantDirectoryUser {
  return {
    id: 'user-1',
    email: 'worker@studio.com',
    displayName: 'Worker One',
    globalRole: 'worker',
    roleId: 'role-worker',
    tenantId,
    active: true,
    avatarUrl: null,
    roleName: 'Worker',
    workspaceMemberships: [],
    ...overrides,
  };
}

describe('tenant people access', () => {
  it('activates tenant mode only with users:view and a tenant', () => {
    expect(isTenantPeopleMode({ tenantId, permissions: ['users:view'] })).toBe(true);
    expect(isTenantPeopleMode({ tenantId, permissions: [] })).toBe(false);
    expect(isTenantPeopleMode({ tenantId: null, permissions: ['users:view'] })).toBe(false);
    expect(isTenantPeopleMode(null)).toBe(false);
  });

  it('treats managers and super admins as privileged targets', () => {
    expect(isPrivilegedTenantUser({ globalRole: 'manager' })).toBe(true);
    expect(isPrivilegedTenantUser({ globalRole: 'superadmin' })).toBe(true);
    expect(isPrivilegedTenantUser({ globalRole: 'worker' })).toBe(false);
    expect(isPrivilegedTenantUser({ globalRole: 'editor' })).toBe(false);
  });

  it('allows editing attached non-privileged users with users:update', () => {
    const target = tenantUser();
    expect(canEditTenantUser(viewerId, ['users:update'], target, tenantId)).toBe(true);
    expect(canEditTenantUser(viewerId, [], target, tenantId)).toBe(false);
    expect(canEditTenantUser(target.id, ['users:update'], target, tenantId)).toBe(false);
    expect(
      canEditTenantUser(viewerId, ['users:update'], tenantUser({ tenantId: null }), tenantId),
    ).toBe(false);
    expect(
      canEditTenantUser(viewerId, ['users:update'], tenantUser({ tenantId: 'tenant-2' }), tenantId),
    ).toBe(false);
    expect(
      canEditTenantUser(
        viewerId,
        ['users:update'],
        tenantUser({ globalRole: 'manager' }),
        tenantId,
      ),
    ).toBe(false);
    expect(
      canEditTenantUser(
        viewerId,
        ['users:update'],
        tenantUser({ globalRole: 'superadmin' }),
        tenantId,
      ),
    ).toBe(false);
  });

  it('allows workspace assignment only for attached non-privileged users', () => {
    expect(
      canAssignTenantUserWorkspaces(
        viewerId,
        ['workspace-members:assign'],
        tenantUser(),
        tenantId,
      ),
    ).toBe(true);
    expect(
      canAssignTenantUserWorkspaces(
        viewerId,
        ['workspace-members:assign'],
        tenantUser({ tenantId: null }),
        tenantId,
      ),
    ).toBe(false);
    expect(
      canAssignTenantUserWorkspaces(
        viewerId,
        ['workspace-members:assign'],
        tenantUser({ tenantId: 'tenant-2' }),
        tenantId,
      ),
    ).toBe(false);
    expect(
      canAssignTenantUserWorkspaces(viewerId, [], tenantUser(), tenantId),
    ).toBe(false);
    expect(
      canAssignTenantUserWorkspaces(
        'user-1',
        ['workspace-members:assign'],
        tenantUser({ id: 'user-1' }),
        tenantId,
      ),
    ).toBe(false);
    expect(
      canAssignTenantUserWorkspaces(
        viewerId,
        ['workspace-members:assign'],
        tenantUser({ globalRole: 'manager' }),
        tenantId,
      ),
    ).toBe(false);
  });

  it('searches display names and emails case-insensitively', () => {
    const target = tenantUser({ displayName: 'Ada Lovelace', email: 'Ada@Studio.com' });
    expect(matchesTenantUserSearch(target, '')).toBe(true);
    expect(matchesTenantUserSearch(target, 'lovelace')).toBe(true);
    expect(matchesTenantUserSearch(target, 'STUDIO')).toBe(true);
    expect(matchesTenantUserSearch(target, 'grace')).toBe(false);
  });
});
