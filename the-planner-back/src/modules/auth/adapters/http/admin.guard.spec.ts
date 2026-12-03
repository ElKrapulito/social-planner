import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { PlatformPermission } from '../../../roles/domain/permission.js';
import { makeUser } from '../../../../../test/support/fakes.js';
import { AdminGuard } from './admin.guard.js';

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
  return { guard: new AdminGuard(reflector), context };
}

describe('AdminGuard', () => {
  it('rejects anonymous, inactive and non-console accounts', () => {
    const anonymous = harness(undefined);
    expect(() => anonymous.guard.canActivate(anonymous.context)).toThrow(
      ForbiddenException,
    );

    const inactive = harness(
      makeUser({
        id: 'user-1',
        active: false,
        permissions: ['platform:access'],
      }),
    );
    expect(() => inactive.guard.canActivate(inactive.context)).toThrow(
      'Admin console access is required.',
    );

    const worker = harness(makeUser({ id: 'worker-1' }));
    expect(() => worker.guard.canActivate(worker.context)).toThrow(
      'Admin console access is required.',
    );
  });

  it('allows console users without route-specific permissions', () => {
    const { guard, context } = harness(
      makeUser({ id: 'admin-1', permissions: ['platform:access'] }),
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('requires every declared platform permission', () => {
    const allowed = harness(
      makeUser({
        id: 'admin-1',
        permissions: ['platform:access', 'users:view', 'users:update'],
      }),
      ['users:view'],
    );
    expect(allowed.guard.canActivate(allowed.context)).toBe(true);

    const denied = harness(
      makeUser({
        id: 'admin-1',
        permissions: ['platform:access', 'users:view'],
      }),
      ['users:view', 'users:update', 'roles:manage'],
    );
    expect(() => denied.guard.canActivate(denied.context)).toThrow(
      'Missing permission: users:update, roles:manage.',
    );
  });
});
