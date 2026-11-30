import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Field } from './field';
import { FieldControl } from '../field-control/field-control';

@Component({
  imports: [Field, FieldControl],
  template: `
    <lib-field label="Email" hint="We never share it." error="That email looks off." required>
      <input libFieldControl />
    </lib-field>
  `,
})
class FieldHost {}

describe('Field', () => {
  let fixture: ComponentFixture<FieldHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FieldHost],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldHost);
    await fixture.whenStable();
  });

  it('connects the label to the projected control', () => {
    const host = fixture.nativeElement as HTMLElement;
    const label = host.querySelector('label') as HTMLLabelElement;
    const input = host.querySelector('input') as HTMLInputElement;

    expect(label.htmlFor).toBe(input.id);
    expect(input.id).toBeTruthy();
  });

  it('wires hint and error text through aria-describedby', () => {
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('input') as HTMLInputElement;
    const hint = host.querySelector('.field__hint') as HTMLElement;
    const error = host.querySelector('.field__error') as HTMLElement;

    expect(hint.id).toBeTruthy();
    expect(error.id).toBeTruthy();
    expect(input.getAttribute('aria-describedby')).toBe(`${hint.id} ${error.id}`);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('marks the projected control as required', () => {
    const input = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(input?.hasAttribute('required')).toBe(true);
  });
});
