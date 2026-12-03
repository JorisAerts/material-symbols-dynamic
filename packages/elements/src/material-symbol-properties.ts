import type { IconStyle } from '@material-symbols-dynamic/core';
import type { MaterialSymbolAttributes } from './material-symbol-attributes.js';

/** A style name; other strings are passed to the registry and loader as is. */
export type MaterialSymbolVariant = IconStyle | (string & {});

/**
 * Properties that reflect the attributes of the same name (`opticalSize` is `optical-size`).
 * Getters return the parsed value, or null when the attribute is missing or invalid; setting
 * null or undefined removes the attribute.
 */
export interface MaterialSymbolProperties {
  get name(): string | null;
  set name(value: string | null | undefined);
  get variant(): MaterialSymbolVariant | null;
  set variant(value: MaterialSymbolVariant | null | undefined);
  /** Number = px; a string may be any CSS length. */
  get size(): number | string | null;
  set size(value: number | string | null | undefined);
  get weight(): number | null;
  set weight(value: number | null | undefined);
  /** `true` is 1, `false` is 0. */
  get fill(): number | boolean | null;
  set fill(value: number | boolean | null | undefined);
  get grade(): number | null;
  set grade(value: number | null | undefined);
  get opticalSize(): number | null;
  set opticalSize(value: number | null | undefined);
  /** Decimals in the path data, 0–6. */
  get precision(): number | null;
  set precision(value: number | null | undefined);
  get label(): string | null;
  set label(value: string | null | undefined);
}

/** Each property's attribute. */
export const PROPERTY_ATTRIBUTES = {
  name: 'name',
  variant: 'variant',
  size: 'size',
  weight: 'weight',
  fill: 'fill',
  grade: 'grade',
  opticalSize: 'optical-size',
  precision: 'precision',
  label: 'label',
} as const satisfies Record<keyof MaterialSymbolProperties, keyof MaterialSymbolAttributes>;
