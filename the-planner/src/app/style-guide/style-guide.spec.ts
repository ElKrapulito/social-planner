import { TestBed } from '@angular/core/testing';
import { StyleGuide } from './style-guide';

describe('StyleGuide', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StyleGuide],
    }).compileComponents();
  });

  it('renders the component gallery', async () => {
    const fixture = TestBed.createComponent(StyleGuide);
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent).toContain('Plan it. Post it.');
    expect(host.querySelector('[libButton]')).toBeTruthy();
    expect(host.querySelector('lib-field')).toBeTruthy();
    expect(host.querySelector('lib-dialog')).toBeTruthy();
  });
});
