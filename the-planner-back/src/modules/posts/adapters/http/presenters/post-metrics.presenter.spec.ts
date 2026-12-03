import { describe, expect, it } from 'vitest';
import type { PostMetricsOverview } from '../../../application/use-cases/get-post-metrics.use-case.js';
import { PostMetricsPresenter } from './post-metrics.presenter.js';

describe('PostMetricsPresenter', () => {
  it('serializes upcoming dates as ISO strings and keeps null dates null', () => {
    const scheduledAt = new Date('2026-12-10T10:00:00.000Z');
    const overview: PostMetricsOverview = {
      total: 2,
      byStatus: {
        draft: 0,
        pending_approval: 0,
        changes_requested: 0,
        approved: 1,
        scheduled: 1,
        publishing: 0,
        published: 0,
        failed: 0,
      },
      upcoming: [
        {
          id: 'post-1',
          caption: 'Scheduled',
          status: 'scheduled',
          scheduledAt,
          platforms: ['instagram'],
        },
        {
          id: 'post-2',
          caption: 'Undated but approved',
          status: 'approved',
          scheduledAt: null,
          platforms: ['tiktok'],
        },
      ],
      pendingApprovals: 0,
      changesRequested: 0,
      unresolvedFeedback: 0,
      publishedLast30Days: 0,
      connectedAccounts: 0,
      totalAccounts: 0,
    };

    const response = new PostMetricsPresenter().toResponse(overview);

    expect(response.upcoming[0]?.scheduledAt).toBe(
      '2026-12-10T10:00:00.000Z',
    );
    expect(response.upcoming[1]?.scheduledAt).toBeNull();
    expect(response.total).toBe(2);
    expect(response.byStatus.approved).toBe(1);
    expect(overview.upcoming[0]?.scheduledAt).toBe(scheduledAt);
  });
});
