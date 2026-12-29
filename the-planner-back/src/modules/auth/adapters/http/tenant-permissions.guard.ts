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
import { TENANT_PERMISSIONS_KEY } from './tenant-permissions.decorator.js';

/**
 * Guards routes that a tenant member uses from the planner itself. It requires
 * an active account attached to a tenant and the permissions declared on the
 * route, but intentionally does not require `platform:access`: the tenant
 * people surface is not the admin console.
 */
@Injectable()
export class TenantPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: User }>();
    const user = request.user;
    if (!user?.active || !user.tenantId) {
      throw new ForbiddenException('Tenant access is required.');
    }

    const required =
      this.reflector.getAllAndOverride<PlatformPermission[]>(
        TENANT_PERMISSIONS_KEY,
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
