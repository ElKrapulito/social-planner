import { Injectable } from '@nestjs/common';
import type { PostMetricsOverview } from '../../../application/use-cases/get-post-metrics.use-case.js';

@Injectable()
export class PostMetricsPresenter {
  toResponse(overview: PostMetricsOverview): Omit<
    PostMetricsOverview,
    'upcoming'
  > & {
    upcoming: Array<
      Omit<PostMetricsOverview['upcoming'][number], 'scheduledAt'> & {
        scheduledAt: string | null;
      }
    >;
  } {
    return {
      ...overview,
      upcoming: overview.upcoming.map((post) => ({
        ...post,
        scheduledAt: post.scheduledAt?.toISOString() ?? null,
      })),
    };
  }
}
