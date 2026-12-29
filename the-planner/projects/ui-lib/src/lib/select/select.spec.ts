import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Field } from '../field/field';
import { Select, type SelectOption } from './select';

const OPTIONS: SelectOption[] = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'linkedin', label: 'LinkedIn', disabled: true },
];

@Component({
  imports: [Select, ReactiveFormsModule],
  template: `<lib-select [formControl]="control" [options]="options" ariaLabel="Platform" />`,
})
class SelectHost {
  readonly control = new FormControl('instagram');
  readonly options = OPTIONS;
}

@Component({
  imports: [Field, Select],
  template: `
    <lib-field label="Platform" error="Pick a platform." required>
      <lib-select [options]="options" />
    </lib-field>
  `,
})
class SelectFieldHost {
  readonly options = OPTIONS;
}

describe('Select', () => {
  let fixture: ComponentFixture<SelectHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SelectHost] }).compileComponents();
    fixture = TestBed.createComponent(SelectHost);
    await fixture.whenStable();
  });

  function trigger(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector(
      '.select__trigger',
    ) as HTMLButtonElement;
  }

  it('renders the selected option label', () => {
    expect(trigger().textContent).toContain('Instagram');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the listbox and updates the form value', async () => {
    trigger().click();
    fixture.detectChanges();
    await fixture.whenStable();

    const list = (fixture.nativeElement as HTMLElement).querySelector('[role="listbox"]');
    expect(list).toBeTruthy();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    const options = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="option"]');
    (options[1] as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.control.value).toBe('tiktok');
    expect(trigger().textContent).toContain('TikTok');
  });

  it('supports keyboard selection and skips disabled options', async () => {
    trigger().focus();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-activedescendant')).toBeTruthy();

    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.control.value).toBe('tiktok');
  });

  it('is wired to the field label, error and required state', async () => {
    const fieldFixture = TestBed.createComponent(SelectFieldHost);
    await fieldFixture.whenStable();

    const host = fieldFixture.nativeElement as HTMLElement;
    const label = host.querySelector('label') as HTMLLabelElement;
    const triggerButton = host.querySelector('.select__trigger') as HTMLButtonElement;
    const error = host.querySelector('.field__error') as HTMLElement;

    expect(label.htmlFor).toBe(triggerButton.id);
    expect(triggerButton.getAttribute('aria-invalid')).toBe('true');
    expect(triggerButton.getAttribute('aria-required')).toBe('true');
    expect(triggerButton.getAttribute('aria-describedby')).toContain(error.id);
  });
});
