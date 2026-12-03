// Public API. Defines nothing by itself: call defineMaterialSymbol, or import the `/define` entry.
export type { IconData, SymbolDefaults } from '@material-symbols-dynamic/core';
export type {
  CheckedTagName,
  ForbiddenCustomElementNames,
  ValidatedCustomElementName,
  ValidCustomElementName,
} from './custom-element-name.js';
export type { IconLoader } from './icon-loader.js';
export type { MaterialSymbolAttributes } from './material-symbol-attributes.js';
export type { MaterialSymbolProperties, MaterialSymbolVariant } from './material-symbol-properties.js';
export type {
  MaterialSymbolElement,
  MaterialSymbolElementConstructor,
  MaterialSymbolElementEventMap,
  MaterialSymbolErrorDetail,
} from './material-symbol-element.js';
export { registerIcons } from './register-icons.js';
export { setIconLoader } from './set-icon-loader.js';
// The same function as core's: elements subscribe to it, so either import re-renders them.
export { setSymbolDefaults } from '@material-symbols-dynamic/core';
export { defineMaterialSymbol } from './define-material-symbol.js';
