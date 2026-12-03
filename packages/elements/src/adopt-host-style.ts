import { HOST_STYLE } from './host-style.js';

let shared: CSSStyleSheet | undefined;

/** One constructable stylesheet shared by all instances (CSP-safe); a <style> where unsupported. */
export function adoptHostStyle(root: ShadowRoot): void {
  if ('adoptedStyleSheets' in root && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
    if (!shared) {
      shared = new CSSStyleSheet();
      shared.replaceSync(HOST_STYLE);
    }
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, shared];
    return;
  }
  const style = document.createElement('style');
  style.textContent = HOST_STYLE;
  root.append(style);
}
