import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { UsersService } from '../users/application/users.service.js';
import { DemoDataSeeder } from './demo-data.seeder.js';
import { DEMO_SEED_VERSION } from './demo-seed.js';
import { DemoSeedStateStore } from './demo-seed-state.store.js';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly users: UsersService,
    private readonly seedState: DemoSeedStateStore,
    private readonly demoData: DemoDataSeeder,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.SEED_DEMO_DATA === 'false') {
      this.logger.log('Demo seeding disabled with SEED_DEMO_DATA=false.');
      return;
    }

    const existing = await this.users.list();
    const stored = await this.seedState.read();

    if (existing.length === 0) {
      this.logger.log(`Seeding demo workspace data (v${DEMO_SEED_VERSION})...`);
      await this.demoData.seed();

      const appliedAt = new Date();
      await this.seedState.write({
        version: DEMO_SEED_VERSION,
        appliedAt,
      });
      this.logger.log(
        `Demo seed v${DEMO_SEED_VERSION} applied at ${appliedAt.toISOString()}.`,
      );
      return;
    }

    if (stored?.version === DEMO_SEED_VERSION) {
      this.logger.log(
        `Demo seed v${DEMO_SEED_VERSION} is already applied; ${existing.length} user(s) exist, nothing to do.`,
      );
      return;
    }

    this.logger.warn(
      `Existing demo data is at seed version ${
        stored ? `v${stored.version}` : 'unknown (no marker)'
      } but this build ships v${DEMO_SEED_VERSION}. ` +
        'This existing demo database predates the current seed. ' +
        'No automatic destructive migration is applied: existing users and workspaces are left untouched, ' +
        'and no demo accounts are recreated. ' +
        'To reseed, reset the demo data with ' +
        '`docker compose down -v && docker compose up -d` (or an equivalent reset).',
    );
  }
}
