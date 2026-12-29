import { describe, expect, it, vi } from 'vitest';
import type { UsersService } from '../../../users/application/users.service.js';
import { makeUser } from '../../../../../test/support/fakes.js';
import { WorkspaceMemberPolicy } from './workspace-member-policy.js';

function harness(targetGlobalRole: string) {
  const target = makeUser({
    id: 'target-1',
    displayName: 'Target',
    globalRole: targetGlobalRole,
  });
  const getById = vi.fn(async () => target);
  return {
    target,
    getById,
    policy: new WorkspaceMemberPolicy({ getById } as unknown as UsersService),
  };
}

describe('WorkspaceMemberPolicy', () => {
  it('does not restrict non-manager actors', async () => {
    const h = harness('manager');
    const worker = makeUser({ id: 'worker-1', globalRole: 'worker' });

    await expect(
      h.policy.assertCanManageTarget(worker, 'target-1'),
    ).resolves.toBeUndefined();
    expect(h.getById).not.toHaveBeenCalled();
  });

  it('lets managers manage worker accounts', async () => {
    const h = harness('worker');
    const manager = makeUser({ id: 'manager-1', globalRole: 'manager' });

    await expect(
      h.policy.assertCanManageTarget(manager, 'target-1'),
    ).resolves.toBeUndefined();
    expect(h.getById).toHaveBeenCalledWith('target-1');
  });

  it('blocks managers from managing managers and superadmins', async () => {
    const manager = makeUser({ id: 'manager-1', globalRole: 'manager' });

    await expect(
      harness('manager').policy.assertCanManageTarget(manager, 'target-1'),
    ).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Managers can only manage worker accounts in their workspaces.',
    });
    await expect(
      harness('superadmin').policy.assertCanManageTarget(manager, 'target-1'),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});
