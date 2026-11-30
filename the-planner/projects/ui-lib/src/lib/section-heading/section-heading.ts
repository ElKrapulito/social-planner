import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type SectionHeadingAlign = 'start' | 'center';
export type SectionHeadingSurface = 'dark' | 'light';
export type SectionHeadingLevel = 1 | 2 | 3;

/**
 * Eyebrow + display title + intro block used to open page sections.
 * Pair `headingId` with the section's `aria-labelledby`.
 */
@Component({
  selector: 'lib-section-heading',
  templateUrl: './section-heading.html',
  styleUrl: './section-heading.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-section-heading',
  },
})
export class SectionHeading {
  readonly headingId = input.required<string>();
  readonly eyebrow = input<string>();
  readonly title = input.required<string>();
  readonly intro = input<string>();
  readonly align = input<SectionHeadingAlign>('start');
  /** `dark` sits on the green page, `light` sits on cream sheets. */
  readonly surface = input<SectionHeadingSurface>('dark');
  readonly level = input<SectionHeadingLevel>(2);
}
