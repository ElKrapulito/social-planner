import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { PlatformPermission } from '../../../roles/domain/permission.js';
import { makeUser } from '../../../../../test/support/fakes.js';
import { TenantPermissionsGuard } from './tenant-permissions.guard.js';

function harness(
  user: ReturnType<typeof makeUser> | undefined,
  required: PlatformPermission[] = [],
) {
  const reflector = {
    getAllAndOverride: vi.fn(() => required),
  } as unknown as Reflector;
  const request = { user };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { guard: new TenantPermissionsGuard(reflector), context };
}

describe('TenantPermissionsGuard', () => {
  it('rejects anonymous, inactive and tenant-less accounts', () => {
    const anonymous = harness(undefined);
    expect(() => anonymous.guard.canActivate(anonymous.context)).toThrow(
      ForbiddenException,
    );

    const inactive = harness(
      makeUser({
        id: 'user-1',
        tenantId: 'tenant-1',
        active: false,
        permissions: ['users:view'],
      }),
    );
    expect(() => inactive.guard.canActivate(inactive.context)).toThrow(
      'Tenant access is required.',
    );

    const tenantless = harness(
      makeUser({
        id: 'user-2',
        tenantId: null,
        permissions: ['users:view'],
      }),
    );
    expect(() => tenantless.guard.canActivate(tenantless.context)).toThrow(
      'Tenant access is required.',
    );
  });

  it('allows tenant users without admin console access', () => {
    const { guard, context } = harness(
      makeUser({
        id: 'worker-1',
        tenantId: 'tenant-1',
        permissions: ['users:view'],
      }),
      ['users:view'],
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('requires every declared platform permission', () => {
    const allowed = harness(
      makeUser({
        id: 'manager-1',
        tenantId: 'tenant-1',
        permissions: ['users:view', 'users:update'],
      }),
      ['users:view'],
    );
    expect(allowed.guard.canActivate(allowed.context)).toBe(true);

    const denied = harness(
      makeUser({
        id: 'manager-1',
        tenantId: 'tenant-1',
        permissions: ['users:view'],
      }),
      ['users:view', 'users:update', 'users:deactivate'],
    );
    expect(() => denied.guard.canActivate(denied.context)).toThrow(
      'Missing permission: users:update, users:deactivate.',
    );
  });
});
