import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { WorkspaceRepositoryPort } from '../../domain/workspace.repository.port.js';
import type { Workspace } from '../../domain/workspace.js';
import {
  fromWorkspaceDocument,
  toWorkspaceDocument,
  type WorkspaceDocument,
} from './workspace.mapper.js';
import { WorkspaceSchema } from './workspace.schema.js';

@Injectable()
export class MongoWorkspaceRepository implements WorkspaceRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<WorkspaceDocument>(
      'Workspace',
      WorkspaceSchema,
    );
  }

  async findById(id: string): Promise<Workspace | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc
      ? fromWorkspaceDocument(doc.toObject() as WorkspaceDocument)
      : null;
  }

  async findAll(): Promise<Workspace[]> {
    const docs = await (
      await this.model()
    )
      .find()
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((doc) =>
      fromWorkspaceDocument(doc.toObject() as WorkspaceDocument),
    );
  }

  async findForUser(
    userId: string,
    tenantId?: string | null,
  ): Promise<Workspace[]> {
    const access: Array<Record<string, unknown>> = [
      { 'memberships.userId': userId },
      { managerIds: userId },
    ];
    if (tenantId) {
      access.push({ tenantId });
    }
    const docs = await (
      await this.model()
    )
      .find({ $or: access })
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((doc) =>
      fromWorkspaceDocument(doc.toObject() as WorkspaceDocument),
    );
  }

  async save(workspace: Workspace): Promise<void> {
    const doc = toWorkspaceDocument(workspace);
    await (
      await this.model()
    )
      .replaceOne({ _id: doc._id }, doc, { upsert: true })
      .exec();
  }

  async count(): Promise<number> {
    return (await this.model()).countDocuments().exec();
  }
}
