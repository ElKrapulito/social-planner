import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspaceAccessService } from './application/workspace-access.service.js';
import { WorkspacesService } from './application/workspaces.service.js';
import { PERMISSION_GROUP_REPOSITORY } from './domain/permission-group.repository.port.js';
import { SOCIAL_ACCOUNT_REPOSITORY } from './domain/social-account.repository.port.js';
import { WORKSPACE_REPOSITORY } from './domain/workspace.repository.port.js';
import { InMemoryPermissionGroupRepository } from './infrastructure/persistence/permission-group.memory.repository.js';
import { MongoPermissionGroupRepository } from './infrastructure/persistence/permission-group.mongo.repository.js';
import { InMemorySocialAccountRepository } from './infrastructure/persistence/social-account.memory.repository.js';
import { MongoSocialAccountRepository } from './infrastructure/persistence/social-account.mongo.repository.js';
import { InMemoryWorkspaceRepository } from './infrastructure/persistence/workspace.memory.repository.js';
import { MongoWorkspaceRepository } from './infrastructure/persistence/workspace.mongo.repository.js';
import { SocialAccountsController } from './adapters/http/social-accounts.controller.js';
import { WorkspacesController } from './adapters/http/workspaces.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [WorkspacesController, SocialAccountsController],
  providers: [
    WorkspacesService,
    WorkspaceAccessService,
    InMemoryWorkspaceRepository,
    MongoWorkspaceRepository,
    InMemoryPermissionGroupRepository,
    MongoPermissionGroupRepository,
    InMemorySocialAccountRepository,
    MongoSocialAccountRepository,
    {
      provide: WORKSPACE_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryWorkspaceRepository,
        mongo: MongoWorkspaceRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [MongoDatabase, InMemoryWorkspaceRepository, MongoWorkspaceRepository],
    },
    {
      provide: PERMISSION_GROUP_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryPermissionGroupRepository,
        mongo: MongoPermissionGroupRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [
        MongoDatabase,
        InMemoryPermissionGroupRepository,
        MongoPermissionGroupRepository,
      ],
    },
    {
      provide: SOCIAL_ACCOUNT_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemorySocialAccountRepository,
        mongo: MongoSocialAccountRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [
        MongoDatabase,
        InMemorySocialAccountRepository,
        MongoSocialAccountRepository,
      ],
    },
  ],
  exports: [
    WorkspacesService,
    WorkspaceAccessService,
    WORKSPACE_REPOSITORY,
    PERMISSION_GROUP_REPOSITORY,
    SOCIAL_ACCOUNT_REPOSITORY,
  ],
})
export class WorkspacesModule {}
