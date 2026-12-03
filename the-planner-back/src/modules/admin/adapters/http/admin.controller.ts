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
import { AdminQueryService } from '../../application/admin-query.service.js';
import { AdminUserService } from '../../application/admin-user.service.js';
import { AdminWorkspaceService } from '../../application/admin-workspace.service.js';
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
    private readonly query: AdminQueryService,
    private readonly userCommands: AdminUserService,
    private readonly workspaceCommands: AdminWorkspaceService,
    private readonly userPresenter: UserPresenter,
    private readonly statsPresenter: AdminStatsPresenter,
    private readonly adminUserPresenter: AdminUserPresenter,
    private readonly adminWorkspacePresenter: AdminWorkspacePresenter,
  ) {}

  @Get('stats')
  @RequireAdminPermissions('stats:view')
  async getStats(@CurrentUser() actor: User) {
    const stats = await this.query.getStats(actor);
    return this.statsPresenter.toResponse(stats);
  }

  @Get('users')
  @RequireAdminPermissions('users:view')
  async users(
    @CurrentUser() actor: User,
    @Query({ schema: listUsersQuerySchema }) query: ListUsersQuery,
  ) {
    const rows = await this.query.listUsers(actor, query.search);
    return this.adminUserPresenter.toListResponse(rows);
  }

  @Post('users')
  @RequireAdminPermissions('users:create')
  async createAdminUser(
    @CurrentUser() actor: User,
    @Body({ schema: createAdminUserSchema }) body: CreateAdminUserDto,
  ) {
    const user = await this.userCommands.create(actor, body);
    return this.userPresenter.toResponse(user);
  }

  @Patch('users/:id')
  @RequireAdminPermissions('users:update')
  async updateAdminUser(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: updateAdminUserSchema }) body: UpdateAdminUserDto,
  ) {
    const user = await this.userCommands.update(actor, id, body);
    return this.userPresenter.toResponse(user);
  }

  @Get('workspaces')
  @RequireAdminPermissions('workspaces:view')
  async workspaces(@CurrentUser() actor: User) {
    const rows = await this.query.listWorkspaces(actor);
    return this.adminWorkspacePresenter.toListResponse(rows);
  }

  @Post('workspaces')
  @RequireAdminPermissions('workspaces:create')
  async createAdminWorkspace(
    @CurrentUser() actor: User,
    @Body({ schema: createAdminWorkspaceSchema })
    body: CreateAdminWorkspaceDto,
  ) {
    const workspace = await this.workspaceCommands.create(actor, body);
    return this.adminWorkspacePresenter.toCreated(workspace);
  }

  @Get('workspaces/:id')
  @RequireAdminPermissions('workspaces:view')
  async workspace(@CurrentUser() actor: User, @Param('id') id: string) {
    const detail = await this.query.getWorkspace(actor, id);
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
    return this.workspaceCommands.setManagers(actor, id, body);
  }
}
