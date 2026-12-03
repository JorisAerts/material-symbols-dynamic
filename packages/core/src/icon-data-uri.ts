import { iconSvg } from './icon-svg.js';
import type { IconData, SvgOptions } from './types.js';

/** `data:image/svg+xml,...` URI, e.g. for CSS backgrounds or <img src>. */
export function iconDataUri(icon: IconData, options: SvgOptions = {}): string {
  return `data:image/svg+xml,${encodeURIComponent(iconSvg(icon, options))}`;
}
