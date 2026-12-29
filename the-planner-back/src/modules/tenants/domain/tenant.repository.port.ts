import type { Tenant } from './tenant.js';

export const TENANT_REPOSITORY = Symbol('TENANT_REPOSITORY');

export interface TenantRepositoryPort {
  findById(id: string): Promise<Tenant | null>;
  findByOwnerId(ownerId: string): Promise<Tenant | null>;
  findAll(): Promise<Tenant[]>;
  save(tenant: Tenant): Promise<void>;
}
