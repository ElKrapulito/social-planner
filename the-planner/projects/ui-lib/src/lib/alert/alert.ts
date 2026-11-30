import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

/** Inline feedback banner for info, success, warnings and errors. */
@Component({
  selector: 'lib-alert',
  templateUrl: './alert.html',
  styleUrl: './alert.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-alert',
  },
})
export class Alert {
  readonly tone = input<AlertTone>('info');
  readonly title = input<string>();

  protected readonly classes = computed(() => `alert alert--${this.tone()}`);
  protected readonly role = computed(() =>
    this.tone() === 'error' || this.tone() === 'warning' ? 'alert' : 'status',
  );
}
