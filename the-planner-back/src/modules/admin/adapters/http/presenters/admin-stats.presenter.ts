import { Injectable } from '@nestjs/common';
import type { AdminStats } from '../../../application/admin.types.js';

export interface AdminStatsResponse {
  users: AdminStats['users'];
  workspaces: AdminStats['workspaces'];
  posts: AdminStats['posts'];
  activity: Array<Omit<AdminStats['activity'][number], 'at'> & { at: string }>;
}

@Injectable()
export class AdminStatsPresenter {
  toResponse(stats: AdminStats): AdminStatsResponse {
    return {
      users: { ...stats.users },
      workspaces: { ...stats.workspaces },
      posts: {
        ...stats.posts,
        byStatus: { ...stats.posts.byStatus },
      },
      activity: stats.activity.map((entry) => ({
        ...entry,
        at: entry.at.toISOString(),
      })),
    };
  }
}
