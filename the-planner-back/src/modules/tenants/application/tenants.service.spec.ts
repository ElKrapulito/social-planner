import { describe, expect, it, vi } from 'vitest';
import {
  createTenantsService,
  makeTenant,
} from '../../../../test/support/fakes.js';

describe('TenantsService', () => {
  it('returns the existing tenant for an owner without creating another', async () => {
    const existing = makeTenant({ id: 'tenant-1', ownerId: 'owner-1' });
    const h = createTenantsService([existing]);
    const save = vi.spyOn(h.repository, 'save');

    const tenant = await h.service.ensureForOwner('owner-1', 'Ignored name');

    expect(tenant.id).toBe('tenant-1');
    expect(save).not.toHaveBeenCalled();
  });

  it('creates and persists a tenant for a new owner', async () => {
    const h = createTenantsService();

    const tenant = await h.service.ensureForOwner('owner-1', 'Northlight');

    expect(tenant.name).toBe('Northlight');
    expect(tenant.ownerId).toBe('owner-1');
    expect(await h.repository.findByOwnerId('owner-1')).toMatchObject({
      id: tenant.id,
    });
  });

  it('renames a tenant and refreshes persistence', async () => {
    const h = createTenantsService([
      makeTenant({ id: 'tenant-1', name: 'Old' }),
    ]);

    const renamed = await h.service.rename('tenant-1', '  New Name  ');

    expect(renamed.name).toBe('New Name');
    expect((await h.repository.findById('tenant-1'))?.name).toBe('New Name');
  });

  it('throws a domain not-found for an unknown tenant', async () => {
    const h = createTenantsService();

    await expect(h.service.getById('missing')).rejects.toMatchObject({
      code: 'not_found',
      message: 'Tenant was not found.',
    });
  });
});
