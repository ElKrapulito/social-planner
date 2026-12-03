import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Alert, Badge, Button, Select, Spinner } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import type { Post, PostStatus, SocialPlatform } from '../../core/models';
import { WorkspaceStore } from '../../core/workspace.store';
import { ComposerDialog } from '../posts/composer-dialog';
import { PostDetailDialog } from '../posts/post-detail-dialog';
import {
  PLATFORM_SHORT,
  STATUS_META,
  STATUS_ORDER,
  addDays,
  addMonths,
  dateKey,
  formatDayLong,
  formatMonth,
  formatRange,
  formatTime,
  isSameDay,
  postCaption,
  postMediaAlt,
  startOfDay,
  startOfWeek,
  weekdayLabels,
} from '../posts/post-utils';
import { TimeGrid } from './time-grid';

type CalendarView = 'month' | 'week' | 'day';
type PlatformFilter = 'all' | SocialPlatform;
type StatusFilter = 'all' | PostStatus;

interface MonthCell {
  key: string;
  date: Date;
  inMonth: boolean;
  isToday: boolean;
  posts: Post[];
}

@Component({
  selector: 'app-calendar-page',
  imports: [Alert, Badge, Button, Select, Spinner, ComposerDialog, PostDetailDialog, TimeGrid],
  templateUrl: './calendar-page.html',
  styleUrl: './calendar-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly store = inject(WorkspaceStore);

  private readonly workspaceReady = signal(false);

  protected readonly view = signal<CalendarView>('month');
  protected readonly cursor = signal(startOfDay(new Date()));
  protected readonly today = signal(startOfDay(new Date()));
  protected readonly posts = signal<Post[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly platformFilter = signal<PlatformFilter>('all');
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly composerOpen = signal(false);
  protected readonly composerDate = signal<Date | null>(null);
  protected readonly editingPost = signal<Post | null>(null);

  protected readonly detailOpen = signal(false);
  protected readonly selectedPost = signal<Post | null>(null);

  protected readonly canCreate = computed(() => this.store.has('posts:create'));
  protected readonly platformShort = PLATFORM_SHORT;
  protected readonly statusMeta = STATUS_META;
  protected readonly statusOptions = [
    { value: 'all', label: $localize`:@@calendar.allStatuses:All statuses` },
    ...STATUS_ORDER.map((status) => ({ value: status, label: STATUS_META[status].label })),
  ];
  protected readonly weekdayLabels = weekdayLabels();
  protected readonly caption = postCaption;
  protected readonly mediaAlt = postMediaAlt;

  protected readonly weekDays = computed(() => {
    const start = startOfWeek(this.cursor());
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  });

  protected readonly dayArray = computed(() => [this.cursor()]);

  protected readonly filteredPosts = computed(() => {
    const platform = this.platformFilter();
    const status = this.statusFilter();
    return this.posts().filter((post) => {
      if (status !== 'all' && post.status !== status) {
        return false;
      }
      if (platform !== 'all' && !post.targets.some((target) => target.platform === platform)) {
        return false;
      }
      return true;
    });
  });

  protected readonly scheduledPosts = computed(() =>
    this.filteredPosts().filter((post) => Boolean(post.scheduledAt)),
  );

  protected readonly unscheduledPosts = computed(() =>
    this.filteredPosts()
      .filter((post) => !post.scheduledAt)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
  );

  protected readonly monthCells = computed<MonthCell[]>(() => {
    const cursor = this.cursor();
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeek(first);
    const scheduled = this.scheduledPosts();
    return Array.from({ length: 42 }, (_, index) => {
      const date = startOfDay(addDays(gridStart, index));
      const key = dateKey(date);
      return {
        key,
        date,
        inMonth: date.getMonth() === cursor.getMonth(),
        isToday: isSameDay(date, this.today()),
        posts: scheduled
          .filter((post) => dateKey(new Date(post.scheduledAt as string)) === key)
          .sort(
            (a, b) =>
              new Date(a.scheduledAt as string).getTime() -
              new Date(b.scheduledAt as string).getTime(),
          ),
      };
    });
  });

  protected readonly title = computed(() => {
    const cursor = this.cursor();
    switch (this.view()) {
      case 'day':
        return formatDayLong(cursor);
      case 'week': {
        const days = this.weekDays();
        return formatRange(days[0], days[6]);
      }
      default:
        return formatMonth(cursor);
    }
  });

  protected readonly rangeLabel = computed(() => {
    switch (this.view()) {
      case 'week':
        return $localize`:@@calendar.weekRange:Monday start · 06:00–22:00 · local time`;
      case 'day':
        return $localize`:@@calendar.dayRange:Single day · 06:00–22:00 · local time`;
      default:
        return $localize`:@@calendar.monthRange:Month grid · Monday start · local time`;
    }
  });

  protected readonly stats = computed(() => {
    const posts = this.filteredPosts();
    return {
      total: posts.length,
      draft: posts.filter((post) => post.status === 'draft').length,
      review: posts.filter(
        (post) => post.status === 'pending_approval' || post.status === 'changes_requested',
      ).length,
      scheduled: posts.filter((post) => post.status === 'scheduled' || post.status === 'approved')
        .length,
      published: posts.filter((post) => post.status === 'published').length,
      feedback: posts.reduce(
        (total, post) => total + post.feedback.filter((item) => !item.resolved).length,
        0,
      ),
    };
  });

  protected readonly dayPosts = computed(() => {
    const key = dateKey(this.cursor());
    return this.scheduledPosts()
      .filter((post) => dateKey(new Date(post.scheduledAt as string)) === key)
      .sort(
        (a, b) =>
          new Date(a.scheduledAt as string).getTime() - new Date(b.scheduledAt as string).getTime(),
      );
  });

  constructor() {
    effect(() => {
      if (!this.workspaceReady()) {
        return;
      }
      const workspaceId = this.store.currentId();
      if (workspaceId) {
        void this.load(workspaceId);
      }
    });

    afterNextRender(() => {
      void this.applyWorkspaceDeepLink();
    });
  }

  /**
   * Applies `?workspace=<id>` from cross-app links once the workspace list is
   * available. Unknown ids keep the preferred workspace instead of failing.
   */
  private async applyWorkspaceDeepLink(): Promise<void> {
    const requested = this.route.snapshot.queryParamMap.get('workspace');
    if (!requested) {
      this.workspaceReady.set(true);
      return;
    }

    try {
      await this.store.ensureLoaded();
      const hasAccess = this.store.workspaces().some((entry) => entry.workspace.id === requested);
      if (hasAccess && this.store.currentId() !== requested) {
        await this.store.select(requested);
      }
    } catch {
      // Keep the preferred workspace when the workspace list cannot be loaded.
    } finally {
      this.workspaceReady.set(true);
    }

    try {
      await this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { workspace: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    } catch {
      // The deep link already applied; failing to tidy the URL must not block the page.
    }
  }

  protected async load(workspaceId = this.store.currentId()): Promise<void> {
    if (!workspaceId) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      const posts = await firstValueFrom(this.api.listPosts(workspaceId));
      if (this.store.currentId() === workspaceId) {
        this.posts.set(posts);
      }
    } catch (error) {
      if (this.store.currentId() === workspaceId) {
        this.error.set(this.describeError(error));
      }
    } finally {
      this.loading.set(false);
    }
  }

  protected setView(view: CalendarView): void {
    this.view.set(view);
  }

  protected move(direction: 1 | -1): void {
    const cursor = this.cursor();
    switch (this.view()) {
      case 'month':
        this.cursor.set(startOfDay(addMonths(cursor, direction)));
        break;
      case 'week':
        this.cursor.set(startOfDay(addDays(cursor, direction * 7)));
        break;
      default:
        this.cursor.set(startOfDay(addDays(cursor, direction)));
    }
  }

  protected goToday(): void {
    const today = startOfDay(new Date());
    this.today.set(today);
    this.cursor.set(today);
  }

  protected openDay(date: Date): void {
    this.cursor.set(startOfDay(date));
    this.view.set('day');
  }

  protected openComposer(date: Date | null = null): void {
    if (!this.canCreate()) {
      return;
    }
    this.editingPost.set(null);
    this.composerDate.set(date);
    this.composerOpen.set(true);
  }

  protected editFromDetail(post: Post): void {
    if (!this.store.has('posts:edit')) {
      return;
    }
    this.detailOpen.set(false);
    this.editingPost.set(post);
    this.composerDate.set(null);
    this.composerOpen.set(true);
  }

  protected openDetail(post: Post): void {
    this.selectedPost.set(post);
    this.detailOpen.set(true);
  }

  protected async composerSaved(post: Post): Promise<void> {
    this.posts.update((posts) => {
      const exists = posts.some((entry) => entry.id === post.id);
      return exists
        ? posts.map((entry) => (entry.id === post.id ? post : entry))
        : [...posts, post];
    });
    this.editingPost.set(null);
    this.composerDate.set(null);
    await this.store.loadWorkspaceData();
  }

  protected async detailChanged(post: Post): Promise<void> {
    this.posts.update((posts) => posts.map((entry) => (entry.id === post.id ? post : entry)));
    this.selectedPost.set(post);
    await this.store.loadWorkspaceData();
  }

  protected addOnDay(date: Date): void {
    if (!this.canCreate()) {
      return;
    }
    const value = new Date(date);
    value.setHours(9, 0, 0, 0);
    this.openComposer(value);
  }

  protected monthPostsFor(cell: MonthCell, limit: number): Post[] {
    return cell.posts.slice(0, limit);
  }

  protected platformOf(post: Post): string {
    return post.targets.map((target) => this.platformShort[target.platform]).join('·');
  }

  protected postTime(post: Post): string {
    return post.scheduledAt ? formatTime(new Date(post.scheduledAt)) : '';
  }

  protected statusLabel(status: PostStatus): string {
    return this.statusMeta[status].label;
  }

  protected viewLabel(): string {
    switch (this.view()) {
      case 'day':
        return $localize`:@@calendar.dayView:day`;
      case 'week':
        return $localize`:@@calendar.weekView:week`;
      default:
        return $localize`:@@calendar.monthView:month`;
    }
  }

  protected openDayLabel(date: Date): string {
    return $localize`:@@calendar.openDay:Open ${formatDayLong(date)}`;
  }

  protected addPostLabel(date: Date): string {
    return $localize`:@@calendar.addPost:Add a post on ${formatDayLong(date)}`;
  }

  protected resetFilters(): void {
    this.platformFilter.set('all');
    this.statusFilter.set('all');
  }

  protected onPlatformFilter(value: PlatformFilter): void {
    this.platformFilter.set(value);
  }

  protected onStatusFilter(value: string): void {
    this.statusFilter.set(value as StatusFilter);
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) {
        return message.join(' ');
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return $localize`:@@calendar.loadError:Could not load the calendar. Check the API connection.`;
  }
}
