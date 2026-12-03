// Compiles the JSX to dist/*.js (browser) and dist/server/*.js (SSR) for consumers without a Solid
// compiler. Solid toolchains take the raw JSX via the "solid" export condition.
import { transformFileAsync } from '@babel/core';
import { transform } from 'rolldown/utils';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const ENTRIES = ['index', 'material-symbol', 'create-symbol'];

rmSync('dist', { recursive: true, force: true });
for (const [dir, generate] of [
  ['dist', 'dom'],
  ['dist/server', 'ssr'],
]) {
  mkdirSync(dir, { recursive: true });
  for (const name of ENTRIES) {
    const { code } = await transformFileAsync(`src/${name}.jsx`, {
      // Hydratable, so the DOM build can hydrate the server output.
      plugins: [['@solidjs/babel-plugin', { generate, hydratable: true }]],
      babelrc: false,
      configFile: false,
    });
    // Same ES2020 output as the other packages (the Solid Babel plugin only compiles the JSX).
    const lowered = await transform(`${name}.js`, code, { target: 'es2020' });
    if (lowered.errors.length > 0) throw new AggregateError(lowered.errors, `${dir}/${name}.js`);
    // Sources import each other as ./x.jsx; the compiled files sit side by side as ./x.js.
    writeFileSync(`${dir}/${name}.js`, lowered.code.replaceAll(/(from ["']\.\/[\w-]+)\.jsx(["'])/g, '$1.js$2'));
  }
}
