# @material-symbols-dynamic/solid

Solid 2 component for [Material Symbols](https://fonts.google.com/icons), rendered to SVG on the fly with all four variable-font axes (fill, weight, grade, optical size).

Requires Solid 2 (`solid-js` and `@solidjs/web` 2.x). On Solid 1, use [`@material-symbols-dynamic/solid-1`](https://www.npmjs.com/package/@material-symbols-dynamic/solid-1) instead; the API is the same.

## Install

```bash
npm install @material-symbols-dynamic/solid @material-symbols-dynamic/outlined solid-js @solidjs/web
```

Icons come from a separate style package: install `@material-symbols-dynamic/outlined`, `@material-symbols-dynamic/rounded` and/or `@material-symbols-dynamic/sharp` next to this one, and pass their icons to the component. Every icon is its own side-effect-free module, so bundlers keep only the icons you import.

## Usage

```tsx
import { createSignal } from 'solid-js';
import { MaterialSymbol } from '@material-symbols-dynamic/solid';
import { Home } from '@material-symbols-dynamic/outlined';

export function HomeButton() {
  const [weight, setWeight] = createSignal(300);
  return (
    <MaterialSymbol
      icon={Home}
      weight={weight()}
      fill
      size={32}
      class="nav-icon"
      title="Home"
      onClick={() => setWeight((w) => (w === 300 ? 700 : 300))}
    />
  );
}
```

Clicking the icon toggles its weight between 300 and 700.

## Props

| Prop          | Type             | Default        | Notes                                                                                                                               |
| ------------- | ---------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `icon`        | `IconData`       | required       | An icon from a style package. While it is `null` or `undefined` (still loading), an empty `<svg>` is rendered                       |
| `size`        | number or string | 24             | Width and height: a number is px, a string any CSS length. A number, `"32"` or `"32px"` also sets optical size                      |
| `color`       | string           | `currentColor` | The SVG `fill`                                                                                                                      |
| `fill`        | 0–1 or boolean   | 0              | From 0.99 the font's dedicated filled glyph is used                                                                                 |
| `weight`      | 100–700          | 400            |                                                                                                                                     |
| `grade`       | -50–200          | 0              | Use a negative grade on dark backgrounds to counter glare                                                                           |
| `opticalSize` | 20–48            | `size`, or 24  | The pixel size, clamped to 20–48; 24 when `size` is another CSS length                                                              |
| `title`       | string           | none           | Adds `<title>` and `role="img"`. Without it the `<svg>` is `aria-hidden`, unless you pass `aria-label`, `aria-labelledby` or `role` |
| `precision`   | 0–6              | 1              | Decimals in the path data                                                                                                           |

Out-of-range values are clamped.

Any other SVG attribute (`class`, `style`, event handlers…) is passed to the `<svg>`. Props stay reactive: pass signals as `weight={weight()}`.

## createSymbol

`createSymbol(icon, defaults?)` binds an icon (and optional default props) once and returns a component:

```tsx
import { createSymbol } from '@material-symbols-dynamic/solid';
import { Favorite } from '@material-symbols-dynamic/outlined';

const Heart = createSymbol(Favorite, { fill: true });

export function Like() {
  return <Heart weight={700} color="crimson" />;
}
```

The component takes every prop except `icon`. Props win over the bound defaults, except props passed as `undefined`.

## App-wide defaults

```ts
import { setSymbolDefaults } from '@material-symbols-dynamic/solid';

setSymbolDefaults({ size: 20, weight: 300 });
```

`setSymbolDefaults` takes `size`, `color`, `fill`, `weight`, `grade`, `opticalSize` and `precision`; pass `undefined` for a key to clear it. Each value resolves as: prop, then default, then the built-in default.

The defaults are not reactive: set them before the first render, because components that have already rendered keep their old values. They live in one module-level object, so on the server every request shares them; set only app-wide constants there.

## Subpath imports

Each export is also available from its own subpath, if you'd rather import only what you use:

```ts
import { MaterialSymbol } from '@material-symbols-dynamic/solid/material-symbol';
import { createSymbol } from '@material-symbols-dynamic/solid/create-symbol';
```

## SSR and toolchain

Solid toolchains (`@solidjs/vite-plugin`) compile the raw JSX, which they find through the `solid` export condition. Other tools get a precompiled build: a DOM build by default, and a hydratable SSR build under the `node` condition.

## TypeScript

Types are included (TypeScript 5.0 or later). `IconName`, the union of icon names, comes from `@material-symbols-dynamic/<style>/names`, and `isIconName` from `/dynamic` narrows a string to it. The package exports `MaterialSymbolProps` and `BoundProps`, and re-exports `IconData`, `SymbolProps` and `SymbolDefaults` from `core`.

See the [main README](https://github.com/JorisAerts/material-symbols-dynamic#readme) for icon imports, bundle size and how it works, and the [playground](https://jorisaerts.github.io/material-symbols-dynamic/) to browse every icon and axis.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [NOTICE](https://github.com/JorisAerts/material-symbols-dynamic/blob/main/NOTICE).
