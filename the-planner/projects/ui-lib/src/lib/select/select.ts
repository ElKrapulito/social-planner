import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  forwardRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SelectOption {
  value: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

let nextSelectId = 0;

/**
 * Paper-styled select with a custom listbox.
 *
 * Use it like a native control: it implements `ControlValueAccessor`, so it
 * works with `formControlName`, `ngModel` and standalone `[value]` binding.
 * The popup list is rendered inside the component and positioned against the
 * viewport, so it stays usable inside scrolling dialogs.
 */
@Component({
  selector: 'lib-select',
  templateUrl: './select.html',
  styleUrl: './select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Select),
      multi: true,
    },
  ],
  host: {
    class: 'lib-select',
    '[class.select--open]': 'open()',
    '[class.select--sm]': "size() === 'sm'",
    '[class.select--invalid]': 'invalid()',
    '[class.select--disabled]': 'isDisabled()',
  },
})
export class Select implements ControlValueAccessor {
  readonly options = input<readonly SelectOption[]>([]);
  /** Value for standalone use. Form controls write through the CVA instead. */
  readonly value = input<string | null>(null);
  readonly placeholder = input('Select an option');
  readonly ariaLabel = input<string>();
  readonly size = input<'sm' | 'md'>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly valueChange = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');

  protected readonly baseId = `lib-select-${++nextSelectId}`;
  protected readonly listboxId = `${this.baseId}-listbox`;
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly controlId = signal<string | null>(null);
  protected readonly describedBy = signal<string | null>(null);
  protected readonly invalid = signal(false);
  protected readonly required = signal(false);
  protected readonly fieldLabel = signal<string | null>(null);
  protected readonly panelStyle = signal<Record<string, string>>({});

  private readonly formValue = signal<string | null>(null);
  private readonly formBound = signal(false);
  private readonly formDisabled = signal(false);

  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  protected readonly currentValue = computed(() =>
    this.formBound() ? this.formValue() : (this.value() ?? null),
  );
  protected readonly selectedOption = computed(
    () => this.options().find((option) => option.value === this.currentValue()) ?? null,
  );
  protected readonly activeDescendant = computed(() =>
    this.open() && this.activeIndex() >= 0 ? this.optionId(this.activeIndex()) : null,
  );

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private removeViewportListeners: (() => void) | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.removeViewportListeners?.());
  }

  writeValue(value: string | null): void {
    this.formValue.set(value ?? null);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.formBound.set(true);
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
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

  /** @internal Called by `lib-field`. */
  setLabel(label: string): void {
    this.fieldLabel.set(label);
  }

  protected optionId(index: number): string {
    return `${this.baseId}-option-${index}`;
  }

  protected toggle(): void {
    if (this.isDisabled()) {
      return;
    }

    if (this.open()) {
      this.close(true);
    } else {
      this.openList();
    }
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (this.isDisabled()) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.openList(event.key === 'ArrowUp');
        } else {
          this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
        }
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();
        if (!this.open()) {
          this.openList();
        } else {
          const option = this.options()[this.activeIndex()];
          if (option) {
            this.choose(option);
          }
        }
        break;
      }
      case 'Escape': {
        if (this.open()) {
          event.preventDefault();
          this.close(true);
        }
        break;
      }
      case 'Home': {
        if (this.open()) {
          event.preventDefault();
          this.activeIndex.set(this.firstEnabledIndex());
          this.scrollActiveIntoView();
        }
        break;
      }
      case 'End': {
        if (this.open()) {
          event.preventDefault();
          this.activeIndex.set(this.lastEnabledIndex());
          this.scrollActiveIntoView();
        }
        break;
      }
      case 'Tab': {
        if (this.open()) {
          this.close(false);
        }
        break;
      }
    }
  }

  protected setActive(index: number): void {
    if (!this.options()[index]?.disabled) {
      this.activeIndex.set(index);
    }
  }

  protected choose(option: SelectOption): void {
    if (option.disabled || this.isDisabled()) {
      return;
    }

    this.formValue.set(option.value);
    this.onChange(option.value);
    this.valueChange.emit(option.value);
    this.close(true);
  }

  private openList(preferLast = false): void {
    const options = this.options();
    if (!options.length || this.isDisabled()) {
      return;
    }

    const selectedIndex = options.findIndex(
      (option) => option.value === this.currentValue() && !option.disabled,
    );
    const fallback = preferLast ? this.lastEnabledIndex() : this.firstEnabledIndex();
    this.activeIndex.set(selectedIndex >= 0 ? selectedIndex : fallback);
    this.positionList();
    this.open.set(true);
    this.addViewportListeners();
    this.scrollActiveIntoView();
  }

  private close(focusTrigger: boolean): void {
    if (!this.open()) {
      return;
    }

    this.open.set(false);
    this.activeIndex.set(-1);
    this.removeViewportListeners?.();
    this.removeViewportListeners = null;
    this.onTouched();

    if (focusTrigger) {
      this.trigger()?.nativeElement.focus();
    }
  }

  private moveActive(direction: 1 | -1): void {
    const options = this.options();
    if (!options.length) {
      return;
    }

    let index = this.activeIndex();
    for (let step = 0; step < options.length; step++) {
      index = (index + direction + options.length) % options.length;
      if (!options[index].disabled) {
        break;
      }
    }

    this.activeIndex.set(index);
    this.scrollActiveIntoView();
  }

  private firstEnabledIndex(): number {
    return this.options().findIndex((option) => !option.disabled);
  }

  private lastEnabledIndex(): number {
    const options = this.options();
    for (let index = options.length - 1; index >= 0; index--) {
      if (!options[index].disabled) {
        return index;
      }
    }
    return -1;
  }

  private scrollActiveIntoView(): void {
    queueMicrotask(() => {
      const id = this.optionId(this.activeIndex());
      const element = document.getElementById(id);
      if (element && typeof element.scrollIntoView === 'function') {
        element.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  private positionList(): void {
    const element = this.trigger()?.nativeElement;
    if (!element) {
      return;
    }

    const rect = element.getBoundingClientRect();
    const gap = 6;
    const compact =
      typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 40rem)').matches;
    const rowHeight = compact ? 45 : 34;
    const estimatedHeight = Math.min(this.options().length * rowHeight + 14, compact ? 420 : 320);
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const openAbove = spaceBelow < Math.min(estimatedHeight, 180) && spaceAbove > spaceBelow;
    const available = Math.max(120, openAbove ? spaceAbove : spaceBelow);
    const minWidth = Math.max(rect.width, 160);
    const alignRight = rect.left + Math.max(minWidth, 240) > window.innerWidth - 8;

    const style: Record<string, string> = {
      minWidth: `${minWidth}px`,
      maxHeight: `${Math.min(estimatedHeight, available)}px`,
    };

    if (alignRight) {
      style['right'] = `${Math.max(8, window.innerWidth - rect.right)}px`;
    } else {
      style['left'] = `${Math.max(8, rect.left)}px`;
    }

    if (openAbove) {
      style['bottom'] = `${window.innerHeight - rect.top + gap}px`;
    } else {
      style['top'] = `${rect.bottom + gap}px`;
    }

    this.panelStyle.set(style);
  }

  private addViewportListeners(): void {
    this.removeViewportListeners?.();

    const onScroll = (event: Event): void => {
      const target = event.target as Node | null;
      if (target && this.host.nativeElement.contains(target)) {
        return;
      }
      this.close(false);
    };

    const onResize = (): void => this.close(false);
    const onPointerDown = (event: PointerEvent): void => {
      if (!this.host.nativeElement.contains(event.target as Node)) {
        this.close(false);
      }
    };

    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerdown', onPointerDown, true);

    this.removeViewportListeners = () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }
}
