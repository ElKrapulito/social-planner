import { Injectable } from '@nestjs/common';
import type { Role } from '../../../../roles/domain/role.js';
import type { AdminTenantRow } from '../../../application/admin.types.js';

export interface RoleResponse {
  id: string;
  tenantId: string | null;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  workspacePermissions: string[];
  system: boolean;
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTenantResponse {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  workspaceCount: number;
  roleCount: number;
  userCount: number;
}

@Injectable()
export class RolePresenter {
  toResponse(role: Role): RoleResponse {
    return {
      id: role.id,
      tenantId: role.tenantId,
      key: role.key,
      name: role.name,
      description: role.description,
      permissions: [...role.permissions],
      workspacePermissions: [...role.workspacePermissions],
      system: role.system,
      locked: role.locked,
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  }

  toListResponse(roles: Role[]): RoleResponse[] {
    return roles.map((role) => this.toResponse(role));
  }
}

@Injectable()
export class AdminTenantPresenter {
  toResponse(row: AdminTenantRow): AdminTenantResponse {
    return {
      id: row.tenant.id,
      name: row.tenant.name,
      slug: row.tenant.slug,
      ownerId: row.tenant.ownerId,
      createdAt: row.tenant.createdAt.toISOString(),
      updatedAt: row.tenant.updatedAt.toISOString(),
      workspaceCount: row.workspaceCount,
      roleCount: row.roleCount,
      userCount: row.userCount,
    };
  }

  toListResponse(rows: AdminTenantRow[]): AdminTenantResponse[] {
    return rows.map((row) => this.toResponse(row));
  }
}
