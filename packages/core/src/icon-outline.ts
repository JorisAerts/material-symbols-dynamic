import { AXIS_RANGES } from './axis-ranges.js';
import { clamp } from './clamp.js';
import { decodeGlyph } from './decode-glyph.js';
import { FILL_SWAP_THRESHOLD } from './fill-swap-threshold.js';
import { resolveAxes } from './resolve-axes.js';
import { WGHT_AVAR } from './wght-avar.js';
import type { AxisRange, DecodedGlyph, IconData, IconOutline, OutlineOptions } from './types.js';

interface CachedGlyphs {
  base?: DecodedGlyph;
  fill?: DecodedGlyph;
}

const cache = new WeakMap<IconData, CachedGlyphs>();

function glyphFor(icon: IconData, useFill: boolean): DecodedGlyph {
  // Untyped callers and icons that are still loading end up here with anything.
  const value: unknown = icon;
  if (typeof (value as Partial<IconData> | null | undefined)?.data !== 'string') {
    throw new TypeError(
      `Expected icon data from @material-symbols-dynamic/{outlined,rounded,sharp}, got ${value === null ? 'null' : typeof value}`,
    );
  }
  let entry = cache.get(icon);
  if (!entry) cache.set(icon, (entry = {}));
  if (useFill && icon.fill) return (entry.fill ??= decodeGlyph(icon.fill));
  return (entry.base ??= decodeGlyph(icon.data));
}

function normalizeAxis(v: number, r: AxisRange): number {
  v = clamp(v, r.min, r.max);
  if (v < r.default) return (v - r.default) / (r.default - r.min);
  if (v > r.default) return (v - r.default) / (r.max - r.default);
  return 0;
}

function avar(v: number): number {
  for (let i = 1; i < WGHT_AVAR.length; i++) {
    const [x0, y0] = WGHT_AVAR[i - 1],
      [x1, y1] = WGHT_AVAR[i];
    if (v <= x1) return y0 + ((v - x0) / (x1 - x0)) * (y1 - y0);
  }
  return v;
}

/**
 * The outline the font would produce for these axes. The point structure is the same at every
 * setting, except across the FILL >= 0.99 swap.
 */
export function iconOutline(icon: IconData, options: OutlineOptions = {}): IconOutline {
  const a = resolveAxes(options, options.size);
  const glyph = glyphFor(icon, a.fill >= FILL_SWAP_THRESHOLD);
  // Normalized coordinates in fvar order, matching the tuple peaks.
  const coords = [
    normalizeAxis(a.fill, AXIS_RANGES.fill),
    normalizeAxis(a.grade, AXIS_RANGES.grade),
    normalizeAxis(a.opticalSize, AXIS_RANGES.opticalSize),
    avar(normalizeAxis(a.weight, AXIS_RANGES.weight)),
  ];
  const points = Float64Array.from(glyph.coords);
  for (const t of glyph.tuples) {
    // Every region in these fonts is (0, 1, 1) or (-1, -1, 0) per axis, so an axis contributes its
    // coordinate when it lies on the peak's side and zeroes the tuple otherwise.
    let s = 1;
    for (let i = 0; i < 4 && s !== 0; i++) {
      const peak = t.peaks[i];
      if (peak === 0) continue;
      const v = coords[i];
      s *= peak > 0 ? (v > 0 ? v : 0) : v < 0 ? -v : 0;
    }
    if (s === 0) continue;
    const d = t.deltas;
    for (let i = 0; i < points.length; i++) points[i] += s * d[i];
  }
  return { points, ends: glyph.ends, onCurve: glyph.onCurve };
}
