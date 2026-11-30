import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  numberAttribute,
} from '@angular/core';

export type CardTone = 'surface' | 'highlight' | 'accent' | 'natural1';

/**
 * Cream paper card with a thick cartoon outline, offset shadow and an
 * optional push-pin. The main surface for grouped content.
 */
@Component({
  selector: 'lib-card',
  templateUrl: './card.html',
  styleUrl: './card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'card',
    '[class.card--highlight]': "tone() === 'highlight'",
    '[class.card--accent]': "tone() === 'accent'",
    '[class.card--natural1]': "tone() === 'natural1'",
    '[class.card--pinned]': 'pinned()',
    '[class.card--interactive]': 'interactive()',
    '[style.--card-tilt]': 'tilt() + "deg"',
  },
})
export class Card {
  readonly tone = input<CardTone>('surface');
  readonly pinned = input(false, { transform: booleanAttribute });
  /** Static tilt in degrees for the hand-placed look. */
  readonly tilt = input(0, { transform: numberAttribute });
  /** Adds a lift-on-hover affordance for cards that navigate somewhere. */
  readonly interactive = input(false, { transform: booleanAttribute });
}
