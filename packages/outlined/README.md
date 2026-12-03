# @material-symbols-dynamic/outlined

[Material Symbols](https://fonts.google.com/icons) (outlined) as compact variable outline data: 4,004 icons plus 300 aliases, one side-effect-free module each, rendered to SVG on the fly at any fill, weight, grade and optical size. Browse the icons in the [playground](https://jorisaerts.github.io/material-symbols-dynamic/).

`@material-symbols-dynamic/outlined` is pure data. It has no dependencies, only an optional peer dependency on `@material-symbols-dynamic/core`, which renders the icons.

## Install

```bash
npm install @material-symbols-dynamic/outlined
```

Using React, Vue, Svelte, Solid or the web component? Install this package next to the framework package (for example `@material-symbols-dynamic/react`) and pass the icons to its component. To render without a framework, also install `@material-symbols-dynamic/core`:

```ts
import { iconSvg } from '@material-symbols-dynamic/core';
import { Home } from '@material-symbols-dynamic/outlined';

const svg = iconSvg(Home, { weight: 300, fill: 1 });
```

## Imports

Named imports use the PascalCase form of the icon name: `home` → `Home`, `account_circle` → `AccountCircle`. Names that start with a digit get an `Icon` prefix: `3d_rotation` → `Icon3dRotation`. PascalCase also sidesteps reserved words, so `delete` is `Delete`. A few names shadow JavaScript globals (`Map`, `Error`, `Event`, `Function`, `Storage`); rename them on import, for example `import { Map as MapIcon }`.

```ts
import { Home, AccountCircle, Icon3dRotation } from '@material-symbols-dynamic/outlined';
```

Bundlers tree-shake the package root down to the icons you import. Without a bundler (SSR or scripts in plain Node), importing the root loads all 4,300+ modules, which takes a few hundred milliseconds and well over 100 MB of memory. There, import each icon from its own subpath, by its snake_case name, as a default export:

```ts
import Home from '@material-symbols-dynamic/outlined/home';
import AccountCircle from '@material-symbols-dynamic/outlined/account_circle';
```

## Subpaths

- `@material-symbols-dynamic/outlined/<name>`: one icon, as a default export.
- `@material-symbols-dynamic/outlined/dynamic`: `loadIcon(name)` returns a promise of the icon and rejects unknown names; `isIconName(name)` checks whether a string is an icon name in this style. `loadIcon` uses a dynamic `import()`, so bundlers emit every icon as its own chunk (about 4,300 files); the browser only downloads the ones you load. This entry also includes the list of names (~66 KB raw).
- `@material-symbols-dynamic/outlined/names`: `names`, the list of all icon names, and the `IconName` union type.
- `@material-symbols-dynamic/outlined/meta.json`: style, font version and icon counts.

## TypeScript

Types are included. Every deep import is typed on its own, so a misspelled `@material-symbols-dynamic/outlined/hom` fails to type-check. `IconName` (from `/names`) is the union of all icon names, and `isIconName` narrows a string to it.

## Versioning

New releases follow Google's font updates. A release that removes icons is breaking and bumps the major version, so a caret range (`^1.0.0`) never silently loses an icon. Added icons bump the minor version.

See the [main README](https://github.com/JorisAerts/material-symbols-dynamic#readme) for the framework packages, bundle size and how it works.

## License

Apache-2.0. The icon data is derived from Google's [Material Symbols](https://github.com/google/material-design-icons) fonts, Copyright Google LLC, also licensed under Apache-2.0. See [NOTICE](https://github.com/JorisAerts/material-symbols-dynamic/blob/main/NOTICE).
