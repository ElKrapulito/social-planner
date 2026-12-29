import { describe, expect, it } from 'vitest';
import {
  createAccessService,
  InMemorySocialAccountRepository,
  makeAccount,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { CreateSocialAccountUseCase } from './use-cases/create-social-account.use-case.js';
import { DeleteSocialAccountUseCase } from './use-cases/delete-social-account.use-case.js';
import { ListSocialAccountsUseCase } from './use-cases/list-social-accounts.use-case.js';
import { UpdateSocialAccountUseCase } from './use-cases/update-social-account.use-case.js';

function harness(options: { asViewer?: boolean } = {}) {
  const actor = makeUser({ id: 'actor-1' });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    ownerId: actor.id,
    memberships: [
      {
        userId: actor.id,
        groupId: options.asViewer ? 'group-viewers' : 'group-managers',
        addedAt: new Date(0),
        addedBy: actor.id,
      },
    ],
  });
  const groups = [
    makeGroup({
      id: 'group-managers',
      workspaceId: workspace.id,
      permissions: ['social:manage', 'posts:view'],
      system: true,
    }),
    makeGroup({
      id: 'group-viewers',
      workspaceId: workspace.id,
      permissions: ['posts:view'],
      system: true,
    }),
  ];
  // A viewer must not be the owner, otherwise ownership grants manager access.
  if (options.asViewer) {
    workspace.ownerId = 'owner-1';
  }
  const { access } = createAccessService([workspace], groups);
  const accounts = new InMemorySocialAccountRepository([
    makeAccount({
      id: 'account-instagram',
      workspaceId: workspace.id,
      platform: 'instagram',
      handle: 'northlight.studio',
    }),
    makeAccount({
      id: 'account-instagram-two',
      workspaceId: workspace.id,
      platform: 'instagram',
      handle: 'northlight.alt',
    }),
    makeAccount({
      id: 'account-tiktok',
      workspaceId: workspace.id,
      platform: 'tiktok',
      handle: 'northlight',
    }),
    makeAccount({
      id: 'account-foreign',
      workspaceId: 'workspace-2',
      platform: 'instagram',
      handle: 'foreign',
    }),
  ]);
  return {
    actor,
    workspace,
    accounts,
    create: new CreateSocialAccountUseCase(accounts, access),
    update: new UpdateSocialAccountUseCase(accounts, access),
    remove: new DeleteSocialAccountUseCase(accounts, access),
    list: new ListSocialAccountsUseCase(accounts, access),
  };
}

describe('CreateSocialAccountUseCase', () => {
  it('creates a connected account with a normalized handle and display name', async () => {
    const h = harness();

    const account = await h.create.execute(h.actor, h.workspace.id, {
      platform: 'instagram',
      handle: '  @New.Studio ',
      accessToken: 'token-1',
    });

    expect(account).toMatchObject({
      workspaceId: h.workspace.id,
      platform: 'instagram',
      handle: 'New.Studio',
      displayName: 'New.Studio',
      status: 'connected',
      connectedBy: h.actor.id,
    });
    expect((await h.accounts.findById(account.id))?.accessToken).toBe('token-1');
  });

  it('creates a disconnected account without a token', async () => {
    const h = harness();

    const account = await h.create.execute(h.actor, h.workspace.id, {
      platform: 'tiktok',
      handle: 'new.tiktok',
      displayName: '  New TikTok  ',
    });

    expect(account.status).toBe('disconnected');
    expect(account.displayName).toBe('New TikTok');
  });

  it('rejects duplicate platform+handle pairs case-insensitively', async () => {
    const h = harness();

    await expect(
      h.create.execute(h.actor, h.workspace.id, {
        platform: 'instagram',
        handle: ' @Northlight.Studio ',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'That social account is already linked to this workspace.',
    });
  });

  it('allows the same handle on a different platform', async () => {
    const h = harness();

    const account = await h.create.execute(h.actor, h.workspace.id, {
      platform: 'tiktok',
      handle: 'Northlight.Studio',
    });

    expect(account.platform).toBe('tiktok');
    expect(account.handle).toBe('Northlight.Studio');
  });

  it('requires social:manage', async () => {
    const h = harness({ asViewer: true });

    await expect(
      h.create.execute(h.actor, h.workspace.id, {
        platform: 'instagram',
        handle: 'blocked',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('UpdateSocialAccountUseCase', () => {
  it('updates the handle and disconnects when the token is cleared', async () => {
    const h = harness();

    const account = await h.update.execute(
      h.actor,
      h.workspace.id,
      'account-instagram',
      { handle: '  @renamed  ', accessToken: '' },
    );

    expect(account.handle).toBe('renamed');
    expect(account.accessToken).toBeNull();
    expect(account.status).toBe('disconnected');
  });

  it('reconnects an account when a new token is supplied', async () => {
    const h = harness();
    await h.update.execute(h.actor, h.workspace.id, 'account-instagram', {
      accessToken: null,
    });

    const account = await h.update.execute(
      h.actor,
      h.workspace.id,
      'account-instagram',
      { accessToken: 'fresh-token' },
    );

    expect(account.status).toBe('connected');
    expect(account.accessToken).toBe('fresh-token');
  });

  it('rejects renaming an account to another linked handle on the same platform', async () => {
    const h = harness();

    await expect(
      h.update.execute(h.actor, h.workspace.id, 'account-instagram', {
        handle: '@northlight.alt',
      }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'That social account is already linked to this workspace.',
    });
  });

  it('allows an account to keep its own handle', async () => {
    const h = harness();

    const updated = await h.update.execute(
      h.actor,
      h.workspace.id,
      'account-instagram',
      { handle: '@northlight.studio', displayName: 'Same handle' },
    );

    expect(updated.handle).toBe('northlight.studio');
    expect(updated.displayName).toBe('Same handle');
  });

  it('fails for an account in another workspace', async () => {
    const h = harness();

    await expect(
      h.update.execute(h.actor, h.workspace.id, 'account-foreign', {
        handle: 'stolen',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      message: 'Social account was not found.',
    });
  });
});

describe('DeleteSocialAccountUseCase and listing', () => {
  it('deletes only accounts in the requested workspace', async () => {
    const h = harness();

    await expect(
      h.remove.execute(h.actor, h.workspace.id, 'account-foreign'),
    ).rejects.toMatchObject({ code: 'not_found' });

    await h.remove.execute(h.actor, h.workspace.id, 'account-tiktok');
    expect(await h.accounts.findById('account-tiktok')).toBeNull();
  });

  it('lists accounts for any member, including read-only members', async () => {
    const h = harness({ asViewer: true });

    const accounts = await h.list.execute(h.actor, h.workspace.id);

    expect(accounts.map((account) => account.id).sort()).toEqual([
      'account-instagram',
      'account-instagram-two',
      'account-tiktok',
    ]);
  });
});
