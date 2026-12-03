import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  forwardRef,
  inject,
  input,
  signal,
  computed,
  type OnDestroy,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface TuiSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

let nextSelectId = 0;

@Component({
  selector: 'app-tui-select',
  templateUrl: './tui-select.html',
  styleUrl: './tui-select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TuiSelect),
      multi: true,
    },
  ],
})
export class TuiSelect implements ControlValueAccessor, OnDestroy {
  readonly label = input.required<string>();
  readonly options = input.required<readonly TuiSelectOption[]>();
  readonly placeholder = input('Select an option');
  readonly hint = input('');
  readonly ariaLabel = input<string | null>(null);

  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly listStyle = signal<Record<string, string>>({});

  protected readonly selectId = `tui-select-${nextSelectId++}`;
  protected readonly labelId = `${this.selectId}-label`;
  protected readonly listId = `${this.selectId}-listbox`;
  protected readonly hintId = `${this.selectId}-hint`;

  protected readonly selectedOption = computed(
    () => this.options().find((option) => option.value === this.value()) ?? null,
  );
  protected readonly selectedLabel = computed(() => this.selectedOption()?.label ?? '');

  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly onViewportChange = () => this.positionList();

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnDestroy(): void {
    this.detachViewportListeners();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
    if (this.open()) {
      this.activeIndex.set(this.selectedIndex());
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
    if (disabled) {
      this.open.set(false);
    }
  }

  protected toggle(): void {
    if (this.disabled()) {
      return;
    }
    if (this.open()) {
      this.close();
    } else {
      this.show();
    }
  }

  protected onButtonKeydown(event: KeyboardEvent): void {
    if (this.disabled()) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!this.open()) {
          this.show();
        } else {
          this.move(1);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open()) {
          this.show();
        } else {
          this.move(-1);
        }
        break;
      case 'Home':
        if (this.open()) {
          event.preventDefault();
          this.moveTo(0);
        }
        break;
      case 'End':
        if (this.open()) {
          event.preventDefault();
          this.moveTo(this.options().length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.open()) {
          this.selectActive();
        } else {
          this.show();
        }
        break;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          event.stopPropagation();
          this.close();
        }
        break;
      case 'Tab':
        if (this.open()) {
          this.close();
        }
        break;
      default:
        break;
    }
  }

  protected select(option: TuiSelectOption): void {
    if (option.disabled) {
      return;
    }
    this.value.set(option.value);
    this.onChange(option.value);
    this.onTouched();
    this.close();
    this.focusButton();
  }

  protected optionId(index: number): string {
    return `${this.selectId}-option-${index}`;
  }

  protected activeOptionId(): string | null {
    const index = this.activeIndex();
    return index >= 0 ? this.optionId(index) : null;
  }

  protected moveToHover(index: number): void {
    this.moveTo(index);
  }

  protected markTouched(): void {
    this.onTouched();
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.open()) {
      return;
    }
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  private show(): void {
    this.open.set(true);
    this.activeIndex.set(this.selectedIndex());
    this.positionList();
    this.attachViewportListeners();
  }

  private close(): void {
    this.open.set(false);
    this.detachViewportListeners();
  }

  private positionList(): void {
    const button =
      this.elementRef.nativeElement.querySelector<HTMLButtonElement>('.tui-select__button');
    if (!button) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const margin = 8;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(18 * 16, Math.max(120, openAbove ? spaceAbove : spaceBelow));

    this.listStyle.set(
      openAbove
        ? {
            position: 'fixed',
            left: `${rect.left}px`,
            bottom: `${window.innerHeight - rect.top + 2}px`,
            width: `${rect.width}px`,
            maxHeight: `${maxHeight}px`,
          }
        : {
            position: 'fixed',
            left: `${rect.left}px`,
            top: `${rect.bottom + 2}px`,
            width: `${rect.width}px`,
            maxHeight: `${maxHeight}px`,
          },
    );
  }

  private attachViewportListeners(): void {
    window.addEventListener('resize', this.onViewportChange);
    document.addEventListener('scroll', this.onViewportChange, true);
  }

  private detachViewportListeners(): void {
    window.removeEventListener('resize', this.onViewportChange);
    document.removeEventListener('scroll', this.onViewportChange, true);
  }

  private selectedIndex(): number {
    const index = this.options().findIndex((option) => option.value === this.value());
    return index >= 0 ? index : this.firstEnabledIndex();
  }

  private firstEnabledIndex(): number {
    return this.options().findIndex((option) => !option.disabled);
  }

  private move(direction: 1 | -1): void {
    const options = this.options();
    if (options.length === 0) {
      return;
    }
    let index = this.activeIndex();
    if (index < 0) {
      index = direction === 1 ? -1 : options.length;
    }

    for (let step = 0; step < options.length; step += 1) {
      index = (index + direction + options.length) % options.length;
      if (!options[index].disabled) {
        this.activeIndex.set(index);
        return;
      }
    }
  }

  private moveTo(index: number): void {
    if (index >= 0 && index < this.options().length && !this.options()[index].disabled) {
      this.activeIndex.set(index);
    }
  }

  private selectActive(): void {
    const option = this.options()[this.activeIndex()];
    if (option) {
      this.select(option);
    }
  }

  private focusButton(): void {
    const button =
      this.elementRef.nativeElement.querySelector<HTMLButtonElement>('.tui-select__button');
    button?.focus();
  }
}
