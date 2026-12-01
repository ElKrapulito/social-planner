import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../../../users/domain/user.js';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    if (!request.user?.isSuperadmin) {
      throw new ForbiddenException('Super admin access is required.');
    }
    return true;
  }
}
