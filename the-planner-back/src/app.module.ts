import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';
import { SecurityModule } from './shared/infrastructure/security/security.module.js';
import { DomainErrorFilter } from './shared/adapters/http/domain-error.filter.js';
import { AppController } from './app.controller.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WorkspacesModule } from './modules/workspaces/workspaces.module.js';
import { PostsModule } from './modules/posts/posts.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { SeedModule } from './modules/seed/seed.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { TenantsModule } from './modules/tenants/tenants.module.js';

@Module({
  imports: [
    DatabaseModule,
    SecurityModule,
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    WorkspacesModule,
    PostsModule,
    AdminModule,
    RolesModule,
    TenantsModule,
    SeedModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: DomainErrorFilter,
    },
  ],
})
export class AppModule {}
