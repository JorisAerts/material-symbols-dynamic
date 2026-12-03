# @material-symbols-dynamic/core

Render [Material Symbols](https://fonts.google.com/icons) to SVG on the fly with all four variable-font axes (fill, weight, grade, optical size): no font, no pre-rendered SVGs. Use it directly for plain JavaScript, SSR or build scripts; the framework packages are built on it.

Has no dependencies. Runs in any ES2020 environment; ESM only.

## Install

```bash
npm install @material-symbols-dynamic/core @material-symbols-dynamic/outlined
```

Icons come from a separate style package: install `@material-symbols-dynamic/outlined`, `@material-symbols-dynamic/rounded` and/or `@material-symbols-dynamic/sharp`.

## Usage

```ts
import { iconSvg } from '@material-symbols-dynamic/core';
import { Home } from '@material-symbols-dynamic/outlined';

const svg = iconSvg(Home, { weight: 300, fill: 1, grade: -25, size: 32, title: 'Home' });
// '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 -960 960 960" ...>'
```

## API

- `iconSvg(icon, options?)`: complete standalone SVG markup. Takes the [options](#options) plus `attrs` (extra attributes on the `<svg>`) and `keepEmpty`.
- `iconPath(icon, options?)`: SVG path data for the viewBox `0 -960 960 960`. Takes the axes, `size`, `precision`, `keepEmpty`, and `viewBox: N` to scale the path to `0 0 N N` (for example 24 for consumers built around `@mdi/js` paths, such as Vuetify).
- `iconDataUri(icon, options?)`: `iconSvg` as a `data:image/svg+xml,...` URI, for CSS backgrounds or `<img src>`.
- `iconOutline(icon, options?)`: the raw interpolated outline (points, contour ends, on-curve flags) in font units, for custom renderers. Takes the axes and `size`.
- `VIEW_BOX`: `'0 -960 960 960'`, the viewBox for `iconPath` output.
- `AXIS_RANGES`: the minimum, default and maximum of every axis.
- `setSymbolDefaults(defaults)`: app-wide defaults for the framework components and `<material-symbol>`. It does not affect `iconSvg`, `iconPath`, `iconDataUri` or `iconOutline`.

Passing something that isn't icon data (for example an icon that is still loading) throws a `TypeError` that says so.

`attrs` values are escaped, and invalid attribute names are dropped, but don't take attribute names from untrusted input. `xmlns` and `viewBox` can't be overridden. `true` renders an empty attribute; `false`, `null` and `undefined` remove it.

## Options

| Option        | Range or type    | Default        | Notes                                                                                                                                                             |
| ------------- | ---------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`        | 0–1, or boolean  | 0              | From 0.99 the font's dedicated filled glyph is used                                                                                                               |
| `weight`      | 100–700          | 400            |                                                                                                                                                                   |
| `grade`       | -50–200          | 0              | Use a negative grade on dark backgrounds to counter glare                                                                                                         |
| `opticalSize` | 20–48            | `size`, or 24  | The pixel size, clamped to 20–48; 24 when `size` is another CSS length                                                                                            |
| `size`        | number or string | 24             | A number is px, a string any CSS length. A number, `"32"` or `"32px"` also sets the optical size                                                                  |
| `color`       | string           | `currentColor` | `iconSvg` and `iconDataUri` only: the SVG `fill`                                                                                                                  |
| `title`       | string           | none           | `iconSvg` and `iconDataUri` only: adds `<title>` and `role="img"`. Without it, `aria-hidden="true"`, unless `attrs` has `aria-label`, `aria-labelledby` or `role` |
| `precision`   | 0–6 decimals     | 1              | 2 for `iconPath` with `viewBox`                                                                                                                                   |
| `keepEmpty`   | boolean          | false          | Keep the contours the fonts park on a single point, so every axis setting yields the same path commands (to animate `d`)                                          |

Out-of-range values are clamped.

## TypeScript

Types are included (TypeScript 5.0 or later): `IconData`, `IconStyle`, `IconOutline`, `SymbolAxes`, `SymbolProps` (the props every framework component shares), `SymbolDefaults`, `SymbolSize`, `SvgOptions`, `SvgAttributes`, `SvgAttributeValue`, `PathOptions`, `OutlineOptions`, `ResolvedAxes`, `AxisRange` and `ReadonlyTypedArray`.

See the [main README](https://github.com/JorisAerts/material-symbols-dynamic#readme) for the framework packages, bundle size and how it works.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [NOTICE](https://github.com/JorisAerts/material-symbols-dynamic/blob/main/NOTICE).
