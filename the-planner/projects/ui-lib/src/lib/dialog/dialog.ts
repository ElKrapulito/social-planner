import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';

let nextDialogId = 0;

/**
 * Accessible modal built on the native `<dialog>` element. The browser handles
 * the focus trap, Escape key and top layer; Angular keeps the `open` model in sync.
 *
 * Project the footer actions with `libDialogActions`.
 */
@Component({
  selector: 'lib-dialog',
  templateUrl: './dialog.html',
  styleUrl: './dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-dialog',
    '[class.dialog--lg]': "size() === 'lg'",
  },
})
export class Dialog {
  readonly open = model(false);
  readonly heading = input.required<string>();
  readonly closeLabel = input('Close');
  readonly size = input<'md' | 'lg'>('md');
  readonly showClose = input(true, { transform: booleanAttribute });
  readonly closeOnBackdrop = input(true, { transform: booleanAttribute });

  protected readonly headingId = `lib-dialog-title-${++nextDialogId}`;
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const open = this.open();
      const element = this.dialog()?.nativeElement;

      if (!element) {
        return;
      }

      if (open) {
        if (typeof element.showModal === 'function') {
          if (!element.open) {
            element.showModal();
          }
        } else {
          element.setAttribute('open', '');
        }
        return;
      }

      if (typeof element.close === 'function' && element.open) {
        element.close();
      } else {
        element.removeAttribute('open');
      }
    });
  }

  protected close(): void {
    this.open.set(false);
  }

  protected handleClose(): void {
    if (this.open()) {
      this.open.set(false);
    }
  }

  protected handleBackdropClick(event: MouseEvent): void {
    if (!this.closeOnBackdrop()) {
      return;
    }

    if (event.target === this.dialog()?.nativeElement) {
      this.open.set(false);
    }
  }
}
