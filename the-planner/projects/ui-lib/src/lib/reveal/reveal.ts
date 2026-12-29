import {
  afterNextRender,
  Directive,
  DestroyRef,
  ElementRef,
  inject,
  input,
  numberAttribute,
} from '@angular/core';

/**
 * Fades and lifts an element into place the first time it scrolls into view.
 * The motion is skipped automatically when the user prefers reduced motion.
 *
 * ```html
 * <div libReveal>…</div>
 * <div [libReveal]="120">…</div>
 * ```
 */
@Directive({
  selector: '[libReveal]',
  host: {
    class: 'reveal',
    '[style.--reveal-delay]': 'libReveal() + "ms"',
  },
})
export class Reveal {
  /** Stagger delay in milliseconds. */
  readonly libReveal = input(0, { transform: numberAttribute });
  readonly libRevealThreshold = input(0.15, { transform: numberAttribute });

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private shown = false;

  constructor() {
    afterNextRender(() => {
      const node = this.host.nativeElement;

      if (typeof IntersectionObserver === 'undefined') {
        this.show();
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              this.show();
              observer.disconnect();
            }
          }
        },
        {
          threshold: this.libRevealThreshold(),
          rootMargin: '0px 0px -40px 0px',
        },
      );

      observer.observe(node);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  private show(): void {
    if (this.shown) {
      return;
    }

    this.shown = true;
    this.host.nativeElement.classList.add('is-visible');
  }
}
