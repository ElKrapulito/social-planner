import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

export type BadgeTone =
  'primary' | 'secondary' | 'highlight' | 'accent' | 'surface' | 'natural1' | 'natural2';

export type BadgeSize = 'sm' | 'md';

/** Small status label or category chip. */
@Component({
  selector: 'lib-badge',
  templateUrl: './badge.html',
  styleUrl: './badge.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-badge',
  },
})
export class Badge {
  readonly tone = input<BadgeTone>('highlight');
  readonly size = input<BadgeSize>('md');
  readonly dot = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(() =>
    ['badge', `badge--${this.tone()}`, `badge--${this.size()}`].join(' '),
  );
}
