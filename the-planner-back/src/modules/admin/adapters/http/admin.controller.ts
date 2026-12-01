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
import type { User } from '../../../users/domain/user.js';
import { AdminGuard } from '../../../auth/adapters/http/admin.guard.js';
import { AdminService } from '../../application/admin.service.js';
import {
  createAdminUserSchema,
  createAdminWorkspaceSchema,
  listUsersQuerySchema,
  updateAdminUserSchema,
  type CreateAdminUserDto,
  type CreateAdminWorkspaceDto,
  type ListUsersQuery,
  type UpdateAdminUserDto,
} from './admin.schemas.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('users')
  users(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
    return this.admin.listUsers(query.search);
  }

  @Post('users')
  createUser(@Body({ schema: createAdminUserSchema }) body: CreateAdminUserDto) {
    return this.admin.createUser(body);
  }

  @Patch('users/:id')
  updateUser(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: updateAdminUserSchema }) body: UpdateAdminUserDto,
  ) {
    return this.admin.updateUser(actor, id, body);
  }

  @Get('workspaces')
  workspaces() {
    return this.admin.listWorkspaces();
  }

  @Post('workspaces')
  createWorkspace(
    @Body({ schema: createAdminWorkspaceSchema }) body: CreateAdminWorkspaceDto,
  ) {
    return this.admin.createWorkspace(body);
  }

  @Get('workspaces/:id')
  workspace(@Param('id') id: string) {
    return this.admin.workspaceDetail(id);
  }
}
