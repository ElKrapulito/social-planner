import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [UsersModule, WorkspacesModule, PostsModule],
  providers: [SeedService],
})
export class SeedModule {}
