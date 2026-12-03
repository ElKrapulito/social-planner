import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { ScryptPasswordHasher } from '../../../shared/infrastructure/security/scrypt-password-hasher.js';
import { UserPresenter } from '../../../shared/adapters/http/presenters/user.presenter.js';
import { User } from '../../users/domain/user.js';
import { AuthPresenter } from '../adapters/http/presenters/auth.presenter.js';
import { AuthService } from './auth.service.js';

describe('AuthService session version', () => {
  it('signs the current session version into the token without exposing it publicly', async () => {
    const hasher = new ScryptPasswordHasher();
    const user = new User({
      id: 'user-1',
      email: 'user@example.com',
      displayName: 'User',
      passwordHash: await hasher.hash('Password123!'),
      globalRole: 'worker',
      tenantId: null,
      active: true,
      avatarUrl: null,
      sessionVersion: 3,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    const users = {
      findByEmail: vi.fn(async () => user),
    };
    const jwt = new JwtService({
      secret: 'session-version-test-secret',
      signOptions: { expiresIn: '1h' },
    });
    const service = new AuthService(users as never, jwt, hasher);

    const result = await service.login(user.email, 'Password123!');
    const payload = await jwt.verifyAsync<{ sv?: number }>(result.accessToken);

    expect(payload.sv).toBe(3);
    const presenter = new AuthPresenter(new UserPresenter());
    expect(
      presenter.toLoginResponse(result.accessToken, result.user).user,
    ).not.toHaveProperty('sessionVersion');
  });
});
