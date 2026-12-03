import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { AddPostFeedbackUseCase } from './application/use-cases/add-post-feedback.use-case.js';
import { ApprovePostUseCase } from './application/use-cases/approve-post.use-case.js';
import { CreatePostUseCase } from './application/use-cases/create-post.use-case.js';
import { GetPostMetricsUseCase } from './application/use-cases/get-post-metrics.use-case.js';
import { GetPostUseCase } from './application/use-cases/get-post.use-case.js';
import { ListPostsUseCase } from './application/use-cases/list-posts.use-case.js';
import { PublishDuePostsUseCase } from './application/use-cases/publish-due-posts.use-case.js';
import { PublishPostNowUseCase } from './application/use-cases/publish-post-now.use-case.js';
import { RequestPostChangesUseCase } from './application/use-cases/request-post-changes.use-case.js';
import { ResolvePostFeedbackUseCase } from './application/use-cases/resolve-post-feedback.use-case.js';
import { SchedulePostUseCase } from './application/use-cases/schedule-post.use-case.js';
import { SubmitPostUseCase } from './application/use-cases/submit-post.use-case.js';
import { UpdatePostUseCase } from './application/use-cases/update-post.use-case.js';
import { UploadPostMediaUseCase } from './application/use-cases/upload-post-media.use-case.js';
import { PostLoader } from './application/collaborators/post-loader.js';
import { PostPublisher } from './application/collaborators/post-publisher.js';
import { PostTargetResolver } from './application/collaborators/post-target-resolver.js';
import { MediaController } from './adapters/http/media.controller.js';
import { MetricsController } from './adapters/http/metrics.controller.js';
import { MediaPresenter } from './adapters/http/presenters/media.presenter.js';
import { PostMetricsPresenter } from './adapters/http/presenters/post-metrics.presenter.js';
import { PostPresenter } from './adapters/http/presenters/post.presenter.js';
import { PostsController } from './adapters/http/posts.controller.js';
import { MEDIA_STORAGE } from './domain/media-storage.port.js';
import { POST_REPOSITORY } from './domain/post.repository.port.js';
import { POST_SOCIAL_ACCOUNTS } from './domain/social-accounts.port.js';
import { SOCIAL_PUBLISHER_REGISTRY } from './domain/social-publisher.port.js';
import { InMemoryPostRepository } from './infrastructure/persistence/post.memory.repository.js';
import { MongoPostRepository } from './infrastructure/persistence/post.mongo.repository.js';
import { PostSocialAccountsAdapter } from './infrastructure/persistence/post-social-accounts.adapter.js';
import { PostScheduler } from './infrastructure/scheduling/post.scheduler.js';
import { InstagramPublisher } from './infrastructure/social/instagram.publisher.js';
import { SocialPublisherRegistry } from './infrastructure/social/publisher.registry.js';
import { TikTokPublisher } from './infrastructure/social/tiktok.publisher.js';
import { LocalMediaStorage } from './infrastructure/storage/local-media.storage.js';

@Module({
  imports: [WorkspacesModule],
  controllers: [PostsController, MediaController, MetricsController],
  providers: [
    ListPostsUseCase,
    GetPostUseCase,
    CreatePostUseCase,
    UpdatePostUseCase,
    SubmitPostUseCase,
    ApprovePostUseCase,
    RequestPostChangesUseCase,
    SchedulePostUseCase,
    PublishPostNowUseCase,
    AddPostFeedbackUseCase,
    ResolvePostFeedbackUseCase,
    UploadPostMediaUseCase,
    GetPostMetricsUseCase,
    PublishDuePostsUseCase,
    PostLoader,
    PostTargetResolver,
    PostPublisher,
    PostPresenter,
    PostMetricsPresenter,
    MediaPresenter,
    PostScheduler,
    InMemoryPostRepository,
    MongoPostRepository,
    InstagramPublisher,
    TikTokPublisher,
    SocialPublisherRegistry,
    LocalMediaStorage,
    PostSocialAccountsAdapter,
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
      provide: POST_SOCIAL_ACCOUNTS,
      useExisting: PostSocialAccountsAdapter,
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
  exports: [POST_REPOSITORY, MEDIA_STORAGE],
})
export class PostsModule {}
