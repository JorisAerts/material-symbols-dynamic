/**
 * Assembles the playground as a static site for GitHub Pages. The page imports everything by
 * relative path, so the site works under any base path.
 *
 * Usage: node scripts/build-site.ts [out-dir]     (default _site; run `pnpm generate` and build core first)
 */
import { access, cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, process.argv[2] ?? '_site');
const STYLES = ['outlined', 'rounded', 'sharp'];

// OUT is emptied first: never let that be the repository or a directory containing it.
if (!relative(OUT, ROOT).startsWith('..')) {
  console.error(`refusing to use ${OUT} as the output directory: it contains the repository`);
  process.exit(1);
}

const need = (rel: string, hint: string) =>
  access(join(ROOT, rel)).catch(() => {
    console.error(`missing ${rel}: ${hint}`);
    process.exit(1);
  });

const copy = (rel: string) => cp(join(ROOT, rel), join(OUT, rel), { recursive: true });

Promise.resolve()
  .then(() =>
    Promise.all([
      need('packages/core/dist/index.js', 'run `pnpm --filter @material-symbols-dynamic/core build`'),
      ...STYLES.map((style) => need(`packages/${style}/icons`, 'run `pnpm fetch-fonts && pnpm generate`')),
    ]),
  )
  .then(() => rm(OUT, { recursive: true, force: true }))
  .then(() => mkdir(OUT, { recursive: true }))
  .then(() =>
    Promise.all([
      cp(join(ROOT, 'playground/index.html'), join(OUT, 'index.html')),
      copy('logo.svg'),
      copy('packages/core/dist'),
      ...STYLES.flatMap((style) => [copy(`packages/${style}/icons`), copy(`packages/${style}/names.js`)]),
      copy('fonts/metadata.json'),
      copy('LICENSE'),
      copy('NOTICE'),
      writeFile(join(OUT, '.nojekyll'), ''), // no Jekyll processing
    ]),
  )
  .then(() => Promise.all(STYLES.map((s) => readdir(join(OUT, 'packages', s, 'icons')))))
  .then((dirs) => console.log(`site: ${OUT} (${dirs.reduce((n, d) => n + d.length, 0)} icon modules)`))
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
