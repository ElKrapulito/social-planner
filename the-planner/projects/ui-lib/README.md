# The Planner UI library

A small, opinionated Angular component library for The Planner. It carries the
Calucha visual language into the app: cream paper, dark ink outlines, offset
shadows, wobbly corners, mustard highlights, and springy scroll motion.

Everything is standalone, uses signal inputs, and is styled with the CSS custom
properties in `src/lib/styles/_tokens.scss`.

## Setup

The app already imports the theme in `src/styles.scss`:

```scss
@use 'ui';
```

`angular.json` adds the library styles folder to the Sass include path:

```json
"stylePreprocessorOptions": {
  "includePaths": ["projects/ui-lib/src/lib/styles"]
}
```

Load the display and body fonts in `src/index.html` (or self-host them):

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Spicy+Rice&display=swap"
  rel="stylesheet"
/>
```

The workspace maps `ui-lib` to the library source for instant HMR:

```json
"paths": {
  "ui-lib": ["./projects/ui-lib/src/public-api.ts"]
}
```

Build the package with:

```bash
ng build ui-lib
```

The compiled theme is copied to `dist/ui-lib/styles` and exported as
`ui-lib/styles` in `package.json`.

## Components

| Export           | Selector                                                                         | What it does                                                                         |
| ---------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `Button`         | `button[libButton]`, `a[libButton]`                                              | Chunky button styles on the native element. Variants, sizes, loading and full width. |
| `Badge`          | `lib-badge`                                                                      | Uppercase status/category pill with tones, sizes and an optional dot.                |
| `Card`           | `lib-card`                                                                       | Cream paper card with outline, offset shadow, tone, tilt, pin and hover lift.        |
| `SectionHeading` | `lib-section-heading`                                                            | Eyebrow, display title, intro and dark/light surface support.                        |
| `Field`          | `lib-field`                                                                      | Label, hint and error wrapper with automatic ARIA wiring.                            |
| `FieldControl`   | `input[libFieldControl]`, `textarea[libFieldControl]`, `select[libFieldControl]` | Styles a native control and connects it to `lib-field`.                              |
| `Select`         | `lib-select`                                                                     | Paper listbox with custom popup, keyboard support and `ControlValueAccessor`.        |
| `KanbanBoard`    | `lib-kanban-board`                                                               | Reusable column board with data-driven cards and optional native drag-and-drop.      |
| `Checkbox`       | `lib-checkbox`                                                                   | Checkbox with a projected label and `ControlValueAccessor`.                          |
| `Switch`         | `lib-switch`                                                                     | Pill switch with a projected label and `ControlValueAccessor`.                       |
| `Avatar`         | `lib-avatar`                                                                     | Image avatar with initials fallback, tones and sizes.                                |
| `Alert`          | `lib-alert`                                                                      | Info/success/warning/error banner with the right live-region role.                   |
| `Spinner`        | `lib-spinner`                                                                    | Accessible loading ring with a visually hidden label.                                |
| `Skeleton`       | `lib-skeleton`                                                                   | Text/block/circle shimmer placeholders.                                              |
| `Dialog`         | `lib-dialog`                                                                     | Native `<dialog>` modal with focus trap, Escape and backdrop support.                |
| `Reveal`         | `[libReveal]`                                                                    | Fades/lifts an element into view once, with an optional stagger delay.               |
| `WavyEdge`       | `lib-wavy-edge`                                                                  | Hand-drawn divider for section transitions.                                          |

### Buttons

`Button` is an attribute component, so you keep native semantics:

```html
<button libButton type="submit">Save profile</button>
<button libButton variant="secondary" size="lg">See components</button>
<a libButton href="/planner" variant="ghost">Open planner</a>
<button libButton [loading]="saving()">Publishing…</button>
<button libButton [fullWidth]="true">Full width</button>
```

Props:

- `variant`: `primary` (default), `secondary`, `ghost`, `dark`
- `size`: `sm`, `md` (default), `lg`
- `loading`: disables interaction and shows an inline spinner
- `fullWidth`: stretches to 100%

Native buttons without a `type` get `type="button"` automatically, so they do
not accidentally submit a form.

### Cards

```html
<lib-card pinned tilt="-1" tone="surface">
  <div class="card-body">…</div>
</lib-card>

<lib-card tone="highlight" [interactive]="true">…</lib-card>
```

`tone` is `surface` (default), `highlight`, `accent` or `natural1`. `pinned`
adds the red push-pin, `tilt` is in degrees, and `interactive` adds the hover
lift.

### Form controls

Directive styles live in the global theme because Angular directives cannot own
styles. Use the directive on native controls and let the field handle ARIA:

```html
<form [formGroup]="form" (ngSubmit)="save()">
  <lib-field label="Email" hint="Only for the good stuff." error="That email looks off." required>
    <input libFieldControl formControlName="email" type="email" autocomplete="email" />
  </lib-field>

  <lib-field label="Platform" optionalText="(optional)">
    <lib-select formControlName="platform" [options]="platformOptions" />
  </lib-field>

  <lib-checkbox formControlName="reminders">Email me reminders</lib-checkbox>
  <lib-switch formControlName="weekly">Weekly digest</lib-switch>
</form>
```

`lib-field` generates the control id, connects the label, sets
`aria-describedby` to the hint/error ids, and sets `aria-invalid` when `error`
is non-empty. Pass `required` on the field rather than on the native control so
the library can keep them in sync.

### Select

`lib-select` replaces the native OS dropdown with the paper listbox. It
implements `ControlValueAccessor`, so it works with `formControlName`, `ngModel`
or a standalone value:

```ts
readonly platformOptions = [
  { value: 'instagram', label: 'Instagram', icon: 'bi-instagram' },
  { value: 'tiktok', label: 'TikTok', icon: 'bi-tiktok' },
];
```

```html
<!-- Inside a field: label, hint, error and ARIA are wired automatically. -->
<lib-field label="Platform" required>
  <lib-select formControlName="platform" [options]="platformOptions" />
</lib-field>

<!-- Standalone with a signal. -->
<lib-select
  size="sm"
  ariaLabel="Filter by platform"
  [options]="platformOptions"
  [value]="platform()"
  (valueChange)="platform.set($event)"
/>
```

Options accept `value`, `label`, an optional Bootstrap Icons `icon`, and
`disabled`. The popup supports arrow keys, Home/End, Enter/Space, Escape,
outside-click dismissal and automatic flip above the trigger near the viewport
edge. Use `size="sm"` for toolbar and sidebar dropdowns.

### Kanban board

`lib-kanban-board` is a data-driven column board that can be reused for posts,
tasks, campaigns or any other card collection:

```ts
readonly columns: KanbanColumn[] = [
  {
    id: 'monday',
    title: 'Monday',
    cards: [
      {
        id: 'card-1',
        title: 'Plan the winter campaign',
        subtitle: 'Dec 1 · 09:00',
        meta: 'Maya · IG',
        imageUrl: '/media/poster.jpg',
        badge: { label: 'Scheduled', tone: 'secondary' },
      },
    ],
  },
];
```

```html
<lib-kanban-board
  [columns]="columns"
  [dragEnabled]="false"
  emptyText="No items"
  boardLabel="Campaign board"
  (cardSelected)="openCard($event)"
  (cardMoved)="moveCard($event)"
/>
```

Cards are rendered as buttons and emit `cardSelected`. Set
`[dragEnabled]="true"` to make cards draggable; dropping a card on another column
emits `cardMoved` with the `KanbanMoveEvent` payload, and the consumer owns the
data update. Drag-and-drop is disabled by default.

### Dialog

```html
<button libButton (click)="open.set(true)">Add a post</button>

<lib-dialog [(open)]="open" heading="Add a post" size="lg">
  <p>Anything can go in the body.</p>

  <button libButton libDialogActions variant="ghost" (click)="open.set(false)">Cancel</button>
  <button libButton libDialogActions (click)="open.set(false)">Save draft</button>
</lib-dialog>
```

The native modal handles the focus trap, Escape key, and top layer. Clicking the
backdrop closes it unless `[closeOnBackdrop]="false"`. Use `size="lg"` for
two-column forms and review content; the default width suits short dialogs.

### Reveal

```html
<div libReveal>Fades in when it enters the viewport.</div>
<div [libReveal]="120">Staggered by 120ms.</div>
<div libReveal libRevealThreshold="0.3">Fires later.</div>
```

The animation uses individual `translate`/`rotate` properties, so it composes
with a card's own `transform`. It is automatically disabled when the user has
`prefers-reduced-motion: reduce`.

## Design tokens

All tokens are CSS custom properties on `:root`:

- Colour: `--primary`, `--secondary`, `--highlight`, `--accent`,
  `--background`, `--text`, `--natural1`, `--natural2`
- Semantic: `--color-page`, `--color-surface`, `--color-ink`, `--field-bg`,
  `--muted-ink`, `--focus-ring`
- Type: `--font-display` (Spicy Rice), `--font-body` (Abril Fatface),
  `--fs-sm` to `--fs-2xl`
- Space: `--space-1` to `--space-9`
- Shape: `--line-soft`, `--line`, `--line-thick`, `--outline`,
  `--shadow-xs/sm/md/lg/lift`, `--radius-wobble`, `--radius-wobble-lg`
- Motion: `--ease-out`, `--ease-spring`, `--dur-fast/base/slow`

The contrast pairs in `_tokens.scss` are checked against WCAG 2.2. Small text
should use `--text` on `--background`/`--highlight`/`--accent`, white on
`--secondary`/`--natural2`, or `--background` on `--primary`. The raw
`--secondary` and `--natural2` on `--background` are large-text only.

## Accessibility notes

- All native controls remain native; nothing fakes a button or input.
- `lib-field` wires labels, hints, errors and `aria-invalid`.
- `lib-checkbox` and `lib-switch` implement `ControlValueAccessor`.
- `lib-dialog` relies on the browser's modal focus management.
- Icon-only buttons need an `aria-label`; decorative icons use `aria-hidden`.
- The global theme includes a visible focus ring and a reduced-motion override.

## Development

```bash
ng serve                 # demo style guide at localhost:4200
ng build ui-lib          # build the package
ng test ui-lib           # library specs
ng test                  # app specs
```

The demo page lives in `src/app/style-guide` and exercises every component.
