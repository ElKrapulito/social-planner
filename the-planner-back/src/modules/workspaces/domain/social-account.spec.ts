import { describe, expect, it } from 'vitest';
import { SocialAccount } from './social-account.js';

const now = new Date('2026-01-01T00:00:00.000Z');

describe('SocialAccount invariants', () => {
  it('normalizes the handle, defaults the display name and connects with a token', () => {
    const account = SocialAccount.create({
      workspaceId: 'workspace-1',
      platform: 'instagram',
      handle: '  @Northlight.Studio  ',
      accessToken: 'token',
      connectedBy: 'owner-1',
    });

    expect(account.handle).toBe('Northlight.Studio');
    expect(account.displayName).toBe('Northlight.Studio');
    expect(account.status).toBe('connected');
    expect(account.connectedBy).toBe('owner-1');
  });

  it('starts disconnected without a token', () => {
    const account = SocialAccount.create({
      workspaceId: 'workspace-1',
      platform: 'tiktok',
      handle: 'studio',
      connectedBy: 'owner-1',
    });

    expect(account.accessToken).toBeNull();
    expect(account.status).toBe('disconnected');
  });

  it('strips the @ from updated handles and trims display names', () => {
    const account = SocialAccount.create({
      workspaceId: 'workspace-1',
      platform: 'instagram',
      handle: 'studio',
      connectedBy: 'owner-1',
      accessToken: 'token',
    });
    const later = new Date('2026-01-02T00:00:00.000Z');

    account.update(
      { handle: '  @new.handle  ', displayName: '  New Display  ' },
      later,
    );

    expect(account.handle).toBe('new.handle');
    expect(account.displayName).toBe('New Display');
    expect(account.updatedAt).toBe(later);
  });

  it('derives connected status from the token on update', () => {
    const account = SocialAccount.create({
      workspaceId: 'workspace-1',
      platform: 'instagram',
      handle: 'studio',
      connectedBy: 'owner-1',
      accessToken: 'token',
    });

    account.update({ accessToken: '' });
    expect(account.accessToken).toBeNull();
    expect(account.status).toBe('disconnected');

    account.update({ accessToken: 'fresh' });
    expect(account.accessToken).toBe('fresh');
    expect(account.status).toBe('connected');
  });

  it('clears empty external account ids and keeps valid ones', () => {
    const account = SocialAccount.create({
      workspaceId: 'workspace-1',
      platform: 'instagram',
      handle: 'studio',
      connectedBy: 'owner-1',
      externalAccountId: 'ig-1',
    });

    expect(account.externalAccountId).toBe('ig-1');
    account.update({ externalAccountId: '' });
    expect(account.externalAccountId).toBeNull();
    account.update({ externalAccountId: 'ig-2' });
    expect(account.externalAccountId).toBe('ig-2');
  });

  it('keeps createdAt stable while updates move updatedAt', () => {
    const account = new SocialAccount({
      id: 'account-1',
      workspaceId: 'workspace-1',
      platform: 'instagram',
      handle: 'studio',
      displayName: 'Studio',
      externalAccountId: null,
      accessToken: null,
      status: 'disconnected',
      connectedBy: 'owner-1',
      createdAt: now,
      updatedAt: now,
    });

    account.update({ displayName: 'Changed' }, new Date('2026-01-02T00:00:00.000Z'));

    expect(account.createdAt).toBe(now);
    expect(account.updatedAt).not.toBe(now);
  });
});
