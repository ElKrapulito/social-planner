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
import { PostsService } from '../../application/posts.service.js';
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
  constructor(private readonly posts: PostsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Query({ schema: listPostsQuerySchema }) query: ListPostsQuery,
  ) {
    return this.posts.list(user, workspaceId, query);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Body({ schema: createPostSchema }) body: CreatePostDto,
  ) {
    return this.posts.create(user, workspaceId, body);
  }

  @Get(':postId')
  get(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    return this.posts.get(user, workspaceId, postId);
  }

  @Patch(':postId')
  update(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: updatePostSchema }) body: UpdatePostDto,
  ) {
    return this.posts.update(user, workspaceId, postId, body);
  }

  @Post(':postId/submit')
  submit(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    return this.posts.submit(user, workspaceId, postId);
  }

  @Post(':postId/approve')
  approve(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: approvePostSchema }) body: ApprovePostDto,
  ) {
    return this.posts.approve(user, workspaceId, postId, body.comment);
  }

  @Post(':postId/request-changes')
  requestChanges(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: requestChangesSchema }) body: RequestChangesDto,
  ) {
    return this.posts.requestChanges(user, workspaceId, postId, body.comment, body.section);
  }

  @Post(':postId/schedule')
  schedule(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: schedulePostSchema }) body: SchedulePostDto,
  ) {
    return this.posts.schedule(user, workspaceId, postId, body.scheduledAt);
  }

  @Post(':postId/publish')
  publish(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
  ) {
    return this.posts.publishNow(user, workspaceId, postId);
  }

  @Post(':postId/feedback')
  feedback(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Body({ schema: addFeedbackSchema }) body: AddFeedbackDto,
  ) {
    return this.posts.addFeedback(user, workspaceId, postId, body.section, body.message);
  }

  @Post(':postId/feedback/:feedbackId/resolve')
  resolveFeedback(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @Param('postId') postId: string,
    @Param('feedbackId') feedbackId: string,
  ) {
    return this.posts.resolveFeedback(user, workspaceId, postId, feedbackId);
  }
}
