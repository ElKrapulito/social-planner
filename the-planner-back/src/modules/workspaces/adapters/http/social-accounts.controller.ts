import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { WorkspacesService } from '../../application/workspaces.service.js';
import {
  createSocialAccountSchema,
  updateSocialAccountSchema,
  type CreateSocialAccountDto,
  type UpdateSocialAccountDto,
} from './workspaces.schemas.js';

@Controller('workspaces/:workspaceId/social-accounts')
export class SocialAccountsController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  list(@CurrentUser() user: User, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.listAccounts(user, workspaceId);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createSocialAccountSchema }) body: CreateSocialAccountDto,
  ) {
    return this.workspaces.createAccount(user, workspaceId, body);
  }

  @Patch(':accountId')
  update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('accountId') accountId: string,
    @Body({ schema: updateSocialAccountSchema }) body: UpdateSocialAccountDto,
  ) {
    return this.workspaces.updateAccount(user, workspaceId, accountId, body);
  }

  @Delete(':accountId')
  async remove(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('accountId') accountId: string,
  ) {
    await this.workspaces.deleteAccount(user, workspaceId, accountId);
    return { ok: true };
  }
}
