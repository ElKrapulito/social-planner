import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { AddPostFeedbackUseCase } from '../../application/use-cases/add-post-feedback.use-case.js';
import { ApprovePostUseCase } from '../../application/use-cases/approve-post.use-case.js';
import { CreatePostUseCase } from '../../application/use-cases/create-post.use-case.js';
import { GetPostUseCase } from '../../application/use-cases/get-post.use-case.js';
import { ListPostsUseCase } from '../../application/use-cases/list-posts.use-case.js';
import { PublishPostNowUseCase } from '../../application/use-cases/publish-post-now.use-case.js';
import { RequestPostChangesUseCase } from '../../application/use-cases/request-post-changes.use-case.js';
import { ResolvePostFeedbackUseCase } from '../../application/use-cases/resolve-post-feedback.use-case.js';
import { SchedulePostUseCase } from '../../application/use-cases/schedule-post.use-case.js';
import { SubmitPostUseCase } from '../../application/use-cases/submit-post.use-case.js';
import { UpdatePostUseCase } from '../../application/use-cases/update-post.use-case.js';
import { PostPresenter } from './presenters/post.presenter.js';
import {
  addFeedbackSchema,
  approvePostSchema,
  createPostSchema,
  listPostsQuerySchema,
  requestChangesSchema,
  schedulePostSchema,
  updatePostSchema,
  type AddFeedbackDto,
  type ApprovePostDto,
  type CreatePostDto,
  type ListPostsQuery,
  type RequestChangesDto,
  type SchedulePostDto,
  type UpdatePostDto,
} from './posts.schemas.js';

@Controller('workspaces/:workspaceId/posts')
export class PostsController {
  constructor(
    private readonly listPosts: ListPostsUseCase,
    private readonly getPost: GetPostUseCase,
    private readonly createPost: CreatePostUseCase,
    private readonly updatePost: UpdatePostUseCase,
    private readonly submitPost: SubmitPostUseCase,
    private readonly approvePost: ApprovePostUseCase,
    private readonly requestChanges: RequestPostChangesUseCase,
    private readonly schedulePost: SchedulePostUseCase,
    private readonly publishNow: PublishPostNowUseCase,
    private readonly addFeedback: AddPostFeedbackUseCase,
    private readonly resolveFeedback: ResolvePostFeedbackUseCase,
    private readonly presenter: PostPresenter,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Query({ schema: listPostsQuerySchema }) query: ListPostsQuery,
  ) {
    const posts = await this.listPosts.execute(user, {
      workspaceId,
      ...query,
    });
    return posts.map((post) => this.presenter.toResponse(post));
  }

  @Post()
  async create(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createPostSchema }) body: CreatePostDto,
  ) {
    const post = await this.createPost.execute(user, {
      workspaceId,
      ...body,
    });
    return this.presenter.toResponse(post);
  }

  @Get(':postId')
  async get(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    const post = await this.getPost.execute(user, workspaceId, postId);
    return this.presenter.toResponse(post);
  }

  @Patch(':postId')
  async update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: updatePostSchema }) body: UpdatePostDto,
  ) {
    const post = await this.updatePost.execute(user, {
      workspaceId,
      postId,
      ...body,
    });
    return this.presenter.toResponse(post);
  }

  @Post(':postId/submit')
  async submit(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    const post = await this.submitPost.execute(user, workspaceId, postId);
    return this.presenter.toResponse(post);
  }

  @Post(':postId/approve')
  async approve(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: approvePostSchema }) body: ApprovePostDto,
  ) {
    const post = await this.approvePost.execute(
      user,
      workspaceId,
      postId,
      body.comment,
    );
    return this.presenter.toResponse(post);
  }

  @Post(':postId/request-changes')
  async requestPostChanges(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: requestChangesSchema }) body: RequestChangesDto,
  ) {
    const post = await this.requestChanges.execute(
      user,
      workspaceId,
      postId,
      body.comment,
      body.section,
    );
    return this.presenter.toResponse(post);
  }

  @Post(':postId/schedule')
  async schedule(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: schedulePostSchema }) body: SchedulePostDto,
  ) {
    const post = await this.schedulePost.execute(
      user,
      workspaceId,
      postId,
      body.scheduledAt,
    );
    return this.presenter.toResponse(post);
  }

  @Post(':postId/publish')
  async publish(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    const post = await this.publishNow.execute(user, workspaceId, postId);
    return this.presenter.toResponse(post);
  }

  @Post(':postId/feedback')
  async feedback(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: addFeedbackSchema }) body: AddFeedbackDto,
  ) {
    const post = await this.addFeedback.execute(
      user,
      workspaceId,
      postId,
      body.section,
      body.message,
    );
    return this.presenter.toResponse(post);
  }

  @Post(':postId/feedback/:feedbackId/resolve')
  async resolve(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Param('feedbackId') feedbackId: string,
  ) {
    const post = await this.resolveFeedback.execute(
      user,
      workspaceId,
      postId,
      feedbackId,
    );
    return this.presenter.toResponse(post);
  }
}
