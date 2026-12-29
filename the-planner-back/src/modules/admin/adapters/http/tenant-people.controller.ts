import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import { UserPresenter } from '../../../../shared/adapters/http/presenters/user.presenter.js';
import { TenantPermissionsGuard } from '../../../auth/adapters/http/tenant-permissions.guard.js';
import { RequireTenantPermissions } from '../../../auth/adapters/http/tenant-permissions.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { TenantPeopleService } from '../../application/tenant-people.service.js';
import { TenantPeoplePresenter } from './presenters/tenant-people.presenter.js';
import {
  createTenantUserSchema,
  tenantWorkspaceAssignmentsSchema,
  updateTenantUserSchema,
  type CreateTenantUserDto,
  type TenantWorkspaceAssignmentsDto,
  type UpdateTenantUserDto,
} from './tenant-people.schemas.js';

@Controller('tenant')
@UseGuards(TenantPermissionsGuard)
export class TenantPeopleController {
  constructor(
    private readonly people: TenantPeopleService,
    private readonly presenter: TenantPeoplePresenter,
    private readonly users: UserPresenter,
  ) {}

  @Get('people')
  @RequireTenantPermissions('users:view')
  async directory(@CurrentUser() actor: User) {
    return this.presenter.toDirectory(await this.people.getDirectory(actor));
  }

  @Post('users')
  @RequireTenantPermissions('users:create')
  async createUser(
    @CurrentUser() actor: User,
    @Body({ schema: createTenantUserSchema }) body: CreateTenantUserDto,
  ) {
    const user = await this.people.createUser(actor, body);
    return this.users.toResponse(user);
  }

  @Patch('users/:id')
  @RequireTenantPermissions('users:update')
  async updateUser(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: updateTenantUserSchema }) body: UpdateTenantUserDto,
  ) {
    const user = await this.people.updateUser(actor, id, body);
    return this.users.toResponse(user);
  }

  @Put('users/:id/workspaces')
  @RequireTenantPermissions('workspace-members:assign')
  async assignWorkspaces(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: tenantWorkspaceAssignmentsSchema })
    body: TenantWorkspaceAssignmentsDto,
  ) {
    const user = await this.people.assignWorkspaces(actor, id, body);
    return this.users.toResponse(user);
  }
}
