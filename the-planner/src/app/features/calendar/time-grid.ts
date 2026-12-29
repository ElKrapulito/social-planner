import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  output,
} from '@angular/core';
import type { Post } from '../../core/models';
import {
  APP_LOCALE,
  PLATFORM_SHORT,
  dateKey,
  formatDayLong,
  formatTime,
  isSameDay,
  postCaption,
  postMediaAlt,
} from '../posts/post-utils';

const START_HOUR = 6;
const END_HOUR = 22;
const HOUR_HEIGHT = 52;

@Component({
  selector: 'app-time-grid',
  templateUrl: './time-grid.html',
  styleUrl: './time-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeGrid {
  readonly days = input.required<Date[]>();
  readonly posts = input.required<Post[]>();
  readonly today = input(new Date());
  readonly canAdd = input(true, { transform: booleanAttribute });

  readonly postSelected = output<Post>();
  readonly addRequested = output<Date>();
  readonly daySelected = output<Date>();

  protected readonly hours = Array.from(
    { length: END_HOUR - START_HOUR },
    (_, index) => START_HOUR + index,
  );
  protected readonly gridHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
  protected readonly caption = postCaption;
  protected readonly mediaAlt = postMediaAlt;
  protected readonly gridColumns = computed(
    () => `3.25rem repeat(${this.days().length}, minmax(7rem, 1fr))`,
  );

  protected postsFor(day: Date): Post[] {
    const key = dateKey(day);
    return this.posts()
      .filter((post) => post.scheduledAt && dateKey(new Date(post.scheduledAt)) === key)
      .sort(
        (a, b) =>
          new Date(a.scheduledAt as string).getTime() - new Date(b.scheduledAt as string).getTime(),
      );
  }

  protected postTop(post: Post): number {
    const date = new Date(post.scheduledAt as string);
    const minutes = date.getHours() * 60 + date.getMinutes();
    const start = START_HOUR * 60;
    const offset = ((minutes - start) / 60) * HOUR_HEIGHT;
    const reserved = this.days().length === 1 ? 250 : 115;
    return Math.max(2, Math.min(this.gridHeight - reserved, offset));
  }

  protected timeOf(post: Post): string {
    return post.scheduledAt ? formatTime(new Date(post.scheduledAt)) : '';
  }

  protected platformShort(post: Post): string {
    return post.targets.map((target) => PLATFORM_SHORT[target.platform]).join('·');
  }

  protected weekday(day: Date): string {
    return new Intl.DateTimeFormat(APP_LOCALE, { weekday: 'short' }).format(day);
  }

  protected addLabel(day: Date): string {
    return $localize`:@@calendar.addPost:Add a post on ${formatDayLong(day)}`;
  }

  protected eventLabel(post: Post): string {
    return `${this.timeOf(post)} · ${this.platformShort(post)} · ${this.caption(post.caption)}`;
  }

  protected isToday(day: Date): boolean {
    return isSameDay(day, this.today());
  }

  protected onColumnClick(day: Date, event: MouseEvent): void {
    if (!this.canAdd() || (event.target as HTMLElement).closest('.tg-event')) {
      return;
    }
    const element = event.currentTarget as HTMLElement;
    const offset = event.clientY - element.getBoundingClientRect().top;
    const hour = Math.min(
      END_HOUR - 1,
      Math.max(START_HOUR, START_HOUR + Math.floor(offset / HOUR_HEIGHT)),
    );
    const date = new Date(day);
    date.setHours(hour, 0, 0, 0);
    this.addRequested.emit(date);
  }

  protected onAdd(day: Date, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.canAdd()) {
      return;
    }
    const date = new Date(day);
    date.setHours(9, 0, 0, 0);
    this.addRequested.emit(date);
  }

  protected selectDay(day: Date): void {
    this.daySelected.emit(day);
  }
}
