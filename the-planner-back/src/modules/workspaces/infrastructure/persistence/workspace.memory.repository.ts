import { Injectable } from '@nestjs/common';
import type { WorkspaceRepositoryPort } from '../../domain/workspace.repository.port.js';
import type { Workspace } from '../../domain/workspace.js';
import {
  fromWorkspaceDocument,
  toWorkspaceDocument,
  type WorkspaceDocument,
} from './workspace.mapper.js';

@Injectable()
export class InMemoryWorkspaceRepository implements WorkspaceRepositoryPort {
  private readonly workspaces = new Map<string, WorkspaceDocument>();

  async findById(id: string): Promise<Workspace | null> {
    const doc = this.workspaces.get(id);
    return doc ? fromWorkspaceDocument(doc) : null;
  }

  async findAll(): Promise<Workspace[]> {
    return [...this.workspaces.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(fromWorkspaceDocument);
  }

  async findForUser(
    userId: string,
    tenantId?: string | null,
  ): Promise<Workspace[]> {
    return [...this.workspaces.values()]
      .filter(
        (doc) =>
          (tenantId ? doc.tenantId === tenantId : false) ||
          doc.managerIds.includes(userId) ||
          doc.memberships.some((membership) => membership.userId === userId),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(fromWorkspaceDocument);
  }

  async save(workspace: Workspace): Promise<void> {
    this.workspaces.set(workspace.id, toWorkspaceDocument(workspace));
  }

  async count(): Promise<number> {
    return this.workspaces.size;
  }
}
