import { clamp } from './clamp.js';
import { iconOutline } from './icon-outline.js';
import type { IconData, PathOptions } from './types.js';

type ContourPoint = [x: number, y: number, onCurve: boolean];

function fmt(n: number, factor: number): string {
  const r = Math.round(n * factor) / factor;
  return Object.is(r, -0) ? '0' : String(r);
}

/** SVG path data, for viewBox "0 -960 960 960" (or "0 0 N N" with `options.viewBox`). */
export function iconPath(icon: IconData, options: PathOptions = {}): string {
  const { points, ends, onCurve } = iconOutline(icon, options);
  const box = options.viewBox;
  const scaled = box !== undefined && Number.isFinite(box) && box > 0;
  // Typed as a number; a numeric string (an un-bound template attribute) is parsed, like the axes.
  const raw: unknown = options.precision;
  const precision = typeof raw === 'string' ? Number.parseFloat(raw) : raw;
  const decimals =
    typeof precision === 'number' && Number.isFinite(precision) ? clamp(Math.round(precision), 0, 6) : scaled ? 2 : 1;
  const factor = 10 ** decimals;
  const scale = scaled ? box / 960 : 1;
  const dy = scaled ? 960 : 0;
  const xy = (x: number, y: number) => `${fmt(x * scale, factor)} ${fmt((dy - y) * scale, factor)}`; // font y-up -> SVG y-down

  let d = '';
  let start = 0;
  for (const end of ends) {
    let pts: ContourPoint[] = [];
    for (let i = start; i <= end; i++) pts.push([points[2 * i], points[2 * i + 1], onCurve[i] === 1]);
    start = end + 1;
    if (pts.length === 0) continue;

    // Start on an on-curve point, inserting the implied one if the contour has none.
    let k0 = pts.findIndex((p) => p[2]);
    if (k0 < 0) {
      const [a, b] = [pts[0], pts[1 % pts.length]];
      pts.splice(1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true]);
      k0 = 1;
    }
    pts = pts.slice(k0).concat(pts.slice(0, k0));

    const at = pts.map((p) => xy(p[0], p[1]));
    const first = at[0];
    if (!options.keepEmpty && at.every((s) => s === first)) continue; // collapsed to a point

    d += `M${first}`;
    let ctrl = -1;
    for (let n = 1; n <= pts.length; n++) {
      const i = n % pts.length;
      const p = pts[i];
      if (p[2]) {
        if (ctrl >= 0) d += `Q${at[ctrl]} ${at[i]}`;
        else if (n < pts.length) d += `L${at[i]}`;
        ctrl = -1;
      } else {
        if (ctrl >= 0) d += `Q${at[ctrl]} ${xy((pts[ctrl][0] + p[0]) / 2, (pts[ctrl][1] + p[1]) / 2)}`;
        ctrl = i;
      }
    }
    d += 'Z';
  }
  return d;
}
