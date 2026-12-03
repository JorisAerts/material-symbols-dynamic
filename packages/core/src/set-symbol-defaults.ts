import type { SymbolDefaults } from './types.js';
import { symbolDefaults, symbolDefaultsListeners } from './symbol-defaults.js';

/**
 * App-wide defaults for the framework components; `undefined` clears a key.
 * Doesn't affect iconPath/iconSvg.
 */
export function setSymbolDefaults(defaults: SymbolDefaults): void {
  Object.assign(symbolDefaults, defaults);
  // Every listener runs; the first error is rethrown afterwards.
  let failed = false;
  let first: unknown;
  for (const listener of symbolDefaultsListeners) {
    try {
      listener();
    } catch (err) {
      if (!failed) [failed, first] = [true, err];
    }
  }
  if (failed) throw first;
}
