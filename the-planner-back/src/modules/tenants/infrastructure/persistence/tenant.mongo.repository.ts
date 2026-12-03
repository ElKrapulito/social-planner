import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { TenantRepositoryPort } from '../../domain/tenant.repository.port.js';
import type { Tenant } from '../../domain/tenant.js';
import {
  fromTenantDocument,
  toTenantDocument,
  type TenantDocument,
} from './tenant.mapper.js';
import { TenantSchema } from './tenant.schema.js';

@Injectable()
export class MongoTenantRepository implements TenantRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<TenantDocument>('Tenant', TenantSchema);
  }

  async findById(id: string): Promise<Tenant | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc ? fromTenantDocument(doc.toObject() as TenantDocument) : null;
  }

  async findByOwnerId(ownerId: string): Promise<Tenant | null> {
    const doc = await (await this.model()).findOne({ ownerId }).exec();
    return doc ? fromTenantDocument(doc.toObject() as TenantDocument) : null;
  }

  async findAll(): Promise<Tenant[]> {
    const docs = await (
      await this.model()
    )
      .find()
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((doc) =>
      fromTenantDocument(doc.toObject() as TenantDocument),
    );
  }

  async save(tenant: Tenant): Promise<void> {
    const doc = toTenantDocument(tenant);
    await (
      await this.model()
    )
      .replaceOne({ _id: doc._id }, doc, { upsert: true })
      .exec();
  }
}
