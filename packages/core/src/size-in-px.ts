import type { SymbolSize } from './types.js';

/** `size` in px if it is a number or a string like "32" or "32px"; undefined for other CSS lengths. */
export function sizeInPx(size: SymbolSize | undefined): number | undefined {
  if (typeof size === 'number') return Number.isFinite(size) && size >= 0 ? size : undefined;
  if (typeof size === 'string' && /^\s*\d+(?:\.\d+)?(?:px)?\s*$/.test(size)) return Number.parseFloat(size);
  return undefined;
}
