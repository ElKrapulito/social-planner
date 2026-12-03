import { Injectable } from '@nestjs/common';
import type { PermissionRepositoryPort } from '../../domain/permission.repository.port.js';
import type { Permission } from '../../domain/permission.js';
import {
  fromPermissionDocument,
  toPermissionDocument,
  type PermissionDocument,
} from './permission.mapper.js';

@Injectable()
export class InMemoryPermissionRepository implements PermissionRepositoryPort {
  private readonly permissions = new Map<string, PermissionDocument>();

  async findAll(): Promise<Permission[]> {
    return [...this.permissions.values()]
      .sort((a, b) => a.order - b.order)
      .map(fromPermissionDocument);
  }

  async save(permission: Permission): Promise<void> {
    this.permissions.set(permission.key, toPermissionDocument(permission));
  }
}
