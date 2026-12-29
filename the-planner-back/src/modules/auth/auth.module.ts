import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { UsersModule } from '../users/users.module.js';
import { UserPresenter } from '../../shared/adapters/http/presenters/user.presenter.js';
import { AuthService } from './application/auth.service.js';
import { AdminGuard } from './adapters/http/admin.guard.js';
import { AuthController } from './adapters/http/auth.controller.js';
import { AuthPresenter } from './adapters/http/presenters/auth.presenter.js';
import { JwtAuthGuard } from './adapters/http/jwt-auth.guard.js';
import { TenantPermissionsGuard } from './adapters/http/tenant-permissions.guard.js';

const jwtSecret =
  process.env.JWT_SECRET ?? 'the-planner-local-development-secret';
const jwtExpiresIn = (process.env.JWT_EXPIRES_IN ?? '12h') as StringValue;

@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      secret: jwtSecret,
      signOptions: { expiresIn: jwtExpiresIn },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthPresenter,
    UserPresenter,
    AdminGuard,
    TenantPermissionsGuard,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [AdminGuard, TenantPermissionsGuard],
})
export class AuthModule {}
