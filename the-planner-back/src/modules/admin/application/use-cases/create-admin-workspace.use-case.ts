import { Injectable } from '@nestjs/common';
import { forbidden, notFound } from '../../../../shared/domain/errors.js';
import { TenantsService } from '../../../tenants/application/tenants.service.js';
import type { User } from '../../../users/domain/user.js';
import { UsersService } from '../../../users/application/users.service.js';
import { CreateWorkspaceForOwnerUseCase } from '../../../workspaces/application/use-cases/create-workspace-for-owner.use-case.js';
import type {
  CreateAdminWorkspaceInput,
  CreatedAdminWorkspace,
} from '../admin.types.js';

@Injectable()
export class CreateAdminWorkspaceUseCase {
  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    private readonly createForOwner: CreateWorkspaceForOwnerUseCase,
  ) {}

  async execute(
    actor: User,
    input: CreateAdminWorkspaceInput,
  ): Promise<CreatedAdminWorkspace> {
    let ownerId = actor.id;
    let tenantId = actor.tenantId;

    if (actor.isSuperadmin) {
      const owner = input.ownerEmail
        ? await this.users.findByEmail(input.ownerEmail)
        : actor;
      if (!owner) {
        throw notFound('User with that email');
      }
      ownerId = owner.id;
      tenantId = input.tenantId !== undefined ? input.tenantId : owner.tenantId;
    } else if (!tenantId) {
      throw forbidden('Create a tenant before adding workspaces.');
    }

    if (actor.isSuperadmin && ownerId !== actor.id) {
      const owner = await this.users.getById(ownerId);
      if (owner.globalRole === 'manager' && !owner.tenantId) {
        const tenant = await this.tenants.ensureForOwner(
          owner.id,
          `${owner.displayName} tenant`,
        );
        await this.users.update(owner.id, { tenantId: tenant.id });
        tenantId = tenant.id;
      }
    }

    const result = await this.createForOwner.execute(
      ownerId,
      { name: input.name, description: input.description },
      tenantId,
    );
    return {
      id: result.workspace.id,
      name: result.workspace.name,
      slug: result.workspace.slug,
      owner: result.workspace.ownerId,
    };
  }
}
