import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { User } from '../../../modules/users/domain/user.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User => {
    const request = context.switchToHttp().getRequest<{ user: User }>();
    return request.user;
  },
);
