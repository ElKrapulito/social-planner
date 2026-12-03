import { Injectable } from '@nestjs/common';
import { conflict } from '../../../../shared/domain/errors.js';
import { RolesService } from '../../../roles/application/roles.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';

@Injectable()
export class DeleteRoleUseCase {
  constructor(
    private readonly roles: RolesService,
    private readonly users: UsersService,
  ) {}

  async execute(actor: User, id: string): Promise<void> {
    const role = await this.roles.getRoleById(id);
    const users = await this.users.list();
    if (users.some((user) => user.roleId === role.id)) {
      throw conflict(
        'Move the users in this role to another role before deleting it.',
      );
    }
    await this.roles.deleteRole(actor, id);
  }
}
