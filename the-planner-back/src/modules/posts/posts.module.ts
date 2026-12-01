import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { PostsService } from './application/posts.service.js';
import { PostScheduler } from './application/post.scheduler.js';
import { MEDIA_STORAGE } from './domain/media-storage.port.js';
import { POST_REPOSITORY } from './domain/post.repository.port.js';
import { SOCIAL_PUBLISHER_REGISTRY } from './domain/social-publisher.port.js';
import { MediaController } from './adapters/http/media.controller.js';
import { MetricsController } from './adapters/http/metrics.controller.js';
import { PostsController } from './adapters/http/posts.controller.js';
import { InMemoryPostRepository } from './infrastructure/persistence/post.memory.repository.js';
import { MongoPostRepository } from './infrastructure/persistence/post.mongo.repository.js';
import { InstagramPublisher } from './infrastructure/social/instagram.publisher.js';
import { SocialPublisherRegistry } from './infrastructure/social/publisher.registry.js';
import { TikTokPublisher } from './infrastructure/social/tiktok.publisher.js';
import { LocalMediaStorage } from './infrastructure/storage/local-media.storage.js';

@Module({
  imports: [WorkspacesModule],
  controllers: [PostsController, MediaController, MetricsController],
  providers: [
    PostsService,
    PostScheduler,
    InMemoryPostRepository,
    MongoPostRepository,
    InstagramPublisher,
    TikTokPublisher,
    SocialPublisherRegistry,
    LocalMediaStorage,
    {
      provide: POST_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryPostRepository,
        mongo: MongoPostRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [MongoDatabase, InMemoryPostRepository, MongoPostRepository],
    },
    {
      provide: SOCIAL_PUBLISHER_REGISTRY,
      useExisting: SocialPublisherRegistry,
    },
    {
      provide: MEDIA_STORAGE,
      useExisting: LocalMediaStorage,
    },
  ],
  exports: [PostsService, POST_REPOSITORY, MEDIA_STORAGE],
})
export class PostsModule {}
