// Everything in one import; each part is also its own subpath.
export type { IconData, PathOptions, SymbolDefaults, SymbolProps } from '@material-symbols-dynamic/core';
export { setSymbolDefaults } from '@material-symbols-dynamic/core';
/** For `@mdi/js`-style path strings (Vuetify): `iconPath(Home, { viewBox: 24 })`. */
export { iconPath } from '@material-symbols-dynamic/core';
export type {
  BoundProps,
  BoundSymbolComponent,
  MaterialSymbolComponent,
  MaterialSymbolProps,
  SymbolBindings,
} from './types.js';
export { MaterialSymbol } from './material-symbol.js';
export { createSymbol } from './create-symbol.js';
export { symbolDefaultsKey } from './defaults-key.js';
export { MaterialSymbolsPlugin, type MaterialSymbolsOptions } from './plugin.js';
