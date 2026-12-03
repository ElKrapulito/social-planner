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
import { AddWorkspaceMemberUseCase } from '../../application/use-cases/add-workspace-member.use-case.js';
import { CreatePermissionGroupUseCase } from '../../application/use-cases/create-permission-group.use-case.js';
import { CreateWorkspaceUseCase } from '../../application/use-cases/create-workspace.use-case.js';
import { DeletePermissionGroupUseCase } from '../../application/use-cases/delete-permission-group.use-case.js';
import { GetPermissionCatalogUseCase } from '../../application/use-cases/get-permission-catalog.use-case.js';
import { GetWorkspaceUseCase } from '../../application/use-cases/get-workspace.use-case.js';
import { ListPermissionGroupsUseCase } from '../../application/use-cases/list-permission-groups.use-case.js';
import { ListWorkspaceManagersUseCase } from '../../application/use-cases/list-workspace-managers.use-case.js';
import { ListWorkspaceMembersUseCase } from '../../application/use-cases/list-workspace-members.use-case.js';
import { ListWorkspacesUseCase } from '../../application/use-cases/list-workspaces.use-case.js';
import { RemoveWorkspaceMemberUseCase } from '../../application/use-cases/remove-workspace-member.use-case.js';
import { SetWorkspaceMemberGroupUseCase } from '../../application/use-cases/set-workspace-member-group.use-case.js';
import { UpdatePermissionGroupUseCase } from '../../application/use-cases/update-permission-group.use-case.js';
import { UpdateWorkspaceUseCase } from '../../application/use-cases/update-workspace.use-case.js';
import { WorkspacePresenter } from './presenters/workspace.presenter.js';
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
  constructor(
    private readonly listWorkspaces: ListWorkspacesUseCase,
    private readonly getWorkspace: GetWorkspaceUseCase,
    private readonly createWorkspace: CreateWorkspaceUseCase,
    private readonly updateWorkspace: UpdateWorkspaceUseCase,
    private readonly listMembers: ListWorkspaceMembersUseCase,
    private readonly listManagers: ListWorkspaceManagersUseCase,
    private readonly addMember: AddWorkspaceMemberUseCase,
    private readonly setMemberGroup: SetWorkspaceMemberGroupUseCase,
    private readonly removeMember: RemoveWorkspaceMemberUseCase,
    private readonly listGroups: ListPermissionGroupsUseCase,
    private readonly createGroup: CreatePermissionGroupUseCase,
    private readonly updateGroup: UpdatePermissionGroupUseCase,
    private readonly deleteGroup: DeletePermissionGroupUseCase,
    private readonly catalog: GetPermissionCatalogUseCase,
    private readonly presenter: WorkspacePresenter,
  ) {}

  @Get()
  async list(@CurrentUser() user: User) {
    const items = await this.listWorkspaces.execute(user);
    return items.map((item) => this.presenter.toItem(item));
  }

  @Get('permissions')
  permissions() {
    return this.presenter.toCatalog(this.catalog.execute());
  }

  @Post()
  async create(
    @CurrentUser() user: User,
    @Body({ schema: createWorkspaceSchema }) body: CreateWorkspaceDto,
  ) {
    const item = await this.createWorkspace.execute(user, body);
    return this.presenter.toItem(item);
  }

  @Get(':workspaceId')
  async get(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const item = await this.getWorkspace.execute(user, workspaceId);
    return this.presenter.toItem(item);
  }

  @Patch(':workspaceId')
  async update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: updateWorkspaceSchema }) body: UpdateWorkspaceDto,
  ) {
    const workspace = await this.updateWorkspace.execute(
      user,
      workspaceId,
      body,
    );
    return this.presenter.toWorkspace(workspace);
  }

  @Get(':workspaceId/members')
  async members(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const members = await this.listMembers.execute(user, workspaceId);
    return members.map((member) => this.presenter.toMember(member));
  }

  @Get(':workspaceId/managers')
  async managers(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const managers = await this.listManagers.execute(user, workspaceId);
    return managers.map((manager) => this.presenter.toManager(manager));
  }

  @Post(':workspaceId/members')
  async addWorkspaceMember(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: addMemberSchema }) body: AddMemberDto,
  ) {
    const member = await this.addMember.execute(user, workspaceId, body);
    return this.presenter.toMember(member);
  }

  @Patch(':workspaceId/members/:memberId')
  async changeMemberGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
    @Body({ schema: setMemberGroupSchema }) body: SetMemberGroupDto,
  ) {
    await this.setMemberGroup.execute(
      user,
      workspaceId,
      memberId,
      body.groupId,
    );
    return { ok: true };
  }

  @Delete(':workspaceId/members/:memberId')
  async deleteMember(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
  ) {
    await this.removeMember.execute(user, workspaceId, memberId);
    return { ok: true };
  }

  @Get(':workspaceId/groups')
  async groups(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const groups = await this.listGroups.execute(user, workspaceId);
    return groups.map((group) => this.presenter.toGroup(group));
  }

  @Post(':workspaceId/groups')
  async createPermissionGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createGroupSchema }) body: CreateGroupDto,
  ) {
    const group = await this.createGroup.execute(user, workspaceId, body);
    return this.presenter.toGroup(group);
  }

  @Patch(':workspaceId/groups/:groupId')
  async changePermissionGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('groupId') groupId: string,
    @Body({ schema: updateGroupSchema }) body: UpdateGroupDto,
  ) {
    const group = await this.updateGroup.execute(
      user,
      workspaceId,
      groupId,
      body,
    );
    return this.presenter.toGroup(group);
  }

  @Delete(':workspaceId/groups/:groupId')
  async deletePermissionGroup(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('groupId') groupId: string,
  ) {
    await this.deleteGroup.execute(user, workspaceId, groupId);
    return { ok: true };
  }
}
