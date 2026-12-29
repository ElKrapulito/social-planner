import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from './dialog';

describe('Dialog', () => {
  let fixture: ComponentFixture<Dialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dialog],
    }).compileComponents();

    fixture = TestBed.createComponent(Dialog);
    fixture.componentRef.setInput('heading', 'Add a post');
    await fixture.whenStable();
  });

  it('renders the heading with an accessible name', () => {
    const host = fixture.nativeElement as HTMLElement;
    const dialog = host.querySelector('dialog');
    const heading = host.querySelector('h2');

    expect(dialog).toBeTruthy();
    expect(heading?.textContent).toContain('Add a post');
    expect(dialog?.getAttribute('aria-labelledby')).toBe(heading?.id);
  });

  it('opens when the open model is true', async () => {
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector(
      'dialog',
    ) as HTMLDialogElement;
    expect(dialog.open || dialog.hasAttribute('open')).toBe(true);
  });
});
