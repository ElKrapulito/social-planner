import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { DemoDataSeeder } from './demo-data.seeder.js';
import { DemoSeedStateStore } from './demo-seed-state.store.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [UsersModule, TenantsModule, WorkspacesModule, PostsModule],
  providers: [SeedService, DemoDataSeeder, DemoSeedStateStore],
})
export class SeedModule {}
