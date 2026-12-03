import type { CheckedTagName } from './custom-element-name.js';
import {
  createElementClass,
  type MaterialSymbolElement,
  type MaterialSymbolElementConstructor,
} from './material-symbol-element.js';
import { elementClasses } from './state.js';

/**
 * Registers the custom element (default tag `material-symbol`). Idempotent, and a no-op outside
 * the browser. Literal tag names are validated at compile time. Returns undefined (with a warning)
 * if the tag is already taken by another element.
 */
export function defineMaterialSymbol<const Name extends string = 'material-symbol'>(
  tagName?: CheckedTagName<Name>,
): MaterialSymbolElementConstructor | undefined;
export function defineMaterialSymbol(tagName = 'material-symbol'): MaterialSymbolElementConstructor | undefined {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return undefined;
  const existing = customElements.get(tagName);
  if (existing) {
    if (elementClasses.has(existing)) return existing as unknown as MaterialSymbolElementConstructor;
    console.warn(`defineMaterialSymbol: <${tagName}> is already defined by another element`);
    return undefined;
  }
  const cls = createElementClass(HTMLElement);
  customElements.define(tagName, cls);
  return cls;
}

// Only the default tag is typed; for a custom tag name, augment HTMLElementTagNameMap in the app.
declare global {
  interface HTMLElementTagNameMap {
    'material-symbol': MaterialSymbolElement;
  }
}
