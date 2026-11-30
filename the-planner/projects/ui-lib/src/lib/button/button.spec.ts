import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Button, ButtonVariant } from './button';

@Component({
  imports: [Button],
  template: `
    <button libButton [variant]="variant()" [loading]="loading()" [disabled]="disabled()">
      Primary
    </button>
    <a libButton href="https://example.com" target="_blank">Link</a>
    <button libButton type="submit">Submit</button>
  `,
})
class ButtonHost {
  readonly variant = signal<ButtonVariant>('primary');
  readonly loading = signal(false);
  readonly disabled = signal(false);
}

describe('Button', () => {
  let fixture: ComponentFixture<ButtonHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ButtonHost],
    }).compileComponents();

    fixture = TestBed.createComponent(ButtonHost);
    await fixture.whenStable();
  });

  it('styles the native button and defaults it to type=button', () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;

    expect(button.classList.contains('btn')).toBe(true);
    expect(button.classList.contains('btn--primary')).toBe(true);
    expect(button.type).toBe('button');
    expect(button.textContent).toContain('Primary');
  });

  it('keeps an explicit submit type', () => {
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    expect((buttons[1] as HTMLButtonElement).type).toBe('submit');
  });

  it('styles links as buttons', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a');

    expect(link?.classList.contains('btn')).toBe(true);
    expect(link?.getAttribute('href')).toBe('https://example.com');
  });

  it('applies the variant class', async () => {
    fixture.componentInstance.variant.set('secondary');
    await fixture.whenStable();

    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button?.classList.contains('btn--secondary')).toBe(true);
  });

  it('marks loading buttons busy and non-interactive', async () => {
    fixture.componentInstance.loading.set(true);
    await fixture.whenStable();

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;
    expect(button.classList.contains('is-loading')).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('reflects the native disabled state', async () => {
    fixture.componentInstance.disabled.set(true);
    await fixture.whenStable();

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
