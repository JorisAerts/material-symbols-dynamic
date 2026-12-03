# @material-symbols-dynamic/elements

`<material-symbol>` web component for [Material Symbols](https://fonts.google.com/icons), rendered to SVG on the fly with all four variable-font axes (fill, weight, grade, optical size). Works in Angular, Lit, plain HTML and any other framework.

Requires a browser with custom elements and shadow DOM (every current browser).

## Install

```bash
npm install @material-symbols-dynamic/elements @material-symbols-dynamic/outlined
```

Icons come from a separate style package: install `@material-symbols-dynamic/outlined`, `@material-symbols-dynamic/rounded` and/or `@material-symbols-dynamic/sharp` next to this one. Icons you import and register are bundled with your code. Icons you load by name through `loadIcon` are not: the bundler emits every icon of the style as a separate chunk (about 4,300 files), and the browser only downloads the ones a page uses.

## Usage

```ts
import { defineMaterialSymbol, registerIcons, setIconLoader } from '@material-symbols-dynamic/elements';
import { Home, Delete } from '@material-symbols-dynamic/outlined';
import { loadIcon } from '@material-symbols-dynamic/outlined/dynamic';

defineMaterialSymbol(); // or: import '@material-symbols-dynamic/elements/define'
registerIcons({ Home, Delete }); // bundled up front
setIconLoader((name) => loadIcon(name)); // anything else: lazy per-icon chunks (outlined only; see Styles)
```

```html
<material-symbol name="home" weight="300" fill size="32" label="Home"></material-symbol>
<material-symbol name="delete" grade="-25" style="color: crimson"></material-symbol>
```

## Attributes

| Attribute      | Default       | Notes                                                                                                                       |
| -------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `name`         | none          | Icon name, such as `home` or `account_circle`. The export name (`AccountCircle`) works too for icons registered as a record |
| `variant`      | none          | The style: `outlined`, `rounded` or `sharp`. See [Styles](#styles)                                                          |
| `size`         | 24px          | A number is px, or any CSS length. Without it the size comes from the element's `:host` style, so your CSS can override it  |
| `weight`       | 400           | 100–700                                                                                                                     |
| `fill`         | 0             | Present, empty or `"true"` = 1; `"false"` = 0; or a number 0–1                                                              |
| `grade`        | 0             | -50–200                                                                                                                     |
| `optical-size` | `size`, or 24 | 20–48. Defaults to the `size` attribute (or app default) in px, clamped; a size set only in CSS doesn't change it           |
| `precision`    | 1             | 0–6. Decimals in the path data; out-of-range values are clamped                                                             |
| `label`        | none          | The components' `title`: sets `role="img"`, `aria-label` and a `<title>`. Without it the element is `aria-hidden`           |

The number attributes accept plain decimals only (`300`, `-25`, `0.5`); anything else, such as `0x10` or `1e2`, falls back to the default. An invalid `size` counts as missing, so the app-wide default applies.

- The colour follows the CSS `color` property (the SVG uses `currentColor`). There is no `color` attribute; set an app-wide colour with [`setSymbolDefaults`](#app-wide-defaults).
- ARIA attributes you set yourself are left alone: an element with your own `role`, `aria-label` or `aria-labelledby` is not hidden, even when you add them later. Inline `width` and `height` styles you set win over `size`.
- The inner SVG is styleable as `::part(svg)`.
- Set the element's `icon` property to icon data to skip the lookup by name; it takes precedence over `name`. Set it to `null` or `undefined` to go back to `name`. Anything else that isn't icon data throws a `TypeError`.
- `element.refresh()` looks the icon up by name again and re-renders.

The first render happens synchronously when the element is connected. Later changes (attributes, `icon`, `refresh()`, `registerIcons`, `setIconLoader`, `setSymbolDefaults`) are batched into one render in a microtask. Code that reads the shadow DOM right after such a change must wait for it first, for example with `await Promise.resolve()`.

## Properties

Every attribute is also a property: `name`, `variant`, `size`, `weight`, `fill`, `grade`, `opticalSize` (for `optical-size`), `precision` and `label`. Getters return the parsed value, or `null` when the attribute is missing or invalid. Setting `null` or `undefined` removes the attribute; `fill = true` sets it empty and `fill = false` sets it to `"false"`. Properties set before the element is defined (for example by a framework rendering it early) are kept.

```ts
const el = document.querySelector('material-symbol')!;
el.weight = 700;
el.fill = true;
el.size = '2rem';
```

## Registering and loading icons

`registerIcons` accepts icons as arguments or as a record:

```ts
registerIcons(Home, Delete);
registerIcons({ Home, Delete, AccessAlarm });
```

Each icon is registered by its name and as `style/name`. With a record, the keys are registered as well, so the alias export `AccessAlarm` (the `alarm` icon) is found as `name="access_alarm"` or `name="AccessAlarm"`. Keys that aren't export names are only found exactly as written.

Names that aren't registered go to the loader set with `setIconLoader`, which receives `(name, variant)` and returns icon data or a promise of it. `setIconLoader(null)` removes the loader.

If the loader fails, the element shows nothing and fires a `symbol-error` event. Its `detail` holds `name`, `variant` and `error`:

```ts
import type { MaterialSymbolErrorDetail } from '@material-symbols-dynamic/elements';

document.addEventListener(
  'symbol-error',
  (event) => {
    const { name, error } = (event as CustomEvent<MaterialSymbolErrorDetail>).detail;
    console.warn(`Icon ${name} failed to load`, error);
  },
  true, // the event doesn't bubble, so listen in the capture phase
);
```

Every element that shows a failed name fires the event once, including elements added after the failure. A failed name isn't retried until you call `setIconLoader` or `registerIcons` again. Elements re-resolve their icon when they are reattached, so one moved or kept alive while detached picks up icons registered in the meantime.

### Styles

An element without `variant` gets the icon registered last under that name. One with `variant` only matches that style and never falls back to the bare name; the loader receives the `variant` (`null` when the attribute is absent). To support several styles, pick the matching `/dynamic` module:

```ts
import { setIconLoader } from '@material-symbols-dynamic/elements';
import { loadIcon as loadOutlined } from '@material-symbols-dynamic/outlined/dynamic';
import { loadIcon as loadRounded } from '@material-symbols-dynamic/rounded/dynamic';
import { loadIcon as loadSharp } from '@material-symbols-dynamic/sharp/dynamic';

setIconLoader((name, variant) =>
  variant === 'rounded' ? loadRounded(name) : variant === 'sharp' ? loadSharp(name) : loadOutlined(name),
);
```

```html
<material-symbol name="home" variant="rounded"></material-symbol>
```

## App-wide defaults

```ts
import { setSymbolDefaults } from '@material-symbols-dynamic/elements';

setSymbolDefaults({ size: 20, weight: 300, color: 'steelblue' });
```

`setSymbolDefaults` takes `size`, `color`, `fill`, `weight`, `grade`, `opticalSize` and `precision`; pass `undefined` for a key to clear it. Each value resolves as: attribute, then default, then the built-in default. It's the same function `@material-symbols-dynamic/core` exports, and elements already on the page re-render when it is called, so you can call it at any time. The defaults are shared by the whole page, including any framework components.

## Custom tag name

`defineMaterialSymbol()` registers `<material-symbol>`. Pass a name to use another tag:

```ts
defineMaterialSymbol('app-icon'); // <app-icon name="home"></app-icon>
```

String literals are checked at compile time against the custom element name rules (lowercase, starts with a letter, contains a hyphen, no reserved names like `font-face`). A union of literals is rejected if any member is invalid. For a name that's only known at runtime, cast it: `defineMaterialSymbol(name as ValidCustomElementName)`.

`defineMaterialSymbol` returns the element class (`MaterialSymbolElementConstructor`). Calling it again for the same tag is harmless. If another element already holds the tag, it logs a warning and returns `undefined`.

## Angular

Add `CUSTOM_ELEMENTS_SCHEMA` to the component (or module) that uses `<material-symbol>`:

```ts
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

@Component({
  selector: 'app-nav',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<material-symbol name="home" [attr.weight]="weight" fill></material-symbol>`,
})
export class NavComponent {
  weight = 300;
}
```

## SSR and CSP

- The package can be imported on the server: `defineMaterialSymbol` does nothing there, and the tag is upgraded in the browser.
- The element's styles live in one constructable stylesheet shared by all instances, so a Content Security Policy without `'unsafe-inline'` styles works. Browsers without constructable stylesheets get a `<style>` element instead.

## TypeScript

Types are included (TypeScript 5.0 or later). The package exports `MaterialSymbolElement`, `MaterialSymbolElementConstructor`, `MaterialSymbolAttributes`, `MaterialSymbolProperties`, `MaterialSymbolVariant`, `MaterialSymbolElementEventMap`, `MaterialSymbolErrorDetail` and `IconLoader`, plus the tag name types `ValidCustomElementName`, `ValidatedCustomElementName`, `CheckedTagName` and `ForbiddenCustomElementNames`.

The default tag is added to `HTMLElementTagNameMap`, so `document.querySelector('material-symbol')` is typed and `symbol-error` listeners on it get a typed `detail`. For a custom tag name, add it yourself:

```ts
import type { MaterialSymbolElement } from '@material-symbols-dynamic/elements';

declare global {
  interface HTMLElementTagNameMap {
    'app-icon': MaterialSymbolElement;
  }
}
```

To type the attributes in JSX (React shown here), augment the framework's intrinsic elements with `MaterialSymbolAttributes`:

```ts
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import type { MaterialSymbolAttributes, MaterialSymbolElement } from '@material-symbols-dynamic/elements';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'material-symbol': DetailedHTMLProps<HTMLAttributes<MaterialSymbolElement>, MaterialSymbolElement> &
        MaterialSymbolAttributes;
    }
  }
}
```

See the [main README](https://github.com/JorisAerts/material-symbols-dynamic#readme) for icon imports, bundle size and how it works, and the [playground](https://jorisaerts.github.io/material-symbols-dynamic/) to browse every icon and axis.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [NOTICE](https://github.com/JorisAerts/material-symbols-dynamic/blob/main/NOTICE).
