import { describe, expect, it } from 'vitest';
import { Tenant, tenantSlug } from './tenant.js';

describe('Tenant invariants', () => {
  it('creates a trimmed tenant with a unique slug', () => {
    const tenant = Tenant.create({
      name: '  Café Northlight  ',
      ownerId: 'owner-1',
    });

    expect(tenant.name).toBe('Café Northlight');
    expect(tenant.slug).toMatch(/^cafe-northlight-[a-f0-9]{6}$/);
    expect(tenant.ownerId).toBe('owner-1');
    expect(tenant.createdAt).toEqual(tenant.updatedAt);
  });

  it('renames with trimming and refreshes updatedAt', () => {
    const tenant = Tenant.create({ name: 'Original', ownerId: 'owner-1' });
    const later = new Date('2026-01-02T00:00:00.000Z');

    tenant.rename('  Renamed  ', later);

    expect(tenant.name).toBe('Renamed');
    expect(tenant.updatedAt).toBe(later);
  });

  it('slugifies names with a fallback and length cap', () => {
    expect(tenantSlug('  North Light & Co.  ')).toBe('north-light-co');
    expect(tenantSlug('under_score')).toBe('under-score');
    expect(tenantSlug('!!!')).toBe('tenant');
    expect(tenantSlug('a'.repeat(80))).toHaveLength(48);
  });
});
