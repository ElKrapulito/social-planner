import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { PermissionRepositoryPort } from '../../domain/permission.repository.port.js';
import type { Permission } from '../../domain/permission.js';
import {
  fromPermissionDocument,
  toPermissionDocument,
  type PermissionDocument,
} from './permission.mapper.js';
import { PermissionSchema } from './permission.schema.js';

@Injectable()
export class MongoPermissionRepository implements PermissionRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<PermissionDocument>(
      'Permission',
      PermissionSchema,
    );
  }

  async findAll(): Promise<Permission[]> {
    const docs = await (await this.model()).find().sort({ order: 1 }).exec();
    return docs.map((doc) =>
      fromPermissionDocument(doc.toObject() as PermissionDocument),
    );
  }

  async save(permission: Permission): Promise<void> {
    const doc = toPermissionDocument(permission);
    await (
      await this.model()
    )
      .replaceOne({ _id: doc._id }, doc, { upsert: true })
      .exec();
  }
}
