import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  effect,
  input,
} from '@angular/core';
import { FieldControl } from '../field-control/field-control';

let nextFieldId = 0;

/**
 * Label + hint + error wrapper for a native form control.
 *
 * Add `libFieldControl` to the projected input, textarea or select so the
 * library can wire up ids, `aria-describedby` and `aria-invalid`.
 *
 * ```html
 * <lib-field label="Name" [error]="nameError()" required>
 *   <input libFieldControl formControlName="name" />
 * </lib-field>
 * ```
 */
@Component({
  selector: 'lib-field',
  templateUrl: './field.html',
  styleUrl: './field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-field',
  },
})
export class Field {
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly error = input<string>();
  readonly required = input(false, { transform: booleanAttribute });
  /** Text shown next to optional fields. Pass an empty string to hide it. */
  readonly optionalText = input('(optional)');
  /** Override the generated id used for the control and label. */
  readonly controlId = input<string>();
  readonly labelHidden = input(false, { transform: booleanAttribute });

  private readonly autoId = `lib-field-${++nextFieldId}`;
  protected readonly id = computed(() => this.controlId() || this.autoId);
  protected readonly hintId = computed(() => `${this.id()}-hint`);
  protected readonly errorId = computed(() => `${this.id()}-error`);
  private readonly control = contentChild(FieldControl);

  constructor() {
    effect(() => {
      const control = this.control();
      if (!control) {
        return;
      }

      const hintId = this.hint() ? this.hintId() : null;
      const errorId = this.error() ? this.errorId() : null;

      control.setControlId(this.id());
      control.setDescribedBy([hintId, errorId].filter(Boolean).join(' ') || null);
      control.setInvalid(Boolean(this.error()));
      control.setRequired(this.required());
    });
  }
}
