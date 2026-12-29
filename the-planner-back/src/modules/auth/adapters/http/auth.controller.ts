import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import { Public } from '../../../../shared/adapters/http/public.decorator.js';
import { AuthService } from '../../application/auth.service.js';
import { loginSchema, type LoginDto } from './auth.schemas.js';
import { AuthPresenter } from './presenters/auth.presenter.js';
import type { User } from '../../../users/domain/user.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly presenter: AuthPresenter,
  ) {}

  @Public()
  @Post('login')
  async login(@Body({ schema: loginSchema }) body: LoginDto) {
    const result = await this.auth.login(body.email, body.password);
    return this.presenter.toLoginResponse(result.accessToken, result.user);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return this.presenter.toMeResponse(user);
  }
}
