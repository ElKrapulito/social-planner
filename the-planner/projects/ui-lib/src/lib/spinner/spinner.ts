import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SpinnerSize = 'sm' | 'md' | 'lg';

/** Circular loading indicator with a visually hidden status label. */
@Component({
  selector: 'lib-spinner',
  templateUrl: './spinner.html',
  styleUrl: './spinner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-spinner',
    role: 'status',
  },
})
export class Spinner {
  readonly size = input<SpinnerSize>('md');
  readonly label = input('Loading');

  protected readonly classes = computed(() => `spinner spinner--${this.size()}`);
}
