import { Injectable } from '@nestjs/common';
import {
  UserPresenter,
  type UserResponse,
} from '../../../../../shared/adapters/http/presenters/user.presenter.js';
import type {
  AdminUserMembership,
  AdminUserRow,
} from '../../../application/admin.types.js';

export interface AdminUserRowResponse extends UserResponse {
  roleName: string;
  tenantName: string | null;
  workspaceCount: number;
  workspaceIds: string[];
  workspaceMemberships: AdminUserMembership[];
  managedWorkspaceIds: string[];
}

@Injectable()
export class AdminUserPresenter {
  constructor(private readonly users: UserPresenter) {}

  toResponse(row: AdminUserRow): AdminUserRowResponse {
    return {
      ...this.users.toResponse(row.user),
      roleName: row.roleName,
      tenantName: row.tenantName,
      workspaceCount: row.workspaceCount,
      workspaceIds: row.workspaceIds,
      workspaceMemberships: row.workspaceMemberships,
      managedWorkspaceIds: row.managedWorkspaceIds,
    };
  }

  toListResponse(rows: AdminUserRow[]): AdminUserRowResponse[] {
    return rows.map((row) => this.toResponse(row));
  }
}
