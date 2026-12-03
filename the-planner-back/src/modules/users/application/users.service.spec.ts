import { describe, expect, it, vi } from 'vitest';
import { Role } from '../../roles/domain/role.js';
import { InMemoryUserRepository } from '../infrastructure/persistence/user.memory.repository.js';
import { UsersService } from './users.service.js';

const workerRole = new Role({
  id: 'role-worker',
  tenantId: null,
  key: 'worker',
  name: 'Worker',
  description: '',
  permissions: [],
  workspacePermissions: [],
  system: true,
  locked: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

function makeService(): {
  service: UsersService;
  createUser: (email: string) => ReturnType<UsersService['create']>;
} {
  const roles = {
    resolveRoleForAssignment: vi.fn(async () => workerRole),
    getRoleForUser: vi.fn(async () => workerRole),
    listRoles: vi.fn(async () => [workerRole]),
  };
  const service = new UsersService(
    new InMemoryUserRepository(),
    roles as never,
    {
      hash: vi.fn(async (password: string) => `hashed:${password}`),
      verify: vi.fn(async () => true),
    },
  );
  return {
    service,
    createUser: (email: string) =>
      service.create({
        email,
        displayName: 'Session Tester',
        password: 'Initial123!',
        roleId: workerRole.id,
        globalRole: workerRole.key,
      }),
  };
}

describe('UsersService session version', () => {
  it('increments when a password is changed', async () => {
    const { service, createUser } = makeService();
    const user = await createUser('password@example.com');
    expect(user.sessionVersion).toBe(0);

    const updated = await service.update(user.id, {
      password: 'Changed123!',
    });

    expect(updated.sessionVersion).toBe(1);

    const stored = await service.getById(user.id);
    expect(stored.sessionVersion).toBe(1);
  });

  it('increments on deactivation and reactivation but not on a repeated state', async () => {
    const { service, createUser } = makeService();
    const user = await createUser('active@example.com');

    const deactivated = await service.update(user.id, { active: false });
    expect(deactivated.sessionVersion).toBe(1);

    const unchanged = await service.update(user.id, { active: false });
    expect(unchanged.sessionVersion).toBe(1);

    const reactivated = await service.update(user.id, { active: true });
    expect(reactivated.sessionVersion).toBe(2);
  });
});
