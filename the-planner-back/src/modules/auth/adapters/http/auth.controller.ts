import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import { Public } from '../../../../shared/adapters/http/public.decorator.js';
import { AuthService } from '../../application/auth.service.js';
import { loginSchema, type LoginDto } from './auth.schemas.js';
import type { User } from '../../../users/domain/user.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body({ schema: loginSchema }) body: LoginDto) {
    return this.auth.login(body.email, body.password);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return { user: user.toPublic() };
  }
}
