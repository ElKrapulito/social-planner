import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Styles a native `<button>` or `<a>` as a chunky cartoon button.
 *
 * The native element stays in the DOM, so form submission, links, disabled
 * state and assistive technology all keep their default behaviour.
 *
 * ```html
 * <button libButton type="submit">Save</button>
 * <a libButton href="/planner" variant="secondary">Open planner</a>
 * <button libButton [loading]="saving()">Publishing…</button>
 * ```
 */
@Component({
  selector: 'button[libButton], a[libButton]',
  template: '<span class="btn__spinner" aria-hidden="true"></span><ng-content></ng-content>',
  styleUrl: './button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'btn',
    '[class.btn--primary]': "variant() === 'primary'",
    '[class.btn--secondary]': "variant() === 'secondary'",
    '[class.btn--ghost]': "variant() === 'ghost'",
    '[class.btn--dark]': "variant() === 'dark'",
    '[class.btn--sm]': "size() === 'sm'",
    '[class.btn--md]': "size() === 'md'",
    '[class.btn--lg]': "size() === 'lg'",
    '[class.btn--full]': 'fullWidth()',
    '[class.is-loading]': 'loading()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
    '(click)': 'onClick($event)',
  },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly fullWidth = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });

  private readonly element = inject(ElementRef) as ElementRef<HTMLElement>;

  constructor() {
    const element = this.element.nativeElement;

    // Native buttons default to submit inside a form; opt into the safer default.
    if (element.tagName === 'BUTTON' && !element.hasAttribute('type')) {
      element.setAttribute('type', 'button');
    }
  }

  protected onClick(event: Event): void {
    if (this.loading() || this.element.nativeElement.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
}
