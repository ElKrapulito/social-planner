import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { CreateSocialAccountUseCase } from '../../application/use-cases/create-social-account.use-case.js';
import { DeleteSocialAccountUseCase } from '../../application/use-cases/delete-social-account.use-case.js';
import { ListSocialAccountsUseCase } from '../../application/use-cases/list-social-accounts.use-case.js';
import { UpdateSocialAccountUseCase } from '../../application/use-cases/update-social-account.use-case.js';
import { WorkspacePresenter } from './presenters/workspace.presenter.js';
import {
  createSocialAccountSchema,
  updateSocialAccountSchema,
  type CreateSocialAccountDto,
  type UpdateSocialAccountDto,
} from './workspaces.schemas.js';

@Controller('workspaces/:workspaceId/social-accounts')
export class SocialAccountsController {
  constructor(
    private readonly listAccounts: ListSocialAccountsUseCase,
    private readonly createAccount: CreateSocialAccountUseCase,
    private readonly updateAccount: UpdateSocialAccountUseCase,
    private readonly deleteAccount: DeleteSocialAccountUseCase,
    private readonly presenter: WorkspacePresenter,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const accounts = await this.listAccounts.execute(user, workspaceId);
    return accounts.map((account) => this.presenter.toAccount(account));
  }

  @Post()
  async create(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createSocialAccountSchema }) body: CreateSocialAccountDto,
  ) {
    const account = await this.createAccount.execute(user, workspaceId, body);
    return this.presenter.toAccount(account);
  }

  @Patch(':accountId')
  async update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('accountId') accountId: string,
    @Body({ schema: updateSocialAccountSchema }) body: UpdateSocialAccountDto,
  ) {
    const account = await this.updateAccount.execute(
      user,
      workspaceId,
      accountId,
      body,
    );
    return this.presenter.toAccount(account);
  }

  @Delete(':accountId')
  async remove(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('accountId') accountId: string,
  ) {
    await this.deleteAccount.execute(user, workspaceId, accountId);
    return { ok: true };
  }
}
