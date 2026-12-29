import { Injectable } from '@nestjs/common';
import type { PermissionGroupRepositoryPort } from '../../domain/permission-group.repository.port.js';
import type { PermissionGroup } from '../../domain/permission-group.js';
import {
  fromPermissionGroupDocument,
  toPermissionGroupDocument,
  type PermissionGroupDocument,
} from './permission-group.mapper.js';

@Injectable()
export class InMemoryPermissionGroupRepository implements PermissionGroupRepositoryPort {
  private readonly groups = new Map<string, PermissionGroupDocument>();

  async findById(id: string): Promise<PermissionGroup | null> {
    const doc = this.groups.get(id);
    return doc ? fromPermissionGroupDocument(doc) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<PermissionGroup[]> {
    return [...this.groups.values()]
      .filter((doc) => doc.workspaceId === workspaceId)
      .sort((a, b) => Number(b.system) - Number(a.system) || a.name.localeCompare(b.name))
      .map(fromPermissionGroupDocument);
  }

  async save(group: PermissionGroup): Promise<void> {
    this.groups.set(group.id, toPermissionGroupDocument(group));
  }

  async delete(id: string): Promise<void> {
    this.groups.delete(id);
  }

  async deleteByWorkspace(workspaceId: string): Promise<void> {
    for (const [id, doc] of this.groups) {
      if (doc.workspaceId === workspaceId) {
        this.groups.delete(id);
      }
    }
  }
}
