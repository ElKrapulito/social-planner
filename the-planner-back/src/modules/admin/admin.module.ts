import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PostsModule } from '../posts/posts.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { AdminService } from './application/admin.service.js';
import { AdminController } from './adapters/http/admin.controller.js';

@Module({
  imports: [AuthModule, UsersModule, WorkspacesModule, PostsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
