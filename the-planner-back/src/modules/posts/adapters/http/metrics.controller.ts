import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { GetPostMetricsUseCase } from '../../application/use-cases/get-post-metrics.use-case.js';
import { PostMetricsPresenter } from './presenters/post-metrics.presenter.js';

@Controller('workspaces/:workspaceId/metrics')
export class MetricsController {
  constructor(
    private readonly metrics: GetPostMetricsUseCase,
    private readonly presenter: PostMetricsPresenter,
  ) {}

  @Get('overview')
  async overview(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
  ) {
    const overview = await this.metrics.execute(user, workspaceId);
    return this.presenter.toResponse(overview);
  }
}
