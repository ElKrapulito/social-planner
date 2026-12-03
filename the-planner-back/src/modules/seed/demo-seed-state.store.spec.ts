import { describe, expect, it, vi } from 'vitest';
import type { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { DEMO_SEED_VERSION } from './demo-seed.js';
import {
  DemoSeedStateSchema,
  DemoSeedStateStore,
} from './demo-seed-state.store.js';

const appliedAt = new Date('2026-12-03T10:00:00.000Z');

function makeMongoDatabase(
  document: {
    _id: string;
    version: number;
    appliedAt: Date;
  } | null = null,
) {
  const findById = vi.fn(() => ({
    exec: vi.fn(async () => document),
  }));
  const replaceOne = vi.fn(() => ({
    exec: vi.fn(async () => ({ acknowledged: true })),
  }));
  const getModel = vi.fn(async () => ({ findById, replaceOne }));
  const database = {
    enabled: true,
    getModel,
  } as unknown as MongoDatabase;

  return { database, getModel, findById, replaceOne };
}

describe('DemoSeedStateStore', () => {
  it('keeps the demo seed state in process memory when MongoDB is disabled', async () => {
    const store = new DemoSeedStateStore({
      enabled: false,
    } as MongoDatabase);

    expect(await store.read()).toBeNull();

    await store.write({ version: DEMO_SEED_VERSION, appliedAt });

    expect(await store.read()).toEqual({
      version: DEMO_SEED_VERSION,
      appliedAt,
    });
  });

  it('returns a copy of the in-memory state', async () => {
    const store = new DemoSeedStateStore({
      enabled: false,
    } as MongoDatabase);
    await store.write({ version: DEMO_SEED_VERSION, appliedAt });

    const state = await store.read();
    state!.version = DEMO_SEED_VERSION + 1;

    expect((await store.read())?.version).toBe(DEMO_SEED_VERSION);
  });

  it('reads the demo marker from the seed_state collection when MongoDB is enabled', async () => {
    const { database, getModel, findById } = makeMongoDatabase({
      _id: 'demo',
      version: 1,
      appliedAt,
    });
    const store = new DemoSeedStateStore(database);

    expect(await store.read()).toEqual({ version: 1, appliedAt });
    expect(getModel).toHaveBeenCalledWith('DemoSeedState', DemoSeedStateSchema);
    expect(findById).toHaveBeenCalledWith('demo');
  });

  it('returns null when MongoDB is enabled but no marker exists', async () => {
    const { database } = makeMongoDatabase();
    const store = new DemoSeedStateStore(database);

    expect(await store.read()).toBeNull();
  });

  it('upserts the demo marker when MongoDB is enabled', async () => {
    const { database, replaceOne } = makeMongoDatabase();
    const store = new DemoSeedStateStore(database);

    await store.write({ version: DEMO_SEED_VERSION, appliedAt });

    expect(replaceOne).toHaveBeenCalledWith(
      { _id: 'demo' },
      { _id: 'demo', version: DEMO_SEED_VERSION, appliedAt },
      { upsert: true },
    );
  });

  it('uses the seed_state collection', () => {
    expect(DemoSeedStateSchema.options.collection).toBe('seed_state');
  });
});
