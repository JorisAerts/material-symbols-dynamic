// Decodes the icon blobs written by scripts/generate.ts, expanding sparse deltas once (IUP, as in gvar).

import { FORMAT_VERSION } from './format-version.js';
import type { DecodedGlyph, VariationTuple } from './types.js';

const AXIS_COUNT = 4; // FILL, GRAD, opsz, wght (font fvar order)

// Global in every supported runtime (browsers, Node 16+); core's lib has no DOM types.
declare const atob: (data: string) => string;

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class Reader {
  pos = 0;
  constructor(private readonly buf: Uint8Array) {}
  u8(): number {
    if (this.pos >= this.buf.length) throw new Error('Corrupt icon data (unexpected end)');
    return this.buf[this.pos++];
  }
  uvar(): number {
    let result = 0,
      shift = 0,
      b: number;
    do {
      b = this.u8();
      result += (b & 0x7f) * 2 ** shift;
      shift += 7;
    } while (b & 0x80);
    return result;
  }
  svar(): number {
    const u = this.uvar();
    return u % 2 === 0 ? u / 2 : -(u + 1) / 2;
  }
}

/** Infer deltas for points a sparse tuple left untouched (IUP, one coordinate axis). */
function iupContour(deltas: Float64Array, touched: Uint8Array, coords: Int32Array, start: number, end: number): void {
  const ref: number[] = [];
  for (let i = start; i <= end; i++) if (touched[i]) ref.push(i);
  // None or all touched: nothing to infer.
  if (ref.length === 0) return;
  if (ref.length === end - start + 1) return;
  // A single touched point shifts the whole contour by its delta.
  if (ref.length === 1) {
    const r = ref[0];
    for (let i = start; i <= end; i++) {
      deltas[2 * i] = deltas[2 * r];
      deltas[2 * i + 1] = deltas[2 * r + 1];
    }
    return;
  }
  const n = end - start + 1;
  for (let k = 0; k < ref.length; k++) {
    const i1 = ref[k],
      i2 = ref[(k + 1) % ref.length];
    // The untouched points between i1 and i2, wrapping around the contour.
    for (let p = start + ((i1 - start + 1) % n); p !== i2; p = start + ((p - start + 1) % n)) {
      for (let c = 0; c < 2; c++) {
        let x1 = coords[2 * i1 + c],
          x2 = coords[2 * i2 + c];
        let d1 = deltas[2 * i1 + c],
          d2 = deltas[2 * i2 + c];
        const x = coords[2 * p + c];
        if (x1 > x2) {
          [x1, x2] = [x2, x1];
          [d1, d2] = [d2, d1];
        }
        let d: number;
        if (x1 === x2) d = d1 === d2 ? d1 : 0;
        else if (x <= x1) d = d1;
        else if (x >= x2) d = d2;
        else d = d1 + ((x - x1) / (x2 - x1)) * (d2 - d1);
        deltas[2 * p + c] = d;
      }
    }
  }
}

/** Decodes an icon blob (`IconData.data` or `IconData.fill`). */
export function decodeGlyph(b64: string): DecodedGlyph {
  const r = new Reader(base64ToBytes(b64));
  const version = r.u8();
  if (version !== FORMAT_VERSION) {
    throw new Error(`Unsupported icon data format v${version}; update @material-symbols-dynamic/core`);
  }

  const nContours = r.uvar();
  const ends = new Uint32Array(nContours);
  for (let i = 0; i < nContours; i++) ends[i] = i === 0 ? r.uvar() : ends[i - 1] + r.uvar();
  const n = nContours ? ends[nContours - 1] + 1 : 0;

  const onCurve = new Uint8Array(n);
  for (let i = 0; i < n; i += 8) {
    const b = r.u8();
    for (let j = 0; j < 8 && i + j < n; j++) onCurve[i + j] = (b >> j) & 1;
  }

  const coords = new Int32Array(2 * n);
  let x = 0,
    y = 0;
  for (let i = 0; i < n; i++) {
    x += r.svar();
    y += r.svar();
    coords[2 * i] = x;
    coords[2 * i + 1] = y;
  }

  const nTuples = r.uvar();
  const tuples: VariationTuple[] = [];
  for (let t = 0; t < nTuples; t++) {
    // Two bits per axis: 1 = peak at +1, 2 = peak at -1, 0 = axis not involved.
    const region = r.u8();
    const peaks = new Int8Array(AXIS_COUNT);
    for (let a = 0; a < AXIS_COUNT; a++) {
      const code = (region >> (2 * a)) & 3;
      peaks[a] = code === 1 ? 1 : code === 2 ? -1 : 0;
    }
    const deltas = new Float64Array(2 * n);
    const count = r.uvar();
    // Count 0: explicit deltas for every point.
    if (count === 0) {
      for (let i = 0; i < 2 * n; i++) deltas[i] = r.svar();
    } else {
      const idx: number[] = [];
      for (let k = 0; k < count; k++) idx.push(k === 0 ? r.uvar() : idx[k - 1] + r.uvar());
      const touched = new Uint8Array(n);
      for (const i of idx) {
        touched[i] = 1;
        deltas[2 * i] = r.svar();
        deltas[2 * i + 1] = r.svar();
      }
      let start = 0;
      for (let c = 0; c < nContours; c++) {
        iupContour(deltas, touched, coords, start, ends[c]);
        start = ends[c] + 1;
      }
    }
    tuples.push({ peaks, deltas });
  }
  return { coords, ends, onCurve, tuples };
}
