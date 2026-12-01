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
import { WorkspacesService } from '../../application/workspaces.service.js';
import {
  addMemberSchema,
  createGroupSchema,
  createWorkspaceSchema,
  setMemberGroupSchema,
  updateGroupSchema,
  updateWorkspaceSchema,
  type AddMemberDto,
  type CreateGroupDto,
  type CreateWorkspaceDto,
  type SetMemberGroupDto,
  type UpdateGroupDto,
  type UpdateWorkspaceDto,
} from './workspaces.schemas.js';

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.workspaces.listForUser(user);
  }

  @Get('permissions')
  permissions() {
    return this.workspaces.catalog();
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createWorkspaceSchema }) body: CreateWorkspaceDto,
  ) {
    return this.workspaces.create(user, body);
  }

  @Get(':workspaceId')
  get(@CurrentUser() user: User, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.get(user, workspaceId);
  }

  @Patch(':workspaceId')
  update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: updateWorkspaceSchema }) body: UpdateWorkspaceDto,
  ) {
    return this.workspaces.update(user, workspaceId, body);
  }

  @Get(':workspaceId/members')
  members(@CurrentUser() user: User, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.listMembers(user, workspaceId);
  }

  @Post(':workspaceId/members')
  addMember(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: addMemberSchema }) body: AddMemberDto,
  ) {
    return this.workspaces.addMember(user, workspaceId, body);
  }

  @Patch(':workspaceId/members/:memberId')
  async setMemberGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
    @Body({ schema: setMemberGroupSchema }) body: SetMemberGroupDto,
  ) {
    await this.workspaces.setMemberGroup(user, workspaceId, memberId, body.groupId);
    return { ok: true };
  }

  @Delete(':workspaceId/members/:memberId')
  async removeMember(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
  ) {
    await this.workspaces.removeMember(user, workspaceId, memberId);
    return { ok: true };
  }

  @Get(':workspaceId/groups')
  groups(@CurrentUser() user: User, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.listGroups(user, workspaceId);
  }

  @Post(':workspaceId/groups')
  createGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createGroupSchema }) body: CreateGroupDto,
  ) {
    return this.workspaces.createGroup(user, workspaceId, body);
  }

  @Patch(':workspaceId/groups/:groupId')
  updateGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('groupId') groupId: string,
    @Body({ schema: updateGroupSchema }) body: UpdateGroupDto,
  ) {
    return this.workspaces.updateGroup(user, workspaceId, groupId, body);
  }

  @Delete(':workspaceId/groups/:groupId')
  async deleteGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('groupId') groupId: string,
  ) {
    await this.workspaces.deleteGroup(user, workspaceId, groupId);
    return { ok: true };
  }
}
