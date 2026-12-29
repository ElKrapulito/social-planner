import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  model,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-tui-modal',
  templateUrl: './tui-modal.html',
  styleUrl: './tui-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TuiModal {
  readonly open = model(false);
  readonly heading = input.required<string>();
  readonly wide = input(false);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog()?.nativeElement;
      if (!element) {
        return;
      }

      if (this.open()) {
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

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog()?.nativeElement) {
      this.close();
    }
  }
}
