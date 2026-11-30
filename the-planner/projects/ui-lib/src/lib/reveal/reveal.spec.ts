import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Reveal } from './reveal';

@Component({
  imports: [Reveal],
  template: `<div class="reveal-target" libReveal>Reveal me</div>`,
})
class RevealHost {}

describe('Reveal', () => {
  let fixture: ComponentFixture<RevealHost>;

  beforeEach(async () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    await TestBed.configureTestingModule({
      imports: [RevealHost],
    }).compileComponents();

    fixture = TestBed.createComponent(RevealHost);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to visible when IntersectionObserver is unavailable', () => {
    const target = (fixture.nativeElement as HTMLElement).querySelector(
      '.reveal-target',
    ) as HTMLElement;

    expect(target.classList.contains('is-visible')).toBe(true);
  });
});
