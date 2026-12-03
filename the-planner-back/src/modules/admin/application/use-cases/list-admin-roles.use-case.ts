import { Injectable } from '@nestjs/common';
import type { Role } from '../../../roles/domain/role.js';
import { RolesService } from '../../../roles/application/roles.service.js';
import type { User } from '../../../users/domain/user.js';

@Injectable()
export class ListAdminRolesUseCase {
  constructor(private readonly roles: RolesService) {}

  execute(actor: User): Promise<Role[]> {
    return this.roles.listRolesFor(actor);
  }
}
