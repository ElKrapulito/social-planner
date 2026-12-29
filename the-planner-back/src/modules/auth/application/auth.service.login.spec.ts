import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import {
  createUsersService,
  FakePasswordHasher,
  makeUser,
} from '../../../../test/support/fakes.js';
import { AuthService } from './auth.service.js';

function harness(user = makeUser({ id: 'user-1' })) {
  const users = createUsersService({ users: [user] });
  const hasher = new FakePasswordHasher();
  const verify = vi.spyOn(hasher, 'verify');
  const jwt = new JwtService({
    secret: 'auth-service-test-secret',
    signOptions: { expiresIn: '1h' },
  });
  return {
    user,
    users,
    hasher,
    verify,
    service: new AuthService(users.service, jwt, hasher),
    jwt,
  };
}

describe('AuthService login', () => {
  it('returns the user and signs the identity claims into the token', async () => {
    const user = makeUser({
      id: 'user-1',
      email: 'maya@example.com',
      displayName: 'Maya',
      globalRole: 'manager',
      tenantId: 'tenant-1',
      sessionVersion: 4,
    });
    user.setPasswordHash('hashed:Password123!');
    const h = harness(user);

    const result = await h.service.login('maya@example.com', 'Password123!');
    const payload = await h.jwt.verifyAsync<{
      sub: string;
      email: string;
      role: string;
      sv: number;
      exp: number;
    }>(result.accessToken);

    expect(result.user.id).toBe(user.id);
    expect(payload).toMatchObject({
      sub: 'user-1',
      email: 'maya@example.com',
      role: 'manager',
      sv: 4,
    });
    expect(payload.exp).toBeGreaterThan(Date.now() / 1000);
    expect(h.verify).toHaveBeenCalledWith(
      'Password123!',
      'hashed:Password123!',
    );
  });

  it('rejects unknown emails with the same generic message', async () => {
    const h = harness();

    await expect(
      h.service.login('nobody@example.com', 'Password123!'),
    ).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Email or password is incorrect.',
    });
    expect(h.verify).not.toHaveBeenCalled();
  });

  it('rejects inactive accounts before checking the password', async () => {
    const user = makeUser({ id: 'user-1', active: false });
    user.setPasswordHash('hashed:Password123!');
    const h = harness(user);

    await expect(
      h.service.login('user-1@example.com', 'Password123!'),
    ).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Email or password is incorrect.',
    });
    expect(h.verify).not.toHaveBeenCalled();
  });

  it('rejects a wrong password', async () => {
    const user = makeUser({ id: 'user-1' });
    user.setPasswordHash('hashed:Password123!');
    const h = harness(user);

    await expect(
      h.service.login('user-1@example.com', 'WrongPassword!'),
    ).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Email or password is incorrect.',
    });
  });
});
