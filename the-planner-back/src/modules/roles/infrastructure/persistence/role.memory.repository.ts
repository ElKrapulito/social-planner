import { Injectable } from '@nestjs/common';
import type { RoleRepositoryPort } from '../../domain/role.repository.port.js';
import type { Role } from '../../domain/role.js';
import {
  fromRoleDocument,
  toRoleDocument,
  type RoleDocument,
} from './role.mapper.js';

@Injectable()
export class InMemoryRoleRepository implements RoleRepositoryPort {
  private readonly roles = new Map<string, RoleDocument>();

  async findById(id: string): Promise<Role | null> {
    const doc = this.roles.get(id);
    return doc ? fromRoleDocument(doc) : null;
  }

  async findByKey(key: string, tenantId: string | null): Promise<Role | null> {
    for (const doc of this.roles.values()) {
      if (doc.key === key && (doc.tenantId ?? null) === (tenantId ?? null)) {
        return fromRoleDocument(doc);
      }
    }
    return null;
  }

  async findByTenant(tenantId: string): Promise<Role[]> {
    return [...this.roles.values()]
      .filter((doc) => doc.tenantId === tenantId)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(fromRoleDocument);
  }

  async findAll(): Promise<Role[]> {
    return [...this.roles.values()]
      .sort(
        (a, b) =>
          Number(b.system) - Number(a.system) ||
          (a.tenantId ?? '').localeCompare(b.tenantId ?? '') ||
          a.name.localeCompare(b.name),
      )
      .map(fromRoleDocument);
  }

  async save(role: Role): Promise<void> {
    this.roles.set(role.id, toRoleDocument(role));
  }

  async delete(id: string): Promise<void> {
    this.roles.delete(id);
  }
}
