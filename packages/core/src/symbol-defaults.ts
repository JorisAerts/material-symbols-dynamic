import type { SymbolDefaults } from './types.js';

/** Set through `setSymbolDefaults`; read as prop, then this, then built-in. */
export const symbolDefaults: SymbolDefaults = {};

/** Called after every `setSymbolDefaults`; wrappers that render outside a framework subscribe here. */
export const symbolDefaultsListeners = new Set<() => void>();
