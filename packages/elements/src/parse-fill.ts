import { parseDecimal } from './parse-decimal.js';

/** The `fill` attribute: empty or "true" is true, "false" is false, else a decimal number. */
export function parseFill(text: string | null): number | boolean | undefined {
  if (text === null) return undefined;
  const trimmed = text.trim();
  if (trimmed === '' || trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  return parseDecimal(trimmed);
}
