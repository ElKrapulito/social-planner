import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { PermissionGroupRepositoryPort } from '../../domain/permission-group.repository.port.js';
import type { PermissionGroup } from '../../domain/permission-group.js';
import {
  fromPermissionGroupDocument,
  toPermissionGroupDocument,
  type PermissionGroupDocument,
} from './permission-group.mapper.js';
import { PermissionGroupSchema } from './permission-group.schema.js';

@Injectable()
export class MongoPermissionGroupRepository implements PermissionGroupRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<PermissionGroupDocument>(
      'PermissionGroup',
      PermissionGroupSchema,
    );
  }

  async findById(id: string): Promise<PermissionGroup | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc ? fromPermissionGroupDocument(doc.toObject() as PermissionGroupDocument) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<PermissionGroup[]> {
    const docs = await (await this.model())
      .find({ workspaceId })
      .sort({ system: -1, name: 1 })
      .exec();
    return docs.map((doc) => fromPermissionGroupDocument(doc.toObject() as PermissionGroupDocument));
  }

  async save(group: PermissionGroup): Promise<void> {
    const doc = toPermissionGroupDocument(group);
    await (await this.model()).replaceOne({ _id: doc._id }, doc, { upsert: true }).exec();
  }

  async delete(id: string): Promise<void> {
    await (await this.model()).deleteOne({ _id: id }).exec();
  }

  async deleteByWorkspace(workspaceId: string): Promise<void> {
    await (await this.model()).deleteMany({ workspaceId }).exec();
  }
}
