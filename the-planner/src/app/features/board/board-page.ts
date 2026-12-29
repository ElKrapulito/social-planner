import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Alert,
  Button,
  KanbanBoard,
  Select,
  Spinner,
  type KanbanCard,
  type KanbanColumn,
} from 'ui-lib';
import { ApiService } from '../../core/api.service';
import type { Post, PostStatus } from '../../core/models';
import { WorkspaceStore } from '../../core/workspace.store';
import { ComposerDialog } from '../posts/composer-dialog';
import {
  APP_LOCALE,
  PLATFORM_SHORT,
  STATUS_META,
  STATUS_ORDER,
  formatDayShort,
  formatTime,
  postCaption,
  postMediaAlt,
  statusMeta,
} from '../posts/post-utils';
import { PostDetailDialog } from '../posts/post-detail-dialog';

type StatusFilter = 'all' | PostStatus;

const capitalize = (value: string): string =>
  value.replace(/^./, (character) => character.toUpperCase());

const monthFormatter = new Intl.DateTimeFormat(APP_LOCALE, { month: 'long' });
const weekdayFormatter = new Intl.DateTimeFormat(APP_LOCALE, { weekday: 'long' });

@Component({
  selector: 'app-board-page',
  imports: [Alert, Button, KanbanBoard, Select, Spinner, ComposerDialog, PostDetailDialog],
  templateUrl: './board-page.html',
  styleUrl: './board-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardPage {
  private readonly api = inject(ApiService);
  protected readonly store = inject(WorkspaceStore);

  protected readonly posts = signal<Post[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly selectedYear = signal(new Date().getFullYear());
  protected readonly selectedMonth = signal(new Date().getMonth());
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly detailOpen = signal(false);
  protected readonly selectedPost = signal<Post | null>(null);
  protected readonly composerOpen = signal(false);
  protected readonly editingPost = signal<Post | null>(null);

  protected readonly monthLabel = $localize`:@@board.month:Month`;
  protected readonly yearLabel = $localize`:@@board.year:Year`;
  protected readonly statusLabel = $localize`:@@board.status:Status`;
  protected readonly emptyColumnLabel = $localize`:@@board.emptyColumn:No posts`;
  protected readonly boardLabel = $localize`:@@board.boardLabel:Content board`;

  protected readonly monthOptions = Array.from({ length: 12 }, (_, month) => ({
    value: String(month),
    label: capitalize(monthFormatter.format(new Date(2024, month, 1))),
  }));

  protected readonly weekdayNames = Array.from({ length: 7 }, (_, index) =>
    capitalize(weekdayFormatter.format(new Date(2024, 0, 1 + index))),
  );

  protected readonly statusOptions = [
    { value: 'all', label: $localize`:@@board.allStatuses:All statuses` },
    ...STATUS_ORDER.map((status) => ({
      value: status,
      label: STATUS_META[status].label,
    })),
  ];

  protected readonly yearOptions = computed(() => {
    const years = new Set<number>([new Date().getFullYear(), this.selectedYear()]);
    for (const post of this.posts()) {
      if (post.scheduledAt) {
        years.add(new Date(post.scheduledAt).getFullYear());
      }
    }
    return [...years]
      .sort((a, b) => b - a)
      .map((year) => ({ value: String(year), label: String(year) }));
  });

  protected readonly columns = computed<KanbanColumn[]>(() => {
    const year = this.selectedYear();
    const month = this.selectedMonth();
    const status = this.statusFilter();
    const buckets: Post[][] = Array.from({ length: 7 }, () => []);

    for (const post of this.posts()) {
      if (!post.scheduledAt) {
        continue;
      }
      const date = new Date(post.scheduledAt);
      if (
        Number.isNaN(date.getTime()) ||
        date.getFullYear() !== year ||
        date.getMonth() !== month ||
        (status !== 'all' && post.status !== status)
      ) {
        continue;
      }
      buckets[(date.getDay() + 6) % 7].push(post);
    }

    return this.weekdayNames.map((name, index) => ({
      id: `weekday-${index}`,
      title: name,
      cards: buckets[index]
        .sort(
          (a, b) =>
            new Date(a.scheduledAt as string).getTime() -
            new Date(b.scheduledAt as string).getTime(),
        )
        .map((post) => this.toCard(post)),
    }));
  });

  protected readonly totalCards = computed(() =>
    this.columns().reduce((total, column) => total + column.cards.length, 0),
  );

  constructor() {
    effect(() => {
      const workspaceId = this.store.currentId();
      if (!workspaceId) {
        this.posts.set([]);
        return;
      }
      void this.load(workspaceId);
    });
  }

  protected async load(workspaceId = this.store.currentId()): Promise<void> {
    if (!workspaceId) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      this.posts.set(await firstValueFrom(this.api.listPosts(workspaceId)));
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected onMonthChange(value: string): void {
    this.selectedMonth.set(Number(value));
  }

  protected onYearChange(value: string): void {
    this.selectedYear.set(Number(value));
  }

  protected onStatusChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
  }

  protected openDetail(card: KanbanCard): void {
    const post = this.posts().find((entry) => entry.id === card.id);
    if (!post) {
      return;
    }
    this.selectedPost.set(post);
    this.detailOpen.set(true);
  }

  protected editFromDetail(post: Post): void {
    this.detailOpen.set(false);
    this.editingPost.set(post);
    this.composerOpen.set(true);
  }

  protected composerSaved(post: Post): void {
    this.upsert(post);
    this.composerOpen.set(false);
    this.editingPost.set(null);
  }

  protected detailChanged(post: Post): void {
    this.upsert(post);
    this.selectedPost.set(post);
  }

  private toCard(post: Post): KanbanCard {
    const date = new Date(post.scheduledAt as string);
    const meta = statusMeta(post.status);
    const media = post.media[0];

    return {
      id: post.id,
      title: postCaption(post.caption),
      subtitle: `${formatDayShort(date)} · ${formatTime(date)}`,
      meta: `${post.authorName} · ${this.platforms(post)}`,
      imageUrl: media?.url,
      imageAlt: postMediaAlt(media?.altText),
      badge: {
        label: meta.short,
        tone: meta.tone,
      },
    };
  }

  private platforms(post: Post): string {
    if (post.targets.length === 0) {
      return '—';
    }
    return post.targets.map((target) => PLATFORM_SHORT[target.platform]).join('·');
  }

  private upsert(post: Post): void {
    this.posts.update((posts) =>
      posts.some((entry) => entry.id === post.id)
        ? posts.map((entry) => (entry.id === post.id ? post : entry))
        : [post, ...posts],
    );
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
    return $localize`:@@board.loadError:Could not load the board. Check the API connection.`;
  }
}
