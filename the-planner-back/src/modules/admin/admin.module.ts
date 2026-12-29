import { Module } from '@nestjs/common';
import { UserPresenter } from '../../shared/adapters/http/presenters/user.presenter.js';
import { AuthModule } from '../auth/auth.module.js';
import { PostsModule } from '../posts/posts.module.js';
import { RolesModule } from '../roles/roles.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { AdminQueryService } from './application/admin-query.service.js';
import { AdminRoleTenantService } from './application/admin-role-tenant.service.js';
import { AdminUserService } from './application/admin-user.service.js';
import { AdminWorkspaceService } from './application/admin-workspace.service.js';
import { TenantPeopleService } from './application/tenant-people.service.js';
import { AdminRoleAssignmentService } from './application/collaborators/admin-role-assignment.service.js';
import { AdminUserTenantService } from './application/collaborators/admin-user-tenant.service.js';
import { AdminWorkspaceAssignmentService } from './application/collaborators/admin-workspace-assignment.service.js';
import { ADMIN_REGISTRY } from './domain/admin-registry.port.js';
import { AdminRegistryAdapter } from './infrastructure/persistence/admin-registry.adapter.js';
import { AdminController } from './adapters/http/admin.controller.js';
import { TenantPeopleController } from './adapters/http/tenant-people.controller.js';
import { AdminStatsPresenter } from './adapters/http/presenters/admin-stats.presenter.js';
import { AdminUserPresenter } from './adapters/http/presenters/admin-user.presenter.js';
import { AdminWorkspacePresenter } from './adapters/http/presenters/admin-workspace.presenter.js';
import {
  AdminTenantPresenter,
  RolePresenter,
} from './adapters/http/presenters/admin-role-tenant.presenter.js';
import { TenantPeoplePresenter } from './adapters/http/presenters/tenant-people.presenter.js';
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
  controllers: [AdminController, TenantPeopleController, RolesController],
  providers: [
    AdminQueryService,
    AdminUserService,
    AdminWorkspaceService,
    AdminRoleTenantService,
    TenantPeopleService,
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
    TenantPeoplePresenter,
  ],
})
export class AdminModule {}
