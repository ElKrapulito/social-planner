import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { PlatformPermission } from '../../../roles/domain/permission.js';
import type { User } from '../../../users/domain/user.js';
import { ADMIN_PERMISSIONS_KEY } from './admin-permissions.decorator.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: User }>();
    const user = request.user;
    if (!user?.active || !user.permissions.includes('platform:access')) {
      throw new ForbiddenException('Admin console access is required.');
    }

    const required =
      this.reflector.getAllAndOverride<PlatformPermission[]>(
        ADMIN_PERMISSIONS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];

    const missing = required.filter(
      (permission) => !user.permissions.includes(permission),
    );
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing permission: ${missing.join(', ')}.`,
      );
    }

    return true;
  }
}
