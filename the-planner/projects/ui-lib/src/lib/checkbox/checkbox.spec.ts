import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Checkbox } from './checkbox';

@Component({
  imports: [Checkbox, ReactiveFormsModule],
  template: `<lib-checkbox [formControl]="control">Email me reminders</lib-checkbox>`,
})
class CheckboxHost {
  readonly control = new FormControl(false);
}

describe('Checkbox', () => {
  let fixture: ComponentFixture<CheckboxHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckboxHost],
    }).compileComponents();

    fixture = TestBed.createComponent(CheckboxHost);
    await fixture.whenStable();
  });

  it('writes the form value into the native checkbox', async () => {
    fixture.componentInstance.control.setValue(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    expect(input.checked).toBe(true);
  });

  it('updates the form control when toggled', () => {
    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;

    input.checked = true;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.control.value).toBe(true);
  });

  it('reflects the form disabled state', async () => {
    fixture.componentInstance.control.disable();
    fixture.detectChanges();
    await fixture.whenStable();

    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    expect(input.disabled).toBe(true);
  });
});
