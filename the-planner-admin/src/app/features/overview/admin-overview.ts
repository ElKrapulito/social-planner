import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminAuthService } from '../../core/admin-auth.service';
import type { AdminStats } from '../../core/models';
import { actionLabel, formatDate, relativeTime, statusLabel } from '../../core/format';

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink],
  templateUrl: './admin-overview.html',
  styleUrl: './admin-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOverview {
  private readonly api = inject(AdminApiService);
  protected readonly auth = inject(AdminAuthService);

  protected readonly stats = signal<AdminStats | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly formatDate = formatDate;
  protected readonly relativeTime = relativeTime;
  protected readonly statusLabel = statusLabel;
  protected readonly actionLabel = actionLabel;

  protected readonly statusRows = computed(() => {
    const byStatus = this.stats()?.posts.byStatus ?? {};
    const entries = Object.entries(byStatus).filter(([, count]) => count > 0);
    const max = Math.max(1, ...entries.map(([, count]) => count));
    return entries.map(([status, count]) => ({
      status,
      label: statusLabel(status),
      count,
      width: Math.max(3, Math.round((count / max) * 100)),
    }));
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.stats.set(await firstValueFrom(this.api.stats()));
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Access denied. This session cannot read console telemetry.';
      }
      if (error.status === 0) {
        return 'API unreachable. Check the docker stack.';
      }
    }
    return 'Could not load console telemetry.';
  }
}
