import { Tenant } from '../../domain/tenant.js';

export interface TenantDocument {
  _id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export const toTenantDocument = (tenant: Tenant): TenantDocument => ({
  _id: tenant.id,
  name: tenant.name,
  slug: tenant.slug,
  ownerId: tenant.ownerId,
  createdAt: tenant.createdAt,
  updatedAt: tenant.updatedAt,
});

export const fromTenantDocument = (doc: TenantDocument): Tenant =>
  new Tenant({
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    ownerId: doc.ownerId,
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
