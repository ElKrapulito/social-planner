import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { PostsService } from '../../application/posts.service.js';

@Controller('workspaces/:workspaceId/metrics')
export class MetricsController {
  constructor(private readonly posts: PostsService) {}

  @Get('overview')
  overview(@CurrentUser() user: User, @Param('workspaceId') workspaceId: string) {
    return this.posts.overview(user, workspaceId);
  }
}
