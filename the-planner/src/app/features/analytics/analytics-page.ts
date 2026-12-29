import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Badge, Button, Card, Spinner } from 'ui-lib';
import type { PostStatus } from '../../core/models';
import { WorkspaceStore } from '../../core/workspace.store';
import {
  PLATFORM_SHORT,
  STATUS_META,
  STATUS_ORDER,
  formatDateTime,
  postCaption,
  statusMeta,
} from '../posts/post-utils';

@Component({
  selector: 'app-analytics-page',
  imports: [Badge, Button, Card, Spinner],
  templateUrl: './analytics-page.html',
  styleUrl: './analytics-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsPage {
  protected readonly store = inject(WorkspaceStore);
  protected readonly refreshing = signal(false);
  protected readonly statusMeta = STATUS_META;
  protected readonly platformShort = PLATFORM_SHORT;
  protected readonly formatDateTime = formatDateTime;
  protected readonly statusOrder = STATUS_ORDER;
  protected readonly caption = postCaption;

  protected readonly metrics = computed(() => this.store.metrics());

  protected readonly statusRows = computed(() => {
    const byStatus = this.metrics()?.byStatus;
    if (!byStatus) {
      return [];
    }
    const max = Math.max(1, ...Object.values(byStatus));
    return STATUS_ORDER.map((status) => ({
      status,
      label: statusMeta(status).label,
      count: byStatus[status],
      width: Math.round((byStatus[status] / max) * 100),
    }));
  });

  protected readonly totalPosts = computed(() => this.metrics()?.total ?? 0);

  protected async refresh(): Promise<void> {
    this.refreshing.set(true);
    try {
      await this.store.loadWorkspaceData();
    } finally {
      this.refreshing.set(false);
    }
  }

  protected statusBadgeTone(status: PostStatus) {
    return statusMeta(status).tone;
  }

  protected accountHealth(): string {
    const metrics = this.metrics();
    if (!metrics) {
      return $localize`:@@metrics.noData:No data`;
    }
    if (metrics.totalAccounts === 0) {
      return $localize`:@@metrics.noAccounts:No accounts linked`;
    }
    return $localize`:@@metrics.connected:${metrics.connectedAccounts} of ${metrics.totalAccounts} connected`;
  }
}
