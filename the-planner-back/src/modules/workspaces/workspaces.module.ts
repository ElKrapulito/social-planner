import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { UserPresenter } from '../../shared/adapters/http/presenters/user.presenter.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspaceAccessService } from './application/workspace-access.service.js';
import { WorkspaceMemberPolicy } from './application/collaborators/workspace-member-policy.js';
import { AddWorkspaceMemberUseCase } from './application/use-cases/add-workspace-member.use-case.js';
import { CreatePermissionGroupUseCase } from './application/use-cases/create-permission-group.use-case.js';
import { CreateSocialAccountUseCase } from './application/use-cases/create-social-account.use-case.js';
import { CreateWorkspaceForOwnerUseCase } from './application/use-cases/create-workspace-for-owner.use-case.js';
import { CreateWorkspaceUseCase } from './application/use-cases/create-workspace.use-case.js';
import { DeletePermissionGroupUseCase } from './application/use-cases/delete-permission-group.use-case.js';
import { DeleteSocialAccountUseCase } from './application/use-cases/delete-social-account.use-case.js';
import { GetPermissionCatalogUseCase } from './application/use-cases/get-permission-catalog.use-case.js';
import { GetWorkspaceUseCase } from './application/use-cases/get-workspace.use-case.js';
import { ListPermissionGroupsUseCase } from './application/use-cases/list-permission-groups.use-case.js';
import { ListSocialAccountsUseCase } from './application/use-cases/list-social-accounts.use-case.js';
import { ListWorkspaceManagersUseCase } from './application/use-cases/list-workspace-managers.use-case.js';
import { ListWorkspaceMembersUseCase } from './application/use-cases/list-workspace-members.use-case.js';
import { ListWorkspacesUseCase } from './application/use-cases/list-workspaces.use-case.js';
import { RemoveWorkspaceMemberUseCase } from './application/use-cases/remove-workspace-member.use-case.js';
import { SetWorkspaceMemberGroupUseCase } from './application/use-cases/set-workspace-member-group.use-case.js';
import { UpdatePermissionGroupUseCase } from './application/use-cases/update-permission-group.use-case.js';
import { UpdateSocialAccountUseCase } from './application/use-cases/update-social-account.use-case.js';
import { UpdateWorkspaceUseCase } from './application/use-cases/update-workspace.use-case.js';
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
import { WorkspacePresenter } from './adapters/http/presenters/workspace.presenter.js';
import { WorkspacesController } from './adapters/http/workspaces.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [WorkspacesController, SocialAccountsController],
  providers: [
    ListWorkspacesUseCase,
    GetWorkspaceUseCase,
    CreateWorkspaceUseCase,
    CreateWorkspaceForOwnerUseCase,
    UpdateWorkspaceUseCase,
    ListWorkspaceMembersUseCase,
    ListWorkspaceManagersUseCase,
    AddWorkspaceMemberUseCase,
    SetWorkspaceMemberGroupUseCase,
    RemoveWorkspaceMemberUseCase,
    ListPermissionGroupsUseCase,
    CreatePermissionGroupUseCase,
    UpdatePermissionGroupUseCase,
    DeletePermissionGroupUseCase,
    ListSocialAccountsUseCase,
    CreateSocialAccountUseCase,
    UpdateSocialAccountUseCase,
    DeleteSocialAccountUseCase,
    GetPermissionCatalogUseCase,
    WorkspaceAccessService,
    WorkspaceMemberPolicy,
    WorkspacePresenter,
    UserPresenter,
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
      inject: [
        MongoDatabase,
        InMemoryWorkspaceRepository,
        MongoWorkspaceRepository,
      ],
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
    CreateWorkspaceForOwnerUseCase,
    WorkspaceAccessService,
    WORKSPACE_REPOSITORY,
    PERMISSION_GROUP_REPOSITORY,
    SOCIAL_ACCOUNT_REPOSITORY,
  ],
})
export class WorkspacesModule {}
