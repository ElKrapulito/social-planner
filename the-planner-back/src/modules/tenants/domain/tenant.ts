import { newId } from '../../../shared/domain/id.js';

export interface TenantProps {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export const tenantSlug = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'tenant';

export class Tenant {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: TenantProps) {
    this.id = props.id;
    this.name = props.name;
    this.slug = props.slug;
    this.ownerId = props.ownerId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  rename(name: string, at = new Date()): void {
    this.name = name.trim();
    this.updatedAt = at;
  }


  static create(input: { name: string; ownerId: string }): Tenant {
    const now = new Date();
    return new Tenant({
      id: newId(),
      name: input.name.trim(),
      slug: `${tenantSlug(input.name)}-${newId().slice(0, 6)}`,
      ownerId: input.ownerId,
      createdAt: now,
      updatedAt: now,
    });
  }
}
