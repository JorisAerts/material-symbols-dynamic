import { isCssLength } from './is-css-length.js';
import { parseDecimal } from './parse-decimal.js';

/** The `size` attribute: px ("32", "32px") as a number, another CSS length as is, else undefined. */
export function parseSize(text: string | null): number | string | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  const px = parseDecimal(trimmed.endsWith('px') ? trimmed.slice(0, -2) : trimmed);
  if (px !== undefined) return px >= 0 ? px : undefined;
  return isCssLength(trimmed) ? trimmed : undefined;
}
