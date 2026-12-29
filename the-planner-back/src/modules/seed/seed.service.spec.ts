import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UsersService } from '../users/application/users.service.js';
import type { User } from '../users/domain/user.js';
import type { DemoDataSeeder } from './demo-data.seeder.js';
import { DEMO_SEED_VERSION } from './demo-seed.js';
import type { DemoSeedStateStore } from './demo-seed-state.store.js';
import { SeedService } from './seed.service.js';

const existingUser = { id: 'user-1' } as User;

function makeService(
  options: {
    storedVersion?: number | null;
    existingUsers?: User[];
  } = {},
) {
  const existingUsers = options.existingUsers ?? [existingUser];
  const storedVersion = options.storedVersion ?? null;
  const users = {
    list: vi.fn(async () => existingUsers),
  } as unknown as UsersService;
  const seedState = {
    read: vi.fn(async () =>
      storedVersion === null
        ? null
        : { version: storedVersion, appliedAt: new Date(0) },
    ),
    write: vi.fn(async () => undefined),
  } as unknown as DemoSeedStateStore;
  const demoData = {
    seed: vi.fn(async () => undefined),
  } as unknown as DemoDataSeeder;

  return {
    service: new SeedService(users, seedState, demoData),
    users,
    seedState,
    demoData,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('SeedService demo seed versioning', () => {
  it('seeds an empty database and records the current version', async () => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const { service, seedState, demoData } = makeService({
      existingUsers: [],
    });

    await service.onApplicationBootstrap();

    expect(demoData.seed).toHaveBeenCalledTimes(1);
    expect(seedState.write).toHaveBeenCalledTimes(1);
    expect(seedState.write).toHaveBeenCalledWith({
      version: DEMO_SEED_VERSION,
      appliedAt: expect.any(Date),
    });

    const seedOrder = vi.mocked(demoData.seed).mock.invocationCallOrder[0];
    const writeOrder = vi.mocked(seedState.write).mock.invocationCallOrder[0];
    expect(seedOrder).toBeLessThan(writeOrder);
  });

  it('logs already applied when users exist and the current version is stored', async () => {
    const log = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const { service, seedState, demoData } = makeService({
      storedVersion: DEMO_SEED_VERSION,
    });

    await service.onApplicationBootstrap();

    expect(demoData.seed).not.toHaveBeenCalled();
    expect(seedState.write).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining(
        `Demo seed v${DEMO_SEED_VERSION} is already applied`,
      ),
    );
  });

  it('warns without mutating when users exist and no version is stored', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { service, seedState, demoData } = makeService({
      storedVersion: null,
    });

    await service.onApplicationBootstrap();

    expect(demoData.seed).not.toHaveBeenCalled();
    expect(seedState.write).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);

    const message = warn.mock.calls[0][0] as string;
    expect(message).toContain('unknown (no marker)');
    expect(message).toContain(`v${DEMO_SEED_VERSION}`);
    expect(message).toContain('left untouched');
    expect(message).toContain('docker compose down -v && docker compose up -d');
  });

  it('warns without mutating when users exist and an older version is stored', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { service, seedState, demoData } = makeService({
      storedVersion: DEMO_SEED_VERSION - 1,
    });

    await service.onApplicationBootstrap();

    expect(demoData.seed).not.toHaveBeenCalled();
    expect(seedState.write).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);

    const message = warn.mock.calls[0][0] as string;
    expect(message).toContain(`v${DEMO_SEED_VERSION - 1}`);
    expect(message).toContain(`v${DEMO_SEED_VERSION}`);
  });

  it('does nothing when demo seeding is disabled', async () => {
    vi.stubEnv('SEED_DEMO_DATA', 'false');
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const { service, users, seedState, demoData } = makeService({
      existingUsers: [],
    });

    await service.onApplicationBootstrap();

    expect(users.list).not.toHaveBeenCalled();
    expect(seedState.read).not.toHaveBeenCalled();
    expect(demoData.seed).not.toHaveBeenCalled();
    expect(seedState.write).not.toHaveBeenCalled();
  });
});
