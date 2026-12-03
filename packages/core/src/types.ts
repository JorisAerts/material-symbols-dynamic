export type IconStyle = 'outlined' | 'rounded' | 'sharp';

/** The shape of every icon exported by @material-symbols-dynamic/{outlined,rounded,sharp}. */
export interface IconData {
  readonly name: string;
  // `string & {}` keeps editor autocompletion for the known styles while accepting any string.
  readonly style: IconStyle | (string & {});
  /** Base64 blob: default outline + variation deltas. */
  readonly data: string;
  /** Dedicated glyph the font swaps in at FILL >= 0.99 (present for ~2/3 of icons). */
  readonly fill?: string | undefined;
}

/** The four variable-font axes, with the font's ranges. */
export interface SymbolAxes {
  /** FILL, 0–1 (or boolean). Default 0. */
  fill?: number | boolean | undefined;
  /** wght, 100–700. Default 400. */
  weight?: number | undefined;
  /** GRAD, -50–200. Default 0. Use negative grade on dark backgrounds to counter glare. */
  grade?: number | undefined;
  /** opsz, 20–48. Default 24, or the rendered size when `size` is a number. */
  opticalSize?: number | undefined;
}

/** Width/height: a number is px, a string any CSS length. */
export type SymbolSize = number | string;

/** App-wide defaults for the framework components; see `setSymbolDefaults`. */
export interface SymbolDefaults extends SymbolAxes {
  /** Width/height. Default 24. A px size also drives optical size unless `opticalSize` is set. */
  size?: SymbolSize | undefined;
  /** Fill colour. Default 'currentColor'. */
  color?: string | undefined;
  /** Decimals in path coordinates, 0–6. Default 1. */
  precision?: number | undefined;
}

/** What every framework component takes besides the icon and the <svg>'s own attributes. */
export interface SymbolProps extends SymbolDefaults {
  /** Accessible name. Without one the icon is hidden from assistive technology. */
  title?: string | undefined;
}

export type SvgAttributeValue = string | number | boolean | null | undefined;

/** Extra <svg> attributes: `true` renders it empty; `false`, `null` and `undefined` remove it. */
export type SvgAttributes = Readonly<Record<string, SvgAttributeValue>>;

export interface SvgOptions extends SymbolProps {
  /** Invalid attribute names are ignored, and so are `xmlns` and `viewBox`. */
  attrs?: SvgAttributes | undefined;
  /** Keep contours that collapse to a single point; see `PathOptions.keepEmpty`. */
  keepEmpty?: boolean | undefined;
}

/** Axes after defaulting and clamping; see `resolveAxes`. */
export interface ResolvedAxes {
  fill: number;
  weight: number;
  grade: number;
  opticalSize: number;
}

export interface AxisRange {
  readonly min: number;
  readonly default: number;
  readonly max: number;
}

export interface OutlineOptions extends SymbolAxes {
  /** Rendered size; a px size drives optical size when the axes don't set it. */
  size?: SymbolSize | undefined;
}

export interface PathOptions extends OutlineOptions {
  /** Decimals in path coordinates, 0–6. Default 1, or 2 when `viewBox` is set. */
  precision?: number | undefined;
  /**
   * Scale the path to a `0 0 N N` viewBox instead of the font's `0 -960 960 960`.
   * Use 24 for consumers built around `@mdi/js` paths, such as Vuetify's `<v-icon>`.
   */
  viewBox?: number | undefined;
  /**
   * Keep contours that collapse to a single point. The fonts park unused contours there; they draw
   * nothing, so they are dropped by default. Keep them to animate `d` between axis settings.
   */
  keepEmpty?: boolean | undefined;
}

/** One gvar variation tuple, with its sparse deltas already expanded to every point. */
export interface VariationTuple {
  /** Peak per axis in fvar order (FILL, GRAD, opsz, wght): -1, 0 (axis not involved) or 1. */
  readonly peaks: Int8Array;
  /** Flat [dx0, dy0, dx1, dy1, ...] at the peak, one pair per point. */
  readonly deltas: Float64Array;
}

/** A decoded icon blob; see `decodeGlyph`. */
export interface DecodedGlyph {
  /** Default outline, flat [x0, y0, x1, y1, ...] in font units (960 per em). */
  readonly coords: Int32Array;
  /** Index of the last point of every contour. */
  readonly ends: Uint32Array;
  /** 1 = on-curve point, 0 = quadratic control point. */
  readonly onCurve: Uint8Array;
  readonly tuples: readonly VariationTuple[];
}

type TypedArrayMutator = 'buffer' | 'copyWithin' | 'fill' | 'reverse' | 'set' | 'sort' | 'subarray';

/** A typed array without the members that write to it. */
export type ReadonlyTypedArray<T extends Uint8Array | Uint32Array> = Readonly<Omit<T, TypedArrayMutator>>;

/** An outline interpolated for one axis setting; see `iconOutline`. */
export interface IconOutline {
  /** Flat [x0, y0, x1, y1, ...] in font units, y up. A fresh array on every call. */
  readonly points: Float64Array;
  /** Index of the last point of every contour. Shared between calls. */
  readonly ends: ReadonlyTypedArray<Uint32Array>;
  /** 1 = on-curve point, 0 = quadratic control point. Shared between calls. */
  readonly onCurve: ReadonlyTypedArray<Uint8Array>;
}
