import type { Plugin } from 'vue';
import type { SymbolDefaults } from '@material-symbols-dynamic/core';
import { MaterialSymbol } from './material-symbol.js';
import { symbolDefaultsKey } from './defaults-key.js';

export interface MaterialSymbolsOptions {
  /** Defaults for every MaterialSymbol in this app. */
  defaults?: SymbolDefaults | undefined;
}

declare module 'vue' {
  interface GlobalComponents {
    MaterialSymbol: typeof MaterialSymbol;
  }
}

/**
 * `app.use(MaterialSymbolsPlugin, { defaults: { size: 20 } })` registers <MaterialSymbol> globally.
 * Defaults are provided per app, so several apps or SSR requests don't share them.
 */
export const MaterialSymbolsPlugin: Plugin<[options?: MaterialSymbolsOptions | undefined]> = {
  install(app, options) {
    if (options?.defaults) app.provide(symbolDefaultsKey, options.defaults);
    app.component('MaterialSymbol', MaterialSymbol);
  },
};
