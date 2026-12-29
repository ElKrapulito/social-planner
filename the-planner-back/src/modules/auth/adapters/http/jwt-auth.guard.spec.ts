import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { User } from '../../../users/domain/user.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function makeUser(input: { sessionVersion: number; active?: boolean }): User {
  return new User({
    id: 'user-1',
    email: 'user@example.com',
    displayName: 'User',
    passwordHash: 'hash',
    globalRole: 'worker',
    tenantId: null,
    active: input.active ?? true,
    avatarUrl: null,
    sessionVersion: input.sessionVersion,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
}

function makeHarness(
  user: User,
  payload: { sv?: number },
  options: {
    publicRoute?: boolean;
    authorization?: string;
    verifyError?: Error;
  } = {},
) {
  const reflector = {
    getAllAndOverride: vi.fn(() => options.publicRoute ?? false),
  } as unknown as Reflector;
  const jwt = {
    verifyAsync: vi.fn(async () => {
      if (options.verifyError) {
        throw options.verifyError;
      }
      return {
        sub: user.id,
        email: user.email,
        role: user.globalRole,
        ...payload,
      };
    }),
  } as unknown as JwtService;
  const users = {
    getById: vi.fn(async () => user),
  };
  const request = {
    headers: {
      authorization: options.authorization ?? 'Bearer signed-token',
    },
    user: undefined as User | undefined,
  };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  return {
    guard: new JwtAuthGuard(reflector, jwt, users as never),
    request,
    context,
  };
}

describe('JwtAuthGuard session version', () => {
  it('accepts a token signed with the current session version', async () => {
    const user = makeUser({ sessionVersion: 2 });
    const { guard, request, context } = makeHarness(user, { sv: 2 });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBe(user);
  });

  it('rejects a token issued before a password change', async () => {
    const user = makeUser({ sessionVersion: 1 });
    const { guard, context } = makeHarness(user, { sv: 0 });

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Your session is no longer valid. Sign in again.',
    );
  });

  it('rejects a token issued before deactivation and reactivation', async () => {
    const user = makeUser({ sessionVersion: 1 });
    const { guard, context } = makeHarness(user, { sv: 0 });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('treats tokens without sv as version 0 for existing sessions', async () => {
    const user = makeUser({ sessionVersion: 0 });
    const { guard, context } = makeHarness(user, {});

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});

describe('JwtAuthGuard request handling', () => {
  it('allows public routes without an authorization header', async () => {
    const user = makeUser({ sessionVersion: 0 });
    const { guard, context } = makeHarness(user, {}, {
      publicRoute: true,
      authorization: '',
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects missing or non-Bearer authorization headers', async () => {
    const user = makeUser({ sessionVersion: 0 });
    const missing = makeHarness(user, {}, { authorization: '' });

    await expect(
      missing.guard.canActivate(missing.context),
    ).rejects.toThrow('Sign in to continue.');

    const basic = makeHarness(user, {}, { authorization: 'Basic abc' });
    await expect(basic.guard.canActivate(basic.context)).rejects.toThrow(
      'Sign in to continue.',
    );
  });

  it('rejects a token whose account was disabled after signing', async () => {
    const user = makeUser({ sessionVersion: 0, active: false });
    const { guard, context } = makeHarness(user, { sv: 0 });

    await expect(guard.canActivate(context)).rejects.toThrow(
      'This account is disabled.',
    );
  });

  it('normalizes token verification failures to an expired session', async () => {
    const user = makeUser({ sessionVersion: 0 });
    const { guard, context } = makeHarness(user, {}, {
      verifyError: new Error('invalid signature'),
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Your session expired. Sign in again.',
    );
  });
});
