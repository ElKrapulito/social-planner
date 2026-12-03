import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PublishDuePostsUseCase } from '../../application/use-cases/publish-due-posts.use-case.js';

/**
 * Driving adapter that wakes up every 30 seconds and publishes any scheduled
 * post whose time has arrived. In a multi-instance deployment this is where a
 * distributed lock (or a queue worker) would sit.
 */
@Injectable()
export class PostScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(PostScheduler.name);
  private running = false;

  constructor(private readonly publishDuePosts: PublishDuePostsUseCase) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.tick();
  }

  @Interval(30_000)
  async tick(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      const published = await this.publishDuePosts.execute();
      if (published > 0) {
        this.logger.log(`Published ${published} scheduled post(s).`);
      }
    } catch (error) {
      this.logger.error(
        `Scheduler tick failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.running = false;
    }
  }
}
