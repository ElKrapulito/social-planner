import { Injectable } from '@nestjs/common';
import {
  PERMISSION_CATALOG,
  type Permission,
} from '../../domain/permission.js';

export interface WorkspacePermissionDefinition {
  permission: Permission;
  label: string;
  group: string;
}

export interface PermissionCatalogResult {
  permissions: WorkspacePermissionDefinition[];
}

@Injectable()
export class GetPermissionCatalogUseCase {
  execute(): PermissionCatalogResult {
    return { permissions: PERMISSION_CATALOG };
  }
}
