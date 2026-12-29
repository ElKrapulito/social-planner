import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';

export type AvatarSize = 'sm' | 'md' | 'lg';
export type AvatarTone = 'highlight' | 'accent' | 'natural1' | 'surface';

/** Profile image with a hand-drawn frame and initials fallback. */
@Component({
  selector: 'lib-avatar',
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-avatar',
  },
})
export class Avatar {
  readonly src = input<string>();
  readonly alt = input<string>();
  readonly name = input<string>();
  readonly size = input<AvatarSize>('md');
  readonly tone = input<AvatarTone>('highlight');

  protected readonly failed = signal(false);
  protected readonly label = computed(() => this.alt() || this.name() || '');
  protected readonly imageVisible = computed(() => Boolean(this.src()) && !this.failed());
  protected readonly classes = computed(() =>
    ['avatar', `avatar--${this.size()}`, `avatar--${this.tone()}`].join(' '),
  );

  protected readonly initials = computed(() => {
    const parts = (this.name() || '').trim().split(/\s+/).filter(Boolean);

    if (!parts.length) {
      return '?';
    }

    const first = parts[0][0];
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return `${first}${last}`.toUpperCase();
  });

  constructor() {
    effect(() => {
      this.src();
      this.failed.set(false);
    });
  }

  protected onImageError(): void {
    this.failed.set(true);
  }
}
