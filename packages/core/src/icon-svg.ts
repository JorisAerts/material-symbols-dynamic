import { iconPath } from './icon-path.js';
import type { IconData, SvgOptions, SymbolSize } from './types.js';
import { VIEW_BOX } from './view-box.js';

// Other names (spaces, quotes, '=') could inject markup, so they are dropped.
const ATTR_NAME = /^[A-Za-z_:][-\w:.]*$/;
// The path is drawn for exactly this namespace and viewBox.
const FIXED_ATTRS: ReadonlySet<string> = new Set(['xmlns', 'viewBox']);
const NAMING_ATTRS = ['aria-label', 'aria-labelledby'] as const;
const DEFAULT_SIZE = 24;
const ENTITIES: Record<string, string> = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
const escapeAttr = (s: string) => s.replace(/[&"<>]/g, (c) => ENTITIES[c] ?? c);

function validSize(size: unknown): SymbolSize | undefined {
  if (typeof size === 'number') return Number.isFinite(size) && size >= 0 ? size : undefined;
  return typeof size === 'string' && size.trim() !== '' ? size : undefined;
}

/** Complete standalone SVG markup. */
export function iconSvg(icon: IconData, options: SvgOptions = {}): string {
  const { fill, weight, grade, opticalSize, precision, keepEmpty, title } = options;
  const size = validSize(options.size) ?? DEFAULT_SIZE;
  const extra = Object.entries(options.attrs ?? {}).filter(([k]) => ATTR_NAME.test(k) && !FIXED_ATTRS.has(k));
  const given = (k: string) => extra.some(([name, v]) => name === k && v !== null && v !== undefined && v !== false);
  const attrs = new Map<string, string>([
    ['xmlns', 'http://www.w3.org/2000/svg'],
    ['width', String(size)],
    ['height', String(size)],
    ['viewBox', VIEW_BOX],
    ['fill', options.color ?? 'currentColor'],
  ]);
  if (title || NAMING_ATTRS.some(given)) attrs.set('role', 'img');
  else if (!given('role')) attrs.set('aria-hidden', 'true');
  for (const [k, v] of extra) {
    if (v === null || v === undefined || v === false) attrs.delete(k);
    else attrs.set(k, v === true ? '' : String(v));
  }
  const attrStr = Array.from(attrs, ([k, v]) => ` ${k}="${escapeAttr(v)}"`).join('');
  const titleEl = title ? `<title>${escapeAttr(title)}</title>` : '';
  // Listed one by one: an untyped `viewBox` would rescale the path without changing the <svg>'s viewBox.
  const d = iconPath(icon, { fill, weight, grade, opticalSize, size, precision, keepEmpty });
  return `<svg${attrStr}>${titleEl}<path d="${d}"/></svg>`;
}
