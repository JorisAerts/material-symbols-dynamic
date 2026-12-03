# material-symbols-dynamic <img src="logo.svg" alt="" width="96" height="96" align="right" />

**Every [Material Symbol](https://fonts.google.com/icons) at any weight, fill, grade and optical size, rendered to SVG on the fly.**

This is not another export of static SVG files. Each icon ships the variable font's own outline and variation data, so a single import gives you every value of all four axes, including the ones in between. There's no font to download, no CSS and no third-party runtime dependency: a ~3 KB runtime plus ~2 KB per icon you import.

<p align="center"><img src="docs/axes.svg" width="646" alt="One icon per row, rendered by this library at seven values of each axis: weight 100 to 700, fill 0 to 1, grade −50 to 200, optical size 20 to 48" /></p>

Each row above is one icon import, rendered by this library. Any value in between works too, so you can also animate an axis.

**[Try the playground](https://jorisaerts.github.io/material-symbols-dynamic/)**: search every icon and drag the axis sliders.

```ts
import { iconSvg } from '@material-symbols-dynamic/core';
import { Home } from '@material-symbols-dynamic/outlined';

iconSvg(Home, { weight: 350, fill: 1, grade: -25, size: 32 });
// <svg ... viewBox="0 -960 960 960"><path d="M..."/></svg>
```

|                   | Static SVG icon packs      | Material Symbols icon font                                     | material-symbols-dynamic                              |
| ----------------- | -------------------------- | -------------------------------------------------------------- | ----------------------------------------------------- |
| Axis values       | One fixed setting per file | Any                                                            | Any                                                   |
| What you download | Only the icons you import  | The whole font (megabytes per style), or a Google Fonts subset | ~3 KB runtime + ~2 KB per imported icon (gzipped)     |
| Output            | `<svg>`                    | A text glyph, via ligatures                                    | Plain `<svg>`: also in `<img>`, CSS data URIs and SSR |
| Before it loads   | Nothing to load            | Icon names flash as text                                       | Nothing to load                                       |
| Animate an axis   | No                         | With `font-variation-settings`                                 | Yes, by re-rendering the path                         |

The numbers are measured in [Bundle size](#bundle-size). If an app only ever uses one fixed setting, static SVGs stay smaller per icon.

In this README an **icon** is one glyph (`home`, `delete`), and a **style** is one of Google's three designs: outlined, rounded or sharp. Each style is its own package. "Material Symbols" is Google's name for the whole set.

## Install

Install one framework package plus at least one style package:

```bash
npm install @material-symbols-dynamic/react @material-symbols-dynamic/outlined
```

| Framework                      | Package                              | Peer dependencies          | Requires                       |
| ------------------------------ | ------------------------------------ | -------------------------- | ------------------------------ |
| React                          | `@material-symbols-dynamic/react`    | `react`                    | React 18 or 19                 |
| Vue                            | `@material-symbols-dynamic/vue`      | `vue`                      | Vue 3.4.20 or later            |
| Svelte                         | `@material-symbols-dynamic/svelte`   | `svelte`                   | Svelte 5 (runes)               |
| Solid 2                        | `@material-symbols-dynamic/solid`    | `solid-js`, `@solidjs/web` | Solid 2                        |
| Solid 1                        | `@material-symbols-dynamic/solid-1`  | `solid-js`                 | Solid 1.8 or later             |
| Web component (Angular, Lit …) | `@material-symbols-dynamic/elements` | none                       | Custom elements and shadow DOM |
| None                           | `@material-symbols-dynamic/core`     | none                       | Any ES2020 environment (ESM)   |

The style packages are `@material-symbols-dynamic/outlined`, `@material-symbols-dynamic/rounded` and `@material-symbols-dynamic/sharp`. Install only the ones you use; the framework packages accept icons from any of them. Without a framework, install `core` next to a style package:

```bash
npm install @material-symbols-dynamic/core @material-symbols-dynamic/outlined
```

## Packages

| Package                                                    | Exports                                                                                                           |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `@material-symbols-dynamic/core`                           | `iconSvg`, `iconPath`, `iconDataUri`, `iconOutline`, `setSymbolDefaults`, `VIEW_BOX`, `AXIS_RANGES`, types        |
| `@material-symbols-dynamic/outlined` / `rounded` / `sharp` | Icon data: 4,004 icons + 300 aliases per style. Pure data; `core` is an optional peer dependency                  |
| `@material-symbols-dynamic/react`                          | `<MaterialSymbol>`, `createSymbol`, `setSymbolDefaults`                                                           |
| `@material-symbols-dynamic/vue`                            | `<MaterialSymbol>`, `createSymbol`, `MaterialSymbolsPlugin`, `symbolDefaultsKey`, `iconPath`, `setSymbolDefaults` |
| `@material-symbols-dynamic/svelte`                         | `<MaterialSymbol>`, `createSymbol`, `setSymbolDefaults`                                                           |
| `@material-symbols-dynamic/solid`                          | Solid 2 `<MaterialSymbol>`, `createSymbol`, `setSymbolDefaults`                                                   |
| `@material-symbols-dynamic/solid-1`                        | Solid 1 `<MaterialSymbol>`, `createSymbol`, `setSymbolDefaults`                                                   |
| `@material-symbols-dynamic/elements`                       | `<material-symbol>` web component: `defineMaterialSymbol`, `registerIcons`, `setIconLoader`, `setSymbolDefaults`  |

The framework packages don't depend on any style package: you import icons from the style package and pass them to the component. Optional parts such as `createSymbol` and the Vue plugin are also available from their own subpaths (`…/react/create-symbol`, `…/vue/plugin`).

## Usage

### Importing icons

```ts
import { Home, Delete, Icon10k } from '@material-symbols-dynamic/outlined'; // named (tree-shaken)
import Settings from '@material-symbols-dynamic/rounded/settings'; // deep import, by icon name
import { names, type IconName } from '@material-symbols-dynamic/outlined/names'; // every icon name
```

Export names are PascalCase (`account_circle` → `AccountCircle`). Names that start with a digit get an `Icon` prefix (`10k` → `Icon10k`). PascalCase also avoids reserved words like `delete`. A few names shadow JavaScript globals (`Map`, `Error`, `Event`, `Function`, `Storage`); rename them on import: `import { Map as MapIcon } from '@material-symbols-dynamic/outlined'`.

Named imports are fine with a bundler, which keeps only the icons you use. Without one (SSR in plain Node, vitest, scripts), the package root loads all ~4,300 icon modules: in Node, `import { Home } from '@material-symbols-dynamic/outlined'` takes about 270 ms and over 130 MB of memory, while `import Home from '@material-symbols-dynamic/outlined/home'` takes about 1 ms. Use deep imports in unbundled code.

To load an icon whose name is only known at runtime, use the style's `/dynamic` entry:

```ts
import { isIconName, loadIcon } from '@material-symbols-dynamic/sharp/dynamic';

export async function iconFor(name: string) {
  // loadIcon rejects unknown names; isIconName checks first and narrows the type to IconName.
  return isIconName(name) ? loadIcon(name) : undefined;
}
```

`loadIcon` doesn't grow your JavaScript bundle, but it does grow the build output. Its dynamic `import()` makes Vite, webpack and Rollup emit every icon of that style as a separate chunk: about 4,300 files, ~26 MB per style. The browser only downloads the icons you actually load. The `/dynamic` entry itself also brings in the list of names (~66 KB raw per style). If you know the names in advance, import those icons directly (or, with the web component, register them with `registerIcons`) instead.

### Options

The four axes:

| Option        | Axis | Range          | Default                                                                        |
| ------------- | ---- | -------------- | ------------------------------------------------------------------------------ |
| `fill`        | FILL | 0–1 or boolean | 0. From 0.99 the font's dedicated filled glyph is used                         |
| `weight`      | wght | 100–700        | 400                                                                            |
| `grade`       | GRAD | -50–200        | 0. Use a negative grade on dark backgrounds to counter glare                   |
| `opticalSize` | opsz | 20–48          | The pixel `size`, clamped to 20–48 (like `font-optical-sizing: auto`), else 24 |

And the other options:

| Option      | Type             | Default        | Notes                                                                                                                                                  |
| ----------- | ---------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `size`      | number or string | 24             | Width and height. A number is px; a string can be any CSS length. A number, `"32"` or `"32px"` also sets the optical size                              |
| `color`     | string           | `currentColor` | The SVG `fill`                                                                                                                                         |
| `title`     | string           | none           | Adds `<title>` and `role="img"`. Without a title the SVG gets `aria-hidden="true"`, unless you pass `aria-label`, `aria-labelledby` or `role` yourself |
| `precision` | 0–6              | 1              | Decimals in the path data; 2 for `iconPath` with `viewBox`                                                                                             |

Out-of-range values are clamped. `iconPath`, `iconSvg` and `iconDataUri` also take `keepEmpty` (see [Custom renderers and animation](#custom-renderers-and-animation)), `iconSvg` and `iconDataUri` take `attrs` (extra `<svg>` attributes) and `iconPath` takes `viewBox`. The components take none of these: any SVG attribute you give them goes to the `<svg>` instead of `attrs`, and to animate `d` with `keepEmpty`, render the path yourself with `iconPath`. `attrs` values are escaped, but invalid attribute names are only dropped, not sanitized, so don't take attribute names from untrusted input.

### Vue

```vue
<script setup lang="ts">
import { MaterialSymbol } from '@material-symbols-dynamic/vue';
import { Home } from '@material-symbols-dynamic/outlined';
</script>

<template>
  <MaterialSymbol :icon="Home" :weight="300" fill :size="32" class="nav-icon" />
</template>
```

Or in TSX (with `@vitejs/plugin-vue-jsx`, or `"jsx": "preserve"` and `"jsxImportSource": "vue"` in tsconfig):

```tsx
import { defineComponent } from 'vue';
import { MaterialSymbol } from '@material-symbols-dynamic/vue';
import { Home } from '@material-symbols-dynamic/outlined';

export default defineComponent(() => () => <MaterialSymbol icon={Home} weight={300} fill size={32} class="nav-icon" />);
```

### React

```tsx
import { MaterialSymbol, createSymbol } from '@material-symbols-dynamic/react';
import { Home, Favorite } from '@material-symbols-dynamic/outlined';

const Heart = createSymbol(Favorite, { fill: true });

export function Nav() {
  return (
    <nav>
      <MaterialSymbol icon={Home} weight={300} fill size={32} className="nav-icon" />
      <Heart weight={700} />
    </nav>
  );
}
```

### Svelte

```svelte
<script>
  import { MaterialSymbol } from '@material-symbols-dynamic/svelte';
  import { Home } from '@material-symbols-dynamic/outlined';
</script>

<MaterialSymbol icon={Home} weight={300} fill size={32} />
```

### Solid

```tsx
import { MaterialSymbol } from '@material-symbols-dynamic/solid';
import { Home } from '@material-symbols-dynamic/outlined';

export function Nav() {
  return <MaterialSymbol icon={Home} weight={300} fill size={32} />;
}
```

That's Solid 2 (`solid-js` and `@solidjs/web` 2.x). On Solid 1 (1.8 or later), install and import `@material-symbols-dynamic/solid-1` instead; the API is the same.

Solid toolchains (vite-plugin-solid, or `@solidjs/vite-plugin` on Solid 2) compile the raw JSX, which they find through the `solid` export condition. Other tools get a precompiled build: a DOM build by default, and a hydratable SSR build under the `node` condition.

### Web component (Angular, Lit, plain HTML)

```ts
import { defineMaterialSymbol, registerIcons, setIconLoader } from '@material-symbols-dynamic/elements';
import { Home, Delete } from '@material-symbols-dynamic/outlined';

defineMaterialSymbol(); // or: import '@material-symbols-dynamic/elements/define'
registerIcons({ Home, Delete }); // bundled up front

// Anything else loads lazily, one chunk per icon. Keep only the styles you have installed.
const styles = {
  outlined: () => import('@material-symbols-dynamic/outlined/dynamic'),
  rounded: () => import('@material-symbols-dynamic/rounded/dynamic'),
  sharp: () => import('@material-symbols-dynamic/sharp/dynamic'),
};
setIconLoader(async (name, variant) => {
  const { loadIcon } = await (styles[variant as keyof typeof styles] ?? styles.outlined)();
  return loadIcon(name);
});
```

```html
<material-symbol name="home" weight="300" fill size="32" label="Home"></material-symbol>
<material-symbol name="home" variant="rounded"></material-symbol>
```

Attributes: `name`, `variant` (the style: `outlined`, `rounded` or `sharp`), `size`, `weight`, `fill`, `grade`, `optical-size`, `precision` and `label`. `label` is the components' `title`: it adds `role="img"`, an accessible name and a `<title>`; without it the element is `aria-hidden`. The colour comes from the CSS `color` property. There is no `color` attribute; set an app-wide colour with `setSymbolDefaults`.

`registerIcons` makes each icon available by its name and as `style/name`. An element without `variant` uses whichever `home` was registered; an element with `variant="rounded"` only matches a rounded `home`. Anything not registered goes to the loader as `loader(name, variant)`, where `variant` is the attribute value or `null`. The loader must honour `variant`: one that always loads outlined would show the outlined icon for `variant="rounded"`, and a rounded or sharp icon needs that style package installed. If the loader fails, the element fires a `symbol-error` event. See the [`elements` README](packages/elements/README.md) for all attributes, events and the custom tag name.

Pass a name to `defineMaterialSymbol` to register the element under your own tag. Literal names are checked at compile time against the custom element name rules. In Lit, for example:

```ts
// Assumes the registerIcons / setIconLoader setup above.
import { LitElement, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { defineMaterialSymbol, type MaterialSymbolElement } from '@material-symbols-dynamic/elements';
import { Home } from '@material-symbols-dynamic/outlined';

defineMaterialSymbol('app-icon');

@customElement('app-nav')
export class AppNav extends LitElement {
  render() {
    return html`
      <app-icon name="delete" weight="300" label="Delete"></app-icon>
      <app-icon .icon=${Home} .fill=${true}></app-icon>
    `;
  }
}

// Only <material-symbol> is typed out of the box; add your own tag:
declare global {
  interface HTMLElementTagNameMap {
    'app-icon': MaterialSymbolElement;
  }
}
```

In Angular, add `CUSTOM_ELEMENTS_SCHEMA` to the component or module that uses `<material-symbol>`. Every attribute is also a property (`el.weight = 700`, `opticalSize` for `optical-size`). You can also set the element's `icon` property to icon data directly; it takes precedence over `name`. The SVG inside is exposed as `::part(svg)`.

### App-wide defaults

`setSymbolDefaults` sets defaults for every component and every `<material-symbol>`. Every framework package re-exports it from `core`:

```ts
import { setSymbolDefaults } from '@material-symbols-dynamic/react'; // or vue, svelte, solid, solid-1, elements, core

setSymbolDefaults({ weight: 300, size: 20 }); // pass undefined for a key to clear it
```

It takes the axes plus `size`, `color` and `precision`. Each value resolves as prop (or attribute), then default, then the built-in default.

- **Set it before the first render.** The defaults are not reactive: components that have already rendered keep their old values. `<material-symbol>` elements are the exception: they re-render.
- **On the server, set only app-wide constants.** The defaults live in a module-level object, so all SSR requests share them. In Vue, `app.use(MaterialSymbolsPlugin, { defaults })` provides defaults per app instead (they win over `setSymbolDefaults`).
- **Components only.** `iconSvg`, `iconPath` and `iconDataUri` ignore these defaults; pass options to them directly.

### Path strings (Vuetify, `@mdi/js`-style)

`iconPath(icon, options)` returns just the path data. It takes the same axes as `iconSvg`; add `viewBox: 24` to get it in a `0 0 24 24` box, the format `@mdi/js` exports and Vuetify's `<v-icon>` expects:

```ts
import { iconPath } from '@material-symbols-dynamic/vue'; // also exported by core
import { Home } from '@material-symbols-dynamic/outlined';

export const msHome = iconPath(Home, { fill: 1, viewBox: 24 }); // "M…Z", 2 decimals
```

```vue
<v-icon :icon="msHome" />
```

Without `viewBox` the path uses the font's own `0 -960 960 960` box.

### Custom renderers and animation

`iconOutline(icon, options)` returns the interpolated points (`Float64Array`), contour ends and on-curve flags, for canvas or WebGL rendering or for tweening. For a weight animation you can simply re-render `iconPath` every frame.

The fonts park unused contours on a single point, so that every axis setting of a glyph has the same point structure (except across the FILL ≥ 0.99 swap to the filled glyph). Those contours draw nothing, so `iconPath` and everything built on it drop them, which makes paths about 10% shorter. To transition the SVG `d` attribute between two axis settings, pass `keepEmpty: true` so both paths have the same commands.

### Accessibility

Icons are decorative by default: the `<svg>` gets `aria-hidden="true"`. Give an icon that means something on its own (an icon-only button, a status) a `title` (`label` on `<material-symbol>`), which adds `role="img"`, an accessible name and a `<title>`. An `aria-label`, `aria-labelledby` or `role` you set yourself also keeps the icon visible to assistive technology. Icons next to visible text should stay decorative.

## SSR

- The components render plain SVG, so they work with server rendering in every framework, with nothing to hydrate beyond the framework's own markup.
- `@material-symbols-dynamic/solid` and `solid-1` ship a hydratable server build under the `node` export condition (Solid toolchains compile the JSX themselves).
- `defineMaterialSymbol` does nothing on the server. The `<material-symbol>` tag is rendered as-is and upgrades in the browser.
- `setSymbolDefaults` is module-level state, shared by every request on the server. Set only app-wide constants there. Vue's plugin defaults are per app instead.
- In plain Node (no bundler), use deep imports (`@material-symbols-dynamic/outlined/home`); see [Importing icons](#importing-icons).

## TypeScript

All packages ship their own types and need TypeScript 5.0 or later.

- `IconName` (from `@material-symbols-dynamic/<style>/names`) is the union of icon names. `isIconName` (from `/dynamic`) narrows a string to it.
- Deep imports are typed per icon, so a misspelled `@material-symbols-dynamic/outlined/hom` fails to type-check.
- Each wrapper exports its props type (`MaterialSymbolProps`); `SymbolProps` (the props shared by all wrappers), `SymbolDefaults`, `IconData`, `ResolvedAxes` and `AXIS_RANGES` come from `core`.
- The Vue plugin registers `<MaterialSymbol>` in Vue's `GlobalComponents`, so global use in templates is typed.
- `elements` adds `<material-symbol>` to `HTMLElementTagNameMap`. For a custom tag name, augment it yourself (see the [`elements` README](packages/elements/README.md#typescript)).

## Compatibility

- Every package is ESM only, compiled to ES2020: browsers since 2020, Vite, webpack 5, Rollup and esbuild. In Node, `import` works everywhere; `require()` works on Node 20.19+ and 22.12+ (which can `require()` ES modules).
- `svelte` ships its `.svelte` source for the Svelte compiler.
- `solid` and `solid-1` ship raw JSX under the `solid` export condition, and precompiled ES2020 builds otherwise.
- The published packages declare no `engines`. Node 26.6 or later is only needed to work on this repository.

## Bundle size

Every icon is its own side-effect-free module, so bundlers keep only what you import. Measured with esbuild 0.28 (`--bundle --minify`, then `gzip -9`), using `iconSvg` and outlined icons:

| Bundle                                                      | gzip    |
| ----------------------------------------------------------- | ------- |
| runtime only (`iconSvg`)                                    | 2.9 KB  |
| runtime + `home`                                            | 4.0 KB  |
| runtime + `home`, `search`, `settings`, `delete` and `menu` | 10.3 KB |

Icons vary a lot: `menu` adds about 0.4 KB, `settings` about 4 KB. The median icon is ~1.8 KB gzipped on its own in outlined, ~2.5 KB in rounded and ~1.4 KB in sharp (less inside a bundle, which compresses icons together). [CONTRIBUTING.md](CONTRIBUTING.md#bundle-size) describes how to measure.

The price of every axis setting in one file: an icon module carries the outline plus its variation deltas, so the median outlined icon is ~3.9 KB raw, while a static SVG path for one setting is ~0.7 KB. An app that only ever uses one fixed setting pays roughly 6× the bytes of static SVGs.

## Versioning

All packages follow semver.

- The style packages are released automatically when Google updates the fonts. A release that removes icons is breaking and bumps the major version; added icons bump the minor version and redrawn outlines the patch version, so a caret range (`^1.0.0`) never silently loses an icon.
- Each framework package depends on one exact version of `core`. Update them together.

## How it works

A variable font doesn't store every variant. Each glyph has one default outline plus **deltas**: how far every point moves at the extreme of each axis. A renderer weights those deltas by the axis values and adds them to the default points.

This library does the same thing without the font:

1. **Build time.** `scripts/generate.ts` reads the fonts with a small built-in TrueType reader (no dependencies). For every icon it extracts the default outline and the sparse `gvar` deltas, packs them into a small binary blob (varints, base64), and writes one ES module per icon.
2. **Runtime.** `@material-symbols-dynamic/core` (~3 KB gzipped) decodes a blob once, expanding the sparse deltas with IUP as the OpenType spec does. For each render it interpolates the outline for the requested axes and writes an SVG path. Like the font, it applies the non-linear weight mapping (`avar`) and swaps in the dedicated filled glyph at FILL ≥ 0.99. After the first decode, a render takes about 10 µs.

The test suite checks the output against HarfBuzz (the shaping engine in Chrome, Firefox and Android, via harfbuzzjs): 1,584 icon × axis combinations across all three styles agree to within 0.02 font units.

## FAQ

**A `<material-symbol>` shows nothing.** Its icon is neither registered (`registerIcons`) nor loadable (`setIconLoader`), the loader failed (listen for `symbol-error`), or `defineMaterialSymbol()` was never called. A failed name isn't retried until you call `setIconLoader` or `registerIcons` again.

**A `<material-symbol variant="rounded">` shows the outlined icon.** Your loader ignores its second argument. Pick the style package from `variant`, as in the [example above](#web-component-angular-lit-plain-html).

**Angular reports an unknown element.** Add `CUSTOM_ELEMENTS_SCHEMA` to the component or module.

**My build output is huge.** `loadIcon` makes the bundler emit every icon of the style as a chunk (~4,300 files). Import the icons you need by name, or register them with `registerIcons`, unless you really need arbitrary names at runtime.

**Server rendering or tests are slow to start.** You're importing a style package root without a bundler; use deep imports.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, scripts and font updates.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
