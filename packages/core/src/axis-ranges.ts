import type { AxisRange, ResolvedAxes } from './types.js';

/** The fonts' range and default for every axis. */
export const AXIS_RANGES = {
  fill: { min: 0, default: 0, max: 1 },
  grade: { min: -50, default: 0, max: 200 },
  opticalSize: { min: 20, default: 24, max: 48 },
  weight: { min: 100, default: 400, max: 700 },
} as const satisfies Record<keyof ResolvedAxes, AxisRange>;
