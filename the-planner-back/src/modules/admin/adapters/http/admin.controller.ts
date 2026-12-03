import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import { UserPresenter } from '../../../../shared/adapters/http/presenters/user.presenter.js';
import type { User } from '../../../users/domain/user.js';
import { AdminGuard } from '../../../auth/adapters/http/admin.guard.js';
import { RequireAdminPermissions } from '../../../auth/adapters/http/admin-permissions.decorator.js';
import { CreateAdminUserUseCase } from '../../application/use-cases/create-admin-user.use-case.js';
import { CreateAdminWorkspaceUseCase } from '../../application/use-cases/create-admin-workspace.use-case.js';
import { GetAdminStatsUseCase } from '../../application/use-cases/get-admin-stats.use-case.js';
import { GetAdminWorkspaceUseCase } from '../../application/use-cases/get-admin-workspace.use-case.js';
import { ListAdminUsersUseCase } from '../../application/use-cases/list-admin-users.use-case.js';
import { ListAdminWorkspacesUseCase } from '../../application/use-cases/list-admin-workspaces.use-case.js';
import { SetWorkspaceManagersUseCase } from '../../application/use-cases/set-workspace-managers.use-case.js';
import { UpdateAdminUserUseCase } from '../../application/use-cases/update-admin-user.use-case.js';
import { AdminStatsPresenter } from './presenters/admin-stats.presenter.js';
import { AdminUserPresenter } from './presenters/admin-user.presenter.js';
import { AdminWorkspacePresenter } from './presenters/admin-workspace.presenter.js';
import {
  createAdminUserSchema,
  createAdminWorkspaceSchema,
  listUsersQuerySchema,
  setWorkspaceManagersSchema,
  updateAdminUserSchema,
  type CreateAdminUserDto,
  type CreateAdminWorkspaceDto,
  type ListUsersQuery,
  type SetWorkspaceManagersDto,
  type UpdateAdminUserDto,
} from './admin.schemas.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly stats: GetAdminStatsUseCase,
    private readonly listUsers: ListAdminUsersUseCase,
    private readonly createUser: CreateAdminUserUseCase,
    private readonly updateUser: UpdateAdminUserUseCase,
    private readonly listWorkspaces: ListAdminWorkspacesUseCase,
    private readonly createWorkspace: CreateAdminWorkspaceUseCase,
    private readonly workspaceDetail: GetAdminWorkspaceUseCase,
    private readonly setManagers: SetWorkspaceManagersUseCase,
    private readonly userPresenter: UserPresenter,
    private readonly statsPresenter: AdminStatsPresenter,
    private readonly adminUserPresenter: AdminUserPresenter,
    private readonly adminWorkspacePresenter: AdminWorkspacePresenter,
  ) {}

  @Get('stats')
  @RequireAdminPermissions('stats:view')
  async getStats(@CurrentUser() actor: User) {
    const stats = await this.stats.execute(actor);
    return this.statsPresenter.toResponse(stats);
  }

  @Get('users')
  @RequireAdminPermissions('users:view')
  async users(
    @CurrentUser() actor: User,
    @Query({ schema: listUsersQuerySchema }) query: ListUsersQuery,
  ) {
    const rows = await this.listUsers.execute(actor, query.search);
    return this.adminUserPresenter.toListResponse(rows);
  }

  @Post('users')
  @RequireAdminPermissions('users:create')
  async createAdminUser(
    @CurrentUser() actor: User,
    @Body({ schema: createAdminUserSchema }) body: CreateAdminUserDto,
  ) {
    const user = await this.createUser.execute(actor, body);
    return this.userPresenter.toResponse(user);
  }

  @Patch('users/:id')
  @RequireAdminPermissions('users:update')
  async updateAdminUser(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: updateAdminUserSchema }) body: UpdateAdminUserDto,
  ) {
    const user = await this.updateUser.execute(actor, id, body);
    return this.userPresenter.toResponse(user);
  }

  @Get('workspaces')
  @RequireAdminPermissions('workspaces:view')
  async workspaces(@CurrentUser() actor: User) {
    const rows = await this.listWorkspaces.execute(actor);
    return this.adminWorkspacePresenter.toListResponse(rows);
  }

  @Post('workspaces')
  @RequireAdminPermissions('workspaces:create')
  async createAdminWorkspace(
    @CurrentUser() actor: User,
    @Body({ schema: createAdminWorkspaceSchema })
    body: CreateAdminWorkspaceDto,
  ) {
    const workspace = await this.createWorkspace.execute(actor, body);
    return this.adminWorkspacePresenter.toCreated(workspace);
  }

  @Get('workspaces/:id')
  @RequireAdminPermissions('workspaces:view')
  async workspace(@CurrentUser() actor: User, @Param('id') id: string) {
    const detail = await this.workspaceDetail.execute(actor, id);
    return this.adminWorkspacePresenter.toDetail(detail);
  }

  @Patch('workspaces/:id/managers')
  @RequireAdminPermissions('workspaces:assign-managers')
  setWorkspaceManagers(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: setWorkspaceManagersSchema })
    body: SetWorkspaceManagersDto,
  ) {
    return this.setManagers.execute(actor, id, body);
  }
}
