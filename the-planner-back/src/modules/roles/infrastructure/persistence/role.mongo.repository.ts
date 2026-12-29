import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { RoleRepositoryPort } from '../../domain/role.repository.port.js';
import type { Role } from '../../domain/role.js';
import {
  fromRoleDocument,
  toRoleDocument,
  type RoleDocument,
} from './role.mapper.js';
import { RoleSchema } from './role.schema.js';

@Injectable()
export class MongoRoleRepository implements RoleRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<RoleDocument>('Role', RoleSchema);
  }

  async findById(id: string): Promise<Role | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc ? fromRoleDocument(doc.toObject() as RoleDocument) : null;
  }

  async findByKey(key: string, tenantId: string | null): Promise<Role | null> {
    const doc = await (
      await this.model()
    )
      .findOne({ key, tenantId: tenantId ?? null })
      .exec();
    return doc ? fromRoleDocument(doc.toObject() as RoleDocument) : null;
  }

  async findByTenant(tenantId: string): Promise<Role[]> {
    const docs = await (
      await this.model()
    )
      .find({ tenantId })
      .sort({ name: 1 })
      .exec();
    return docs.map((doc) => fromRoleDocument(doc.toObject() as RoleDocument));
  }

  async findAll(): Promise<Role[]> {
    const docs = await (
      await this.model()
    )
      .find()
      .sort({ system: -1, tenantId: 1, name: 1 })
      .exec();
    return docs.map((doc) => fromRoleDocument(doc.toObject() as RoleDocument));
  }

  async save(role: Role): Promise<void> {
    const doc = toRoleDocument(role);
    await (
      await this.model()
    )
      .replaceOne({ _id: doc._id }, doc, { upsert: true })
      .exec();
  }

  async delete(id: string): Promise<void> {
    await (await this.model()).deleteOne({ _id: id }).exec();
  }
}
