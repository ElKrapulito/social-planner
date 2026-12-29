import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Hand-drawn wavy divider for band transitions. Purely decorative. */
@Component({
  selector: 'lib-wavy-edge',
  templateUrl: './wavy-edge.html',
  styleUrl: './wavy-edge.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lib-wavy-edge',
    '[class.wavy-edge--flip]': 'flip()',
  },
})
export class WavyEdge {
  /** Any CSS colour, e.g. `var(--highlight)`. */
  readonly color = input('var(--highlight)');
  /** Flip vertically to sit on the top edge of a section. */
  readonly flip = input(false, { transform: booleanAttribute });
}
