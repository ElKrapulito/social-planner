import { Module } from '@nestjs/common';
import { UserPresenter } from '../../shared/adapters/http/presenters/user.presenter.js';
import { AuthModule } from '../auth/auth.module.js';
import { PostsModule } from '../posts/posts.module.js';
import { RolesModule } from '../roles/roles.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { AdminRoleAssignmentService } from './application/collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from './application/collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from './application/collaborators/admin-workspace-assignment.service.js';
import { CreateAdminUserUseCase } from './application/use-cases/create-admin-user.use-case.js';
import { CreateAdminWorkspaceUseCase } from './application/use-cases/create-admin-workspace.use-case.js';
import { DeleteRoleUseCase } from './application/use-cases/delete-role.use-case.js';
import { GetAdminStatsUseCase } from './application/use-cases/get-admin-stats.use-case.js';
import { GetAdminWorkspaceUseCase } from './application/use-cases/get-admin-workspace.use-case.js';
import { ListAdminRolesUseCase } from './application/use-cases/list-admin-roles.use-case.js';
import { ListAdminTenantsUseCase } from './application/use-cases/list-admin-tenants.use-case.js';
import { ListAdminUsersUseCase } from './application/use-cases/list-admin-users.use-case.js';
import { ListAdminWorkspacesUseCase } from './application/use-cases/list-admin-workspaces.use-case.js';
import { SetWorkspaceManagersUseCase } from './application/use-cases/set-workspace-managers.use-case.js';
import { UpdateAdminUserUseCase } from './application/use-cases/update-admin-user.use-case.js';
import { ADMIN_REGISTRY } from './domain/admin-registry.port.js';
import { AdminRegistryAdapter } from './infrastructure/persistence/admin-registry.adapter.js';
import { AdminController } from './adapters/http/admin.controller.js';
import { AdminStatsPresenter } from './adapters/http/presenters/admin-stats.presenter.js';
import { AdminUserPresenter } from './adapters/http/presenters/admin-user.presenter.js';
import { AdminWorkspacePresenter } from './adapters/http/presenters/admin-workspace.presenter.js';
import {
  AdminTenantPresenter,
  RolePresenter,
} from './adapters/http/presenters/admin-role-tenant.presenter.js';
import { RolesController } from './adapters/http/roles.controller.js';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    WorkspacesModule,
    PostsModule,
    RolesModule,
    TenantsModule,
  ],
  controllers: [AdminController, RolesController],
  providers: [
    GetAdminStatsUseCase,
    ListAdminUsersUseCase,
    CreateAdminUserUseCase,
    UpdateAdminUserUseCase,
    ListAdminWorkspacesUseCase,
    GetAdminWorkspaceUseCase,
    CreateAdminWorkspaceUseCase,
    SetWorkspaceManagersUseCase,
    ListAdminRolesUseCase,
    DeleteRoleUseCase,
    ListAdminTenantsUseCase,
    AdminRoleAssignmentService,
    AdminUserTenantService,
    AdminWorkspaceAssignmentService,
    AdminRegistryAdapter,
    {
      provide: ADMIN_REGISTRY,
      useExisting: AdminRegistryAdapter,
    },
    UserPresenter,
    AdminUserPresenter,
    AdminWorkspacePresenter,
    AdminStatsPresenter,
    RolePresenter,
    AdminTenantPresenter,
  ],
})
export class AdminModule {}
