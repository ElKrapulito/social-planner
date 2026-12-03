import { Injectable } from '@nestjs/common';
import type { User } from '../../../../modules/users/domain/user.js';

export interface UserResponse {
  id: string;
  email: string;
  displayName: string;
  globalRole: string;
  roleId: string | null;
  tenantId: string | null;
  active: boolean;
  avatarUrl: string | null;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * HTTP representation of a user. Matches the JSON shape previously produced
 * by `User.toPublic()` while making the transport concern explicit.
 */
@Injectable()
export class UserPresenter {
  toResponse(user: User): UserResponse {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      globalRole: user.globalRole,
      roleId: user.roleId,
      tenantId: user.tenantId,
      active: user.active,
      avatarUrl: user.avatarUrl,
      permissions: [...user.permissions],
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
