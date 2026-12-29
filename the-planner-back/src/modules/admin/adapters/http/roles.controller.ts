import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { AdminGuard } from '../../../auth/adapters/http/admin.guard.js';
import { RequireAdminPermissions } from '../../../auth/adapters/http/admin-permissions.decorator.js';
import { PERMISSION_CATALOG } from '../../../workspaces/domain/permission.js';
import { RolesService } from '../../../roles/application/roles.service.js';
import { AdminRoleTenantService } from '../../application/admin-role-tenant.service.js';
import {
  AdminTenantPresenter,
  RolePresenter,
} from './presenters/admin-role-tenant.presenter.js';
import {
  createRoleSchema,
  updateRoleSchema,
  type CreateRoleDto,
  type UpdateRoleDto,
} from './admin.schemas.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class RolesController {
  constructor(
    private readonly roles: RolesService,
    private readonly roleTenants: AdminRoleTenantService,
    private readonly rolePresenter: RolePresenter,
    private readonly tenantPresenter: AdminTenantPresenter,
  ) {}

  @Get('roles')
  @RequireAdminPermissions('roles:view')
  async list(@CurrentUser() actor: User) {
    const roles = await this.roleTenants.listRoles(actor);
    return this.rolePresenter.toListResponse(roles);
  }

  @Post('roles')
  @RequireAdminPermissions('roles:manage')
  async create(
    @CurrentUser() actor: User,
    @Body({ schema: createRoleSchema }) body: CreateRoleDto,
  ) {
    const role = await this.roles.createRole(actor, {
      tenantId: body.tenantId,
      name: body.name,
      description: body.description,
      permissions: body.permissions,
      workspacePermissions: body.workspacePermissions,
    });
    return this.rolePresenter.toResponse(role);
  }

  @Patch('roles/:id')
  @RequireAdminPermissions('roles:manage')
  async update(
    @CurrentUser() actor: User,
    @Param('id') id: string,
    @Body({ schema: updateRoleSchema }) body: UpdateRoleDto,
  ) {
    const role = await this.roles.updateRole(actor, id, body);
    return this.rolePresenter.toResponse(role);
  }

  @Delete('roles/:id')
  @RequireAdminPermissions('roles:manage')
  async remove(@CurrentUser() actor: User, @Param('id') id: string) {
    await this.roleTenants.deleteRole(actor, id);
    return { ok: true };
  }

  @Get('permissions')
  @RequireAdminPermissions('roles:view')
  async permissions() {
    const platform = await this.roles.listPermissions();
    return {
      platform: platform.map((permission) => ({
        key: permission.key,
        label: permission.label,
        description: permission.description,
        group: permission.group,
        order: permission.order,
      })),
      workspace: PERMISSION_CATALOG,
    };
  }

  @Get('tenants')
  @RequireAdminPermissions('tenants:view')
  async tenants(@CurrentUser() actor: User) {
    const rows = await this.roleTenants.listTenants(actor);
    return this.tenantPresenter.toListResponse(rows);
  }
}
