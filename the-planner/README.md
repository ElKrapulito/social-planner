# ThePlanner

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## UI library

The shared design system lives in `projects/ui-lib`. It contains the tokens,
global theme and reusable components (buttons, cards, form controls, dialog,
alerts, skeletons, reveal animations and more). See
[`projects/ui-lib/README.md`](projects/ui-lib/README.md) for the full API and
usage examples.

Icons come from [Bootstrap Icons](https://icons.getbootstrap.com/). The font
stylesheet is loaded in `angular.json`; use `<i class="bi bi-calendar3"
aria-hidden="true"></i>` next to a visible label, or add a visually hidden
label when the icon stands alone.

## Languages

The planner ships in English and Spanish using Angular's built-in runtime i18n
(`@angular/localize`).

- Mark template text with `i18n="@@message.id"` and TypeScript strings with
  `$localize\`:@@message.id:Source text\``.
- Spanish translations live in [`src/locale/messages.es.ts`](src/locale/messages.es.ts).
- `src/main.ts` loads the locale's translations before bootstrapping, and
  `angular.json` includes `@angular/localize/init` as a polyfill.
- The chosen locale is stored under `the-planner.locale`; first visits fall back
  to the browser language. Switching language reloads the app so Angular can
  evaluate the new translations.
- `LOCALE_ID` and `Intl` formatting follow the selected locale, including dates,
  relative times and weekdays.
- Extract the current source messages with:

  ```bash
  npx ng extract-i18n --output-path=src/locale
  ```

The app currently exposes the language switcher on the login screen and in the
sidebar; it is also available anywhere by changing the stored locale.

The app currently renders a style-guide/demo page for the library. Run the dev
server and open `http://localhost:4200/` to explore it:

```bash
npm start
```

Build the library package with:

```bash
ng build ui-lib
```

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
