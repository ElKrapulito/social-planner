import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../../../../shared/adapters/http/public.decorator.js';
import { UsersService } from '../../../users/application/users.service.js';
import type { User } from '../../../users/domain/user.js';

interface TokenPayload {
  sub: string;
  email: string;
  role: string;
  /** Session version at signing time. Tokens issued before this existed are version 0. */
  sv?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: User }>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Sign in to continue.');
    }

    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(header.slice(7));
      const user = await this.users.getById(payload.sub);
      if (!user.active) {
        throw new UnauthorizedException('This account is disabled.');
      }
      if ((payload.sv ?? 0) !== user.sessionVersion) {
        throw new UnauthorizedException(
          'Your session is no longer valid. Sign in again.',
        );
      }
      request.user = user;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Your session expired. Sign in again.');
    }
  }
}
