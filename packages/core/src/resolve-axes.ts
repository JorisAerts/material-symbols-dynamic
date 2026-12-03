import { AXIS_RANGES } from './axis-ranges.js';
import { clamp } from './clamp.js';
import { sizeInPx } from './size-in-px.js';
import type { AxisRange, ResolvedAxes, SymbolAxes, SymbolSize } from './types.js';

// The types say number; numeric strings (un-bound HTML and template attributes) are parsed anyway.
function num(v: unknown, range: AxisRange, fallback = range.default): number {
  const n = typeof v === 'string' ? Number.parseFloat(v) : v;
  return clamp(typeof n === 'number' && Number.isFinite(n) ? n : fallback, range.min, range.max);
}

/** Clamp and default the axes. `size` (px) drives optical size when none is given. */
export function resolveAxes(axes: SymbolAxes = {}, size?: SymbolSize): ResolvedAxes {
  const { fill } = axes;
  return {
    fill: num(typeof fill === 'boolean' ? Number(fill) : fill, AXIS_RANGES.fill),
    weight: num(axes.weight, AXIS_RANGES.weight),
    grade: num(axes.grade, AXIS_RANGES.grade),
    opticalSize: num(axes.opticalSize, AXIS_RANGES.opticalSize, sizeInPx(size)),
  };
}
