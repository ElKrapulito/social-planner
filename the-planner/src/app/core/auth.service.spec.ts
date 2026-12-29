import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import type { User } from './models';

function user(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'manager@studio.com',
    displayName: 'Manager',
    globalRole: 'manager',
    roleId: 'role-manager',
    tenantId: 'tenant-1',
    active: true,
    avatarUrl: null,
    permissions: ['users:view', 'users:update'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('AuthService tenant permissions', () => {
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
  });

  it('exposes the signed-in user permissions and checks them', () => {
    auth.user.set(user());

    expect(auth.permissions()).toEqual(['users:view', 'users:update']);
    expect(auth.can('users:view')).toBe(true);
    expect(auth.can('users:create')).toBe(false);
  });

  it('lets super admins through regardless of the materialized list', () => {
    auth.user.set(user({ globalRole: 'superadmin', permissions: [] }));

    expect(auth.can('workspace-members:assign')).toBe(true);
  });
});
