# Contributing

## Setup

Requires Node 26.6 or later and pnpm. All scripts are TypeScript, run directly through Node's type stripping. (Only working on the repository needs Node 26; the published packages declare no `engines`.)

```bash
pnpm install
pnpm fetch-fonts      # downloads the three variable fonts, pinned in fonts/lock.json (SHA-256 verified)
pnpm generate         # writes packages/{outlined,rounded,sharp} (~80 MB), git-ignored
pnpm build
pnpm test             # builds first, then runs vitest
pnpm playground       # http://localhost:5174, sliders for every axis, live re-rendering
```

Before you push, run everything CI runs:

```bash
pnpm check            # format:check, build, lint, typecheck and tests
```

The parts on their own:

```bash
pnpm lint             # ESLint (typescript-eslint, svelte, solid, react-hooks, unicorn's ESNext rules); lint:fix also exists
pnpm typecheck        # scripts, tests (including type tests) and the packages with hand-written .d.ts files
pnpm format           # Prettier; format:check only checks
pnpm lint:packages    # publint and attw on the packed tarballs, as consumers resolve them
```

Sources are written for ESNext and compiled to ES2020 (see [Compatibility](README.md#compatibility)). Prettier and ESLint cover the hand-written code only: the generated style packages, `fonts/` and `test/fixtures/` are ignored.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request. Its single `check` job fetches the pinned fonts, generates the style packages, runs `pnpm check` and then `pnpm lint:packages`. Make `check` the required status check if you protect `main`.

## Bundle size

The sizes in the [README](README.md#bundle-size) are measured by hand with esbuild. Build `core` (`pnpm build`) and generate the icons first, then bundle a small entry that imports from the built files:

```js
// entry.js
import { iconSvg } from './packages/core/dist/index.js';
import Home from './packages/outlined/icons/home.js';
globalThis.out = iconSvg(Home);
```

```bash
npx -y esbuild --bundle --minify --format=esm entry.js --outfile=out.js
gzip -9c out.js | wc -c
```

Drop the icon import for the runtime-only figure, or import more icons for the multi-icon row. Update every number in the README (and the name of the icons and the esbuild version) when they change.

## Playground data

The playground's search, sort and category filter use `fonts/metadata.json`: popularity, category and search tags (synonyms) per icon, the data behind fonts.google.com/icons. `pnpm fetch-metadata` (`scripts/fetch-metadata.ts`) refreshes it from Google's undocumented metadata endpoint. The snapshot is committed, so the site never calls Google, and a changed endpoint only leaves it stale.

## Font updates

The fonts are pinned to an upstream commit of google/material-design-icons in `fonts/lock.json`, so every checkout builds from identical fonts. `fonts/names.json` (written by `pnpm generate`, committed) lists every icon name per style.

A weekly workflow updates the fonts and releases automatically. To do it by hand:

```bash
pnpm fetch-fonts --check     # is upstream newer than the pin?
pnpm fetch-fonts --latest    # download the newest fonts and update fonts/lock.json
pnpm generate && pnpm make-reference && pnpm test
pnpm diff-names              # added/removed icons vs. fonts/names.json at HEAD
```

`pnpm make-reference` regenerates `test/fixtures/reference.json` with HarfBuzz after a font update. It shapes and draws every case independently of this repo's own font reader.

The README's axis image, `docs/axes.svg`, is rendered by the library itself: run `node scripts/axes-image.ts` after `pnpm generate && pnpm build`.

To see what the next release would contain, run `pnpm generate && pnpm release-plan --dry-run`. Each style package records its source font version in `meta.json`.
