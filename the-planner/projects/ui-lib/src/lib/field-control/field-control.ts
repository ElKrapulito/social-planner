import {
  ChangeDetectionStrategy,
  Directive,
  effect,
  ElementRef,
  inject,
  signal,
} from '@angular/core';

/**
 * Styles a native `input`, `textarea` or `select` and exposes hooks used by
 * `lib-field` to connect the label, hint and error messages.
 *
 * Use it on the control inside a field:
 * `<input libFieldControl formControlName="email" />`
 */
@Directive({
  selector: 'input[libFieldControl], textarea[libFieldControl], select[libFieldControl]',
  host: {
    class: 'field-control',
    '[attr.id]': 'controlId()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-invalid]': 'invalid() ? "true" : null',
    '[class.field-control--invalid]': 'invalid()',
  },
})
export class FieldControl {
  private readonly element = inject(ElementRef) as ElementRef<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >;

  protected readonly controlId = signal<string | null>(null);
  protected readonly describedBy = signal<string | null>(null);
  protected readonly invalid = signal(false);
  private readonly required = signal<boolean | null>(null);

  constructor() {
    effect(() => {
      const required = this.required();
      if (required === null) {
        return;
      }

      if (required) {
        this.element.nativeElement.setAttribute('required', '');
      } else {
        this.element.nativeElement.removeAttribute('required');
      }
    });
  }

  /** @internal Called by `lib-field`. */
  setControlId(id: string): void {
    this.controlId.set(id);
  }

  /** @internal Called by `lib-field`. */
  setDescribedBy(ids: string | null): void {
    this.describedBy.set(ids);
  }

  /** @internal Called by `lib-field`. */
  setInvalid(invalid: boolean): void {
    this.invalid.set(invalid);
  }

  /** @internal Called by `lib-field`. */
  setRequired(required: boolean): void {
    this.required.set(required);
  }
}
