import { Injectable } from '@nestjs/common';
import type { TenantRepositoryPort } from '../../domain/tenant.repository.port.js';
import type { Tenant } from '../../domain/tenant.js';
import {
  fromTenantDocument,
  toTenantDocument,
  type TenantDocument,
} from './tenant.mapper.js';

@Injectable()
export class InMemoryTenantRepository implements TenantRepositoryPort {
  private readonly tenants = new Map<string, TenantDocument>();

  async findById(id: string): Promise<Tenant | null> {
    const doc = this.tenants.get(id);
    return doc ? fromTenantDocument(doc) : null;
  }

  async findByOwnerId(ownerId: string): Promise<Tenant | null> {
    for (const doc of this.tenants.values()) {
      if (doc.ownerId === ownerId) {
        return fromTenantDocument(doc);
      }
    }
    return null;
  }

  async findAll(): Promise<Tenant[]> {
    return [...this.tenants.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(fromTenantDocument);
  }

  async save(tenant: Tenant): Promise<void> {
    this.tenants.set(tenant.id, toTenantDocument(tenant));
  }
}
