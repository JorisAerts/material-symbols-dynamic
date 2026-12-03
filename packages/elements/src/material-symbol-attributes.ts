import type { MaterialSymbolVariant } from './material-symbol-properties.js';

/** The attributes `<material-symbol>` reads (all optional strings in HTML); see MaterialSymbolProperties. */
export interface MaterialSymbolAttributes {
  name?: string;
  variant?: MaterialSymbolVariant;
  /** Number = px; also any CSS length. */
  size?: number | string;
  /** Decimal numbers only; invalid values fall back to the default. */
  weight?: number | string;
  /** Present, empty or "true" = 1; "false" = 0; or a number 0–1. */
  fill?: boolean | number | string;
  grade?: number | string;
  'optical-size'?: number | string;
  /** Decimals in the path data, 0–6 (clamped). */
  precision?: number | string;
  /** Accessible name; without it the element is aria-hidden. */
  label?: string;
}
