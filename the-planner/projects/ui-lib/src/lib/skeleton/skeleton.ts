import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

export type SkeletonVariant = 'text' | 'block' | 'circle';

/** Pulsing placeholder for content that is still loading. Decorative only. */
@Component({
  selector: 'lib-skeleton',
  template: '',
  styleUrl: './skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'skeleton',
    '[class.skeleton--text]': "variant() === 'text'",
    '[class.skeleton--circle]': "variant() === 'circle'",
    '[class.skeleton--animated]': 'animated()',
    '[style.width]': 'resolvedWidth()',
    '[style.height]': 'resolvedHeight()',
    'aria-hidden': 'true',
  },
})
export class Skeleton {
  readonly variant = input<SkeletonVariant>('block');
  readonly width = input<string>();
  readonly height = input<string>();
  readonly animated = input(true, { transform: booleanAttribute });

  protected readonly resolvedWidth = computed(
    () => this.width() ?? (this.variant() === 'circle' ? '3rem' : '100%'),
  );

  protected readonly resolvedHeight = computed(() => {
    if (this.height()) {
      return this.height();
    }

    switch (this.variant()) {
      case 'text':
        return '1em';
      case 'circle':
        return '3rem';
      default:
        return '8rem';
    }
  });
}
