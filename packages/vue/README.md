# @material-symbols-dynamic/vue

Vue component for [Material Symbols](https://fonts.google.com/icons), rendered to SVG on the fly with all four variable-font axes (fill, weight, grade, optical size).

Requires Vue 3.4.20 or later.

## Install

```bash
npm install @material-symbols-dynamic/vue @material-symbols-dynamic/outlined
```

Icons come from a separate style package: install `@material-symbols-dynamic/outlined`, `@material-symbols-dynamic/rounded` and/or `@material-symbols-dynamic/sharp` next to this one, and pass their icons to the component. Every icon is its own side-effect-free module, so bundlers keep only the icons you import.

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { MaterialSymbol } from '@material-symbols-dynamic/vue';
import { Home } from '@material-symbols-dynamic/outlined';

const weight = ref(300);
</script>

<template>
  <MaterialSymbol :icon="Home" :weight="weight" fill :size="32" class="nav-icon" title="Home" />
</template>
```

Or in TSX (with `@vitejs/plugin-vue-jsx`, or `"jsx": "preserve"` and `"jsxImportSource": "vue"` in tsconfig):

```tsx
import { defineComponent, ref } from 'vue';
import { MaterialSymbol } from '@material-symbols-dynamic/vue';
import { Home } from '@material-symbols-dynamic/outlined';

export default defineComponent(() => {
  const weight = ref(300);
  return () => <MaterialSymbol icon={Home} weight={weight.value} fill size={32} class="nav-icon" title="Home" />;
});
```

To use `<MaterialSymbol>` in every template without importing it, install the plugin:

```ts
import { createApp } from 'vue';
import { MaterialSymbolsPlugin } from '@material-symbols-dynamic/vue/plugin';
import App from './App.vue';

createApp(App).use(MaterialSymbolsPlugin).mount('#app');
```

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

Out-of-range values are clamped. The axes are typed as numbers; an unbound attribute such as `weight="300"` still works at runtime.

Any other SVG attribute (`class`, `style`, event handlers…) is passed to the `<svg>`. Listeners (`@click`) fall through to the `<svg>` as well.

## createSymbol

`createSymbol(icon, defaults?)` binds an icon once and returns a component. `defaults` can hold any prop except `icon`: `size`, `color`, `fill`, `weight`, `grade`, `opticalSize`, `title` and `precision`.

```vue
<script setup lang="ts">
import { createSymbol } from '@material-symbols-dynamic/vue';
import { Favorite } from '@material-symbols-dynamic/outlined';

const Heart = createSymbol(Favorite, { fill: true });
</script>

<template>
  <Heart :weight="700" color="crimson" />
</template>
```

Props win over the bound defaults, except props passed as `undefined`.

## App-wide defaults

Pass defaults to the plugin:

```ts
createApp(App)
  .use(MaterialSymbolsPlugin, { defaults: { size: 20, weight: 300 } })
  .mount('#app');
```

The `defaults` option takes `size`, `color`, `fill`, `weight`, `grade`, `opticalSize` and `precision`. Plugin defaults belong to that app, so several apps, or several SSR requests that each create an app, don't share them. Below the app level, `provide(symbolDefaultsKey, { size: 16 })` (with `symbolDefaultsKey` from the package root) sets defaults for one subtree. They replace the plugin defaults there rather than merge with them; to extend them, spread the outer ones: `provide(symbolDefaultsKey, { ...inject(symbolDefaultsKey), size: 16 })`.

Without the plugin, call `setSymbolDefaults` from the package root before mounting:

```ts
import { setSymbolDefaults } from '@material-symbols-dynamic/vue';

setSymbolDefaults({ size: 20, weight: 300 }); // pass undefined for a key to clear it
```

Each value resolves as: prop, then the plugin's (or provided) defaults, then `setSymbolDefaults`, then the built-in default. The defaults are not reactive: set them before the first render, because components that have already rendered keep their old values. `setSymbolDefaults` uses one module-level object, so on the server every request shares it; set only app-wide constants there, and prefer the plugin for anything per app.

## Vuetify

Vuetify's `<v-icon>` takes SVG path strings the way `@mdi/js` exports them, drawn in a `0 0 24 24` viewBox. `iconPath` with `viewBox: 24` gives you the same kind of string:

```ts
// icons.ts
import { iconPath } from '@material-symbols-dynamic/vue';
import { Home, Favorite } from '@material-symbols-dynamic/outlined';

export const msHome = iconPath(Home, { viewBox: 24 });
export const msFavoriteFilled = iconPath(Favorite, { fill: 1, weight: 300, viewBox: 24 });
```

```vue
<v-icon :icon="msHome" />
<v-btn :prepend-icon="msFavoriteFilled">Like</v-btn>
```

This works as-is with Vuetify's `mdi-svg` iconset (`import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'`). With another default iconset, prefix the string with `svg:`. Paths are computed when `iconPath` runs, so define them once (module constants or `computed`) instead of in the template.

## Subpath imports

Each part is also available from its own subpath, if you'd rather import only what you use: `/material-symbol`, `/create-symbol` and `/plugin`.

```ts
import { MaterialSymbol } from '@material-symbols-dynamic/vue/material-symbol';
```

## SSR

The component renders plain SVG, so it works with server rendering (Nuxt, Vite SSR). Use the plugin's `defaults` rather than `setSymbolDefaults` for anything that differs per request.

## TypeScript

Types are included (TypeScript 5.0 or later). `IconName`, the union of icon names, comes from `@material-symbols-dynamic/<style>/names`, and `isIconName` from `/dynamic` narrows a string to it. The package exports `symbolDefaultsKey`, and the types `MaterialSymbolProps`, `SymbolBindings` (what `createSymbol` binds), `BoundProps`, `MaterialSymbolComponent`, `BoundSymbolComponent` and `MaterialSymbolsOptions`, and re-exports `IconData`, `SymbolProps`, `SymbolDefaults` and `PathOptions` from `core`. Importing the plugin registers `MaterialSymbol` in Vue's `GlobalComponents`, so globally used `<MaterialSymbol>` is type-checked in templates.

See the [main README](https://github.com/JorisAerts/material-symbols-dynamic#readme) for icon imports, bundle size and how it works, and the [playground](https://jorisaerts.github.io/material-symbols-dynamic/) to browse every icon and axis.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [NOTICE](https://github.com/JorisAerts/material-symbols-dynamic/blob/main/NOTICE).
