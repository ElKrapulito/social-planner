import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../../../shared/domain/errors.js';
import {
  TENANT_REPOSITORY,
  type TenantRepositoryPort,
} from '../domain/tenant.repository.port.js';
import { Tenant } from '../domain/tenant.js';

@Injectable()
export class TenantsService {
  constructor(
    @Inject(TENANT_REPOSITORY) private readonly tenants: TenantRepositoryPort,
  ) {}

  async list(): Promise<Tenant[]> {
    return this.tenants.findAll();
  }

  async getById(id: string): Promise<Tenant> {
    const tenant = await this.tenants.findById(id);
    if (!tenant) {
      throw notFound('Tenant');
    }
    return tenant;
  }

  async getForOwner(ownerId: string): Promise<Tenant | null> {
    return this.tenants.findByOwnerId(ownerId);
  }

  async ensureForOwner(ownerId: string, name: string): Promise<Tenant> {
    const existing = await this.tenants.findByOwnerId(ownerId);
    if (existing) {
      return existing;
    }
    const tenant = Tenant.create({ name, ownerId });
    await this.tenants.save(tenant);
    return tenant;
  }

  async rename(id: string, name: string): Promise<Tenant> {
    const tenant = await this.getById(id);
    tenant.rename(name);
    await this.tenants.save(tenant);
    return tenant;
  }
}
