import { Injectable } from '@nestjs/common';
import { Schema } from 'mongoose';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import type { DemoSeedState } from './demo-seed.js';

interface DemoSeedStateDocument {
  _id: string;
  version: number;
  appliedAt: Date;
}

const DEMO_SEED_STATE_ID = 'demo';

export const DemoSeedStateSchema = new Schema<DemoSeedStateDocument>(
  {
    _id: { type: String, required: true },
    version: { type: Number, required: true },
    appliedAt: { type: Date, required: true },
  },
  { collection: 'seed_state', versionKey: false },
);

/**
 * Stores the version of the demo seed that was applied to this database.
 *
 * Mongo-backed deployments keep a single `seed_state` document with
 * `_id: 'demo'`. In-memory mode keeps the same value on the singleton store so
 * local development and tests behave consistently without a database.
 */
@Injectable()
export class DemoSeedStateStore {
  private memory: DemoSeedState | null = null;

  constructor(private readonly database: MongoDatabase) {}

  async read(): Promise<DemoSeedState | null> {
    if (!this.database.enabled) {
      return this.memory
        ? {
            version: this.memory.version,
            appliedAt: new Date(this.memory.appliedAt),
          }
        : null;
    }

    const model = await this.model();
    const document = await model.findById(DEMO_SEED_STATE_ID).exec();
    if (!document) {
      return null;
    }

    return {
      version: document.version,
      appliedAt: document.appliedAt,
    };
  }

  async write(state: DemoSeedState): Promise<void> {
    if (!this.database.enabled) {
      this.memory = {
        version: state.version,
        appliedAt: new Date(state.appliedAt),
      };
      return;
    }

    const model = await this.model();
    await model
      .replaceOne(
        { _id: DEMO_SEED_STATE_ID },
        {
          _id: DEMO_SEED_STATE_ID,
          version: state.version,
          appliedAt: state.appliedAt,
        },
        { upsert: true },
      )
      .exec();
  }

  private async model() {
    return this.database.getModel<DemoSeedStateDocument>(
      'DemoSeedState',
      DemoSeedStateSchema,
    );
  }
}
