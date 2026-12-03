import type { InjectionKey } from 'vue';
import type { SymbolDefaults } from '@material-symbols-dynamic/core';

/**
 * Defaults for the components below a `provide(symbolDefaultsKey, { size: 20 })`; `MaterialSymbolsPlugin`
 * provides them app-wide. Precedence: prop, these, `setSymbolDefaults`, built-in.
 */
export const symbolDefaultsKey: InjectionKey<SymbolDefaults> = Symbol('material-symbols-dynamic defaults');
