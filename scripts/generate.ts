/**
 * Reads the Material Symbols variable fonts and writes one ES module per icon into packages/<style>/:
 * the default outline plus its sparse gvar deltas, packed into a base64 blob that
 * @material-symbols-dynamic/core interpolates at render time.
 *
 * Usage: node scripts/generate.ts [fonts-dir]
 *
 * Also writes fonts/names.json, the committed list of icon names per style.
 *
 * Binary format (all integers LEB128 varints; "s" = zigzag-encoded signed):
 *   version            u8 = 1
 *   nContours          varint
 *   endPts             varint deltas (first = end0, then end[i]-end[i-1])
 *   onCurve flags      ceil(nPoints/8) bytes, LSB first
 *   coords             per point: s(dx), s(dy) relative to previous point
 *   nTuples            varint
 *   per tuple:
 *     region           u8, 2 bits per axis in fvar order FILL,GRAD,opsz,wght
 *                      (0 = axis not involved, 1 = peak +1, 2 = peak -1)
 *     nPts             varint, 0 = all points, else count of explicit points
 *     pointIdx         nPts varint deltas (only if nPts > 0)
 *     deltas           per referenced point: s(dx), s(dy)
 *   Untouched points in sparse tuples are inferred at runtime (IUP), like the font.
 *
 * The font reader covers only what these fonts use (simple glyf, cmap 12, post 2, GSUB ligatures,
 * gvar) and throws on anything else.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { AXIS_RANGES } from '../packages/core/src/axis-ranges.ts';
import { FILL_SWAP_THRESHOLD } from '../packages/core/src/fill-swap-threshold.ts';
import { WGHT_AVAR } from '../packages/core/src/wght-avar.ts';
import { inBatches } from './in-batches.ts';

const ROOT = resolve(import.meta.dirname, '..');
const STYLES = ['outlined', 'rounded', 'sharp'] as const;
const AXES = ['FILL', 'GRAD', 'opsz', 'wght'];
const FORMAT_VERSION = 1;
const WRITE_BATCH = 64;
const CORE_AXIS_KEYS: Record<string, keyof typeof AXIS_RANGES> = {
  FILL: 'fill',
  GRAD: 'grade',
  opsz: 'opticalSize',
  wght: 'weight',
};

// ---- Minimal TrueType reader ----------------------------------------------------------------

interface Glyph {
  coords: Int32Array; // x0, y0, x1, y1, ...
  ends: number[];
  flags: Uint8Array;
}

interface TableRecord {
  offset: number;
  length: number;
}

interface NameRecord {
  platform: number;
  encoding: number;
  lang: number;
  text: string;
}

/** Explicit start/end of a tuple's region, per axis; without it the region spans 0..peak. */
interface IntermediateRegion {
  start: number[];
  end: number[];
}

interface AxisRecord {
  tag: string;
  min: number;
  default: number;
  max: number;
}

/** Normalized [from, to] pairs of one axis' avar segment map. */
type AvarMap = Array<[number, number]>;

/** One FeatureVariations condition: the axis' normalized coordinate must lie in min..max. */
interface AxisCondition {
  axis: number;
  min: number;
  max: number;
}

interface TupleVariation {
  peaks: number[]; // per axis, F2Dot14 as float
  intermediate?: IntermediateRegion | undefined;
  deltas: Array<readonly [number, number] | null>; // per point incl. 4 phantom points
}

class Font {
  readonly view: DataView;
  readonly tables = new Map<string, TableRecord>();
  readonly numGlyphs: number;
  readonly glyphNames: string[];

  constructor(buf: Uint8Array) {
    this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const n = this.u16(4);
    for (let i = 0; i < n; i++) {
      const rec = 12 + i * 16;
      this.tables.set(this.tag(rec), { offset: this.u32(rec + 8), length: this.u32(rec + 12) });
    }
    this.numGlyphs = this.u16(this.table('maxp') + 4);
    this.glyphNames = this.readPostNames();
  }

  u8(o: number) {
    return this.view.getUint8(o);
  }
  u16(o: number) {
    return this.view.getUint16(o);
  }
  i16(o: number) {
    return this.view.getInt16(o);
  }
  u32(o: number) {
    return this.view.getUint32(o);
  }
  f2dot14(o: number) {
    return this.view.getInt16(o) / 16384;
  }
  tag(o: number) {
    return String.fromCharCode(this.u8(o), this.u8(o + 1), this.u8(o + 2), this.u8(o + 3));
  }

  table(tag: string): number {
    const t = this.tables.get(tag);
    if (!t) throw new Error(`missing table ${tag}`);
    return t.offset;
  }

  get unitsPerEm() {
    return this.u16(this.table('head') + 18);
  }

  fixed(o: number) {
    return this.view.getInt32(o) / 65536;
  }

  axes(): AxisRecord[] {
    const fvar = this.table('fvar');
    const axesOffset = this.u16(fvar + 4);
    const count = this.u16(fvar + 8);
    const size = this.u16(fvar + 10);
    return Array.from({ length: count }, (_, i) => {
      const o = fvar + axesOffset + i * size;
      return { tag: this.tag(o), min: this.fixed(o + 4), default: this.fixed(o + 8), max: this.fixed(o + 12) };
    });
  }

  /** avar segment maps, in fvar axis order. */
  avar(): AvarMap[] {
    const t = this.table('avar');
    if (this.u16(t) !== 1) throw new Error(`avar version ${this.u16(t)} is not supported`);
    const out: AvarMap[] = [];
    let p = t + 8;
    for (let a = this.u16(t + 6); a > 0; a--) {
      const map: AvarMap = [];
      for (let n = this.u16(p), k = 0; k < n; k++) map.push([this.f2dot14(p + 2 + k * 4), this.f2dot14(p + 4 + k * 4)]);
      out.push(map);
      p += 2 + map.length * 4;
    }
    return out;
  }

  /** The condition sets of GSUB FeatureVariations; a set holds when all its conditions do. */
  featureVariationConditions(): AxisCondition[][] {
    const gsub = this.table('GSUB');
    const offset = this.u16(gsub + 2) >= 1 ? this.u32(gsub + 10) : 0;
    if (!offset) return [];
    const fv = gsub + offset;
    return Array.from({ length: this.u32(fv + 4) }, (_, r) => {
      const set = fv + this.u32(fv + 8 + r * 8);
      return Array.from({ length: this.u16(set) }, (_, c) => {
        const cond = set + this.u32(set + 2 + c * 4);
        if (this.u16(cond) !== 1) throw new Error(`condition format ${this.u16(cond)} is not supported`);
        return { axis: this.u16(cond + 2), min: this.f2dot14(cond + 4), max: this.f2dot14(cond + 6) };
      });
    });
  }

  /** Like fontTools' getDebugName: English Windows name first, then Mac Roman, then anything. */
  name(id: number): string | undefined {
    const t = this.table('name');
    const count = this.u16(t + 2);
    const strings = t + this.u16(t + 4);
    const recs: NameRecord[] = [];
    for (let i = 0; i < count; i++) {
      const r = t + 6 + i * 12;
      if (this.u16(r + 6) !== id) continue;
      const platform = this.u16(r),
        encoding = this.u16(r + 2),
        lang = this.u16(r + 4);
      const len = this.u16(r + 8),
        off = strings + this.u16(r + 10);
      const bytes = new Uint8Array(this.view.buffer, this.view.byteOffset + off, len);
      let text: string;
      if (platform === 3 || platform === 0) {
        text = '';
        for (let k = 0; k + 1 < len; k += 2) text += String.fromCharCode((bytes[k] << 8) | bytes[k + 1]);
      } else {
        text = new TextDecoder('latin1').decode(bytes);
      }
      recs.push({ platform, encoding, lang, text });
    }
    return (
      recs.find((r) => r.platform === 3 && r.lang === 0x409) ??
      recs.find((r) => r.platform === 1 && r.encoding === 0 && r.lang === 0) ??
      recs.at(0)
    )?.text;
  }

  private readPostNames(): string[] {
    const post = this.table('post');
    if (this.u32(post) !== 0x00020000) throw new Error('only post format 2 is supported');
    const n = this.u16(post + 32);
    const indices = Array.from({ length: n }, (_, i) => this.u16(post + 34 + i * 2));
    const custom: string[] = [];
    let p = post + 34 + n * 2;
    const end = post + this.tables.get('post')!.length;
    while (p < end) {
      const len = this.u8(p);
      let s = '';
      for (let k = 1; k <= len; k++) s += String.fromCharCode(this.u8(p + k));
      custom.push(s);
      p += len + 1;
    }
    return indices.map((i) => (i < 258 ? MAC_GLYPH_NAMES[i] : custom[i - 258]));
  }

  /** Codepoint -> glyph id, from the format 12 (full Unicode) cmap subtable, ascending by codepoint. */
  cmap(): Map<number, number> {
    const t = this.table('cmap');
    const n = this.u16(t + 2);
    for (const [pid, eid] of [
      [3, 10],
      [0, 4],
    ]) {
      for (let i = 0; i < n; i++) {
        const r = t + 4 + i * 8;
        if (this.u16(r) !== pid || this.u16(r + 2) !== eid) continue;
        const sub = t + this.u32(r + 4);
        if (this.u16(sub) !== 12) continue;
        const out = new Map<number, number>();
        const groups = this.u32(sub + 12);
        for (let g = 0; g < groups; g++) {
          const o = sub + 16 + g * 12;
          const start = this.u32(o),
            end = this.u32(o + 4),
            gid = this.u32(o + 8);
          for (let cp = start; cp <= end; cp++) out.set(cp, gid + cp - start);
        }
        return out;
      }
    }
    throw new Error('no format 12 cmap subtable');
  }

  private coverage(o: number): number[] {
    const format = this.u16(o);
    const n = this.u16(o + 2);
    const out: number[] = [];
    if (format === 1) {
      for (let i = 0; i < n; i++) out.push(this.u16(o + 4 + i * 2));
    } else if (format === 2) {
      for (let i = 0; i < n; i++) {
        const r = o + 4 + i * 6;
        for (let g = this.u16(r); g <= this.u16(r + 2); g++) out.push(g);
      }
    } else throw new Error(`coverage format ${format}`);
    return out;
  }

  /** All GSUB ligatures as [component glyph ids, ligature glyph id], in table order. */
  ligatures(): Array<[number[], number]> {
    const gsub = this.table('GSUB');
    const lookupList = gsub + this.u16(gsub + 8);
    const out: Array<[number[], number]> = [];
    for (let l = 0; l < this.u16(lookupList); l++) {
      const lookup = lookupList + this.u16(lookupList + 2 + l * 2);
      let type = this.u16(lookup);
      for (let s = 0; s < this.u16(lookup + 4); s++) {
        let st = lookup + this.u16(lookup + 6 + s * 2);
        if (type === 7) {
          type = this.u16(st + 2);
          st += this.u32(st + 4);
        }
        if (type !== 4) continue;
        const firsts = this.coverage(st + this.u16(st + 2));
        firsts.forEach((first, i) => {
          const set = st + this.u16(st + 6 + i * 2);
          for (let k = 0; k < this.u16(set); k++) {
            const lig = set + this.u16(set + 2 + k * 2);
            const count = this.u16(lig + 2);
            const seq = [first];
            for (let c = 1; c < count; c++) seq.push(this.u16(lig + 4 + (c - 1) * 2));
            out.push([seq, this.u16(lig)]);
          }
        });
        type = this.u16(lookup); // reset for the next subtable of an extension lookup
      }
    }
    return out;
  }

  private glyphOffset(gid: number): [number, number] {
    const loca = this.table('loca');
    const long = this.i16(this.table('head') + 50) === 1;
    const at = (i: number) => (long ? this.u32(loca + i * 4) : this.u16(loca + i * 2) * 2);
    return [at(gid), at(gid + 1)];
  }

  glyph(gid: number): Glyph {
    const [start, end] = this.glyphOffset(gid);
    if (start === end) return { coords: new Int32Array(0), ends: [], flags: new Uint8Array(0) };
    let p = this.table('glyf') + start;
    const nContours = this.i16(p);
    if (nContours < 0) throw new Error(`composite glyph ${this.glyphNames[gid]} is not supported`);
    p += 10;
    const ends: number[] = [];
    for (let i = 0; i < nContours; i++, p += 2) ends.push(this.u16(p));
    const n = nContours ? ends[nContours - 1] + 1 : 0;
    p += 2 + this.u16(p); // skip instructions
    const flags = new Uint8Array(n);
    for (let i = 0; i < n;) {
      const f = this.u8(p++);
      flags[i++] = f;
      if (f & 0x08) for (let r = this.u8(p++); r > 0; r--) flags[i++] = f;
    }
    const coords = new Int32Array(n * 2);
    for (const [axis, short, same] of [
      [0, 0x02, 0x10],
      [1, 0x04, 0x20],
    ]) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        const f = flags[i];
        if (f & short) v += f & same ? this.u8(p++) : -this.u8(p++);
        else if (!(f & same)) {
          v += this.i16(p);
          p += 2;
        }
        coords[i * 2 + axis] = v;
      }
    }
    return { coords, ends, flags };
  }

  /** gvar tuple variations for a glyph with `nPoints` outline points (phantom points are appended). */
  variations(gid: number, nPoints: number): TupleVariation[] {
    const gvar = this.table('gvar');
    const axisCount = this.u16(gvar + 4);
    const sharedTuples = gvar + this.u32(gvar + 8);
    const longOffsets = this.u16(gvar + 14) & 1;
    const dataArray = gvar + this.u32(gvar + 16);
    const off = (i: number) => (longOffsets ? this.u32(gvar + 20 + i * 4) : this.u16(gvar + 20 + i * 2) * 2);
    const start = off(gid),
      stop = off(gid + 1);
    if (start === stop) return [];

    const base = dataArray + start;
    const countWord = this.u16(base);
    const tupleCount = countWord & 0x0fff;
    let data = base + this.u16(base + 2);
    const total = nPoints + 4;

    const readF2 = (o: number) => Array.from({ length: axisCount }, (_, a) => this.f2dot14(o + a * 2));
    const readPoints = (): number[] | null => {
      let count = this.u8(data++);
      if (count & 0x80) count = ((count & 0x7f) << 8) | this.u8(data++);
      if (count === 0) return null; // all points
      const pts: number[] = [];
      let last = 0;
      while (pts.length < count) {
        const ctl = this.u8(data++);
        const words = ctl & 0x80;
        for (let r = (ctl & 0x7f) + 1; r > 0 && pts.length < count; r--) {
          last += words ? this.u16(data) : this.u8(data);
          data += words ? 2 : 1;
          pts.push(last);
        }
      }
      return pts;
    };
    const readDeltas = (count: number): number[] => {
      const out: number[] = [];
      while (out.length < count) {
        const ctl = this.u8(data++);
        const run = (ctl & 0x3f) + 1;
        for (let r = 0; r < run; r++) {
          if (ctl & 0x80) out.push(0);
          else if (ctl & 0x40) {
            out.push(this.i16(data));
            data += 2;
          } else {
            out.push(this.view.getInt8(data));
            data += 1;
          }
        }
      }
      return out;
    };

    const shared = countWord & 0x8000 ? readPoints() : null;
    const out: TupleVariation[] = [];
    let h = base + 4;
    for (let t = 0; t < tupleCount; t++) {
      const size = this.u16(h);
      const index = this.u16(h + 2);
      h += 4;
      let peaks: number[];
      if (index & 0x8000) {
        peaks = readF2(h);
        h += axisCount * 2;
      } else peaks = readF2(sharedTuples + (index & 0x0fff) * axisCount * 2);
      let intermediate: IntermediateRegion | undefined;
      if (index & 0x4000) {
        intermediate = { start: readF2(h), end: readF2(h + axisCount * 2) };
        h += axisCount * 4;
      }
      const end = data + size;
      const pts = index & 0x2000 ? readPoints() : shared;
      const indices = pts ?? Array.from({ length: total }, (_, i) => i);
      const dx = readDeltas(indices.length);
      const dy = readDeltas(indices.length);
      const deltas: TupleVariation['deltas'] = Array.from({ length: total }, () => null);
      indices.forEach((pi, k) => {
        if (pi < total) deltas[pi] = [dx[k], dy[k]];
      });
      out.push({ peaks, intermediate, deltas });
      data = end;
    }
    return out;
  }
}

// ---- Encoding --------------------------------------------------------------------------------

class Bytes {
  private buf = new Uint8Array(1024);
  length = 0;
  push(b: number) {
    if (this.length === this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.length++] = b;
  }
  uvar(v: number) {
    if (v < 0) throw new Error(`negative varint ${v}`);
    for (;;) {
      const b = v % 128;
      v = Math.floor(v / 128);
      if (!v) {
        this.push(b);
        return;
      }
      this.push(b | 0x80);
    }
  }
  svar(v: number) {
    this.uvar(v < 0 ? -2 * v - 1 : 2 * v);
  }
  base64() {
    return Buffer.from(this.buf.buffer, 0, this.length).toString('base64');
  }
}

function regionByte(tv: TupleVariation): number {
  let code = 0;
  tv.peaks.forEach((peak, i) => {
    if (peak === 0) return;
    const start = tv.intermediate?.start[i] ?? Math.min(peak, 0);
    const end = tv.intermediate?.end[i] ?? Math.max(peak, 0);
    let c: number;
    if (start === 0 && peak === 1 && end === 1) c = 1;
    else if (start === -1 && peak === -1 && end === 0) c = 2;
    else throw new Error(`unsupported region ${AXES[i]}=(${start}, ${peak}, ${end})`);
    code |= c << (2 * i);
  });
  return code;
}

function encodeGlyph(font: Font, gid: number): string {
  const { coords, ends, flags } = font.glyph(gid);
  const n = flags.length;
  const out = new Bytes();
  out.push(FORMAT_VERSION);

  out.uvar(ends.length);
  ends.forEach((e, i) => out.uvar(i === 0 ? e : e - ends[i - 1]));

  const bits = new Uint8Array((n + 7) >> 3);
  flags.forEach((f, i) => {
    if (f & 1) bits[i >> 3] |= 1 << (i & 7);
  });
  bits.forEach((b) => out.push(b));

  let px = 0,
    py = 0;
  for (let i = 0; i < n; i++) {
    const x = coords[i * 2],
      y = coords[i * 2 + 1];
    out.svar(x - px);
    out.svar(y - py);
    px = x;
    py = y;
  }

  // Phantom points are dropped (the advance never varies here). A tuple that moved only phantom
  // points has nothing left; it must be skipped, since a point count of 0 means "all points".
  const tuples = font
    .variations(gid, n)
    .map((tv) => {
      const deltas = tv.deltas.slice(0, n);
      const idx: number[] = [];
      deltas.forEach((d, i) => {
        if (d) idx.push(i);
      });
      return { tv, deltas, idx };
    })
    .filter(({ idx }) => idx.length > 0);
  out.uvar(tuples.length);
  for (const { tv, deltas, idx } of tuples) {
    out.push(regionByte(tv));
    if (idx.length === n) out.uvar(0);
    else {
      out.uvar(idx.length);
      idx.forEach((i, k) => out.uvar(k === 0 ? i : i - idx[k - 1]));
    }
    for (const i of idx) {
      out.svar(deltas[i]![0]);
      out.svar(deltas[i]![1]);
    }
  }
  return out.base64();
}

/**
 * Icon name -> glyph id. Names are the text typed into the font: the ligature input
 * sequences in GSUB, mapped back to characters via cmap (e.g. "10k" -> glyph "_10k").
 */
function iconNames(font: Font): Map<string, number> {
  const rev = new Map<number, string>();
  for (const [cp, gid] of font.cmap()) rev.set(gid, String.fromCodePoint(cp));
  const found = new Map<string, number>();
  for (const [seq, lig] of font.ligatures()) {
    if (lig >= font.numGlyphs || font.glyphNames[lig].endsWith('.fill') || seq.some((g) => !rev.has(g))) continue;
    const name = seq.map((g) => rev.get(g)).join('');
    if (/^[a-z0-9_]+$/.test(name) && !found.has(name)) found.set(name, lig);
  }
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** 'home' -> 'Home', '3d_rotation' -> 'Icon3dRotation' (PascalCase sidesteps reserved words like 'delete'). */
function exportName(name: string): string {
  const pascal = name
    .split(/[_-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join('');
  return /^[0-9]/.test(pascal) ? `Icon${pascal}` : pascal;
}

const json = (v: unknown) => JSON.stringify(v);

/** Default export of a generated icon module (matches IconData in @material-symbols-dynamic/core). */
interface IconModule {
  name: string;
  style: string;
  data: string;
  fill?: string;
}

interface OutputFile {
  path: string;
  text: string;
}

/** Fails if the font's fvar, avar or FeatureVariations no longer match what core hardcodes. */
function checkCoreConstants(font: Font): void {
  const fail = (what: string, actual: unknown, ours: unknown) => {
    throw new Error(`font ${what} ${json(actual)} differs from core's ${json(ours)}; update packages/core/src`);
  };
  const axes = font.axes();
  if (axes.map((a) => a.tag).join() !== AXES.join())
    throw new Error(`unexpected axes ${axes.map((a) => a.tag).join()}`);
  for (const { tag, ...range } of axes) {
    const ours = AXIS_RANGES[CORE_AXIS_KEYS[tag]];
    if (range.min !== ours.min || range.default !== ours.default || range.max !== ours.max)
      fail(`${tag} range`, range, ours);
  }

  const avar = font.avar();
  avar.forEach((map, i) => {
    if (AXES[i] === 'wght') {
      if (json(map) !== json(WGHT_AVAR)) fail('wght avar', map, WGHT_AVAR);
    } else if (map.some(([from, to]) => from !== to)) fail(`${AXES[i]} avar`, map, 'identity');
  });

  // Normalized FILL equals its user value (range 0..1, default 0). Coordinates are 2.14 fixed point.
  const sets = font.featureVariationConditions();
  const threshold = Math.round(FILL_SWAP_THRESHOLD * 16384) / 16384;
  for (const set of sets) {
    const [c] = set;
    if (set.length !== 1 || AXES[c.axis] !== 'FILL' || c.max !== 1 || c.min !== threshold)
      fail('FeatureVariations condition set', set, { axis: 'FILL', min: FILL_SWAP_THRESHOLD, max: 1 });
  }
  if (sets.length === 0) fail('FeatureVariations', [], { FILL: FILL_SWAP_THRESHOLD });
}

function generate(style: string, fontsDir: string): Promise<string[]> {
  return readFile(join(fontsDir, `${style}.ttf`)).then((buf) => emit(style, new Font(buf)));
}

function emit(style: string, font: Font): Promise<string[]> {
  checkCoreConstants(font);
  if (font.unitsPerEm !== 960) throw new Error(`unexpected unitsPerEm ${font.unitsPerEm}`);

  const pkg = join(ROOT, 'packages', style);
  const iconsDir = join(pkg, 'icons');
  const files: OutputFile[] = [];

  const gidByName = new Map(font.glyphNames.map((n, i) => [n, i]));
  const nameToGlyph = iconNames(font);
  const names = [...nameToGlyph.keys()];

  // One module per glyph, named after its canonical name; aliases re-export it.
  const byGlyph = new Map<number, string[]>();
  for (const [n, g] of nameToGlyph) {
    if (!byGlyph.has(g)) byGlyph.set(g, []);
    byGlyph.get(g)!.push(n);
  }

  let total = 0;
  for (const [gid, ns] of byGlyph) {
    const glyphName = font.glyphNames[gid];
    const stripped = glyphName.replace(/^_+/, '');
    const name = ns.includes(stripped) ? stripped : ns[0];
    const obj: IconModule = {
      name,
      style,
      data: encodeGlyph(font, gid),
    };
    const fillGid = gidByName.get(`${glyphName}.fill`);
    if (fillGid !== undefined) obj.fill = encodeGlyph(font, fillGid);
    const body = `export default /* @__PURE__ */ Object.freeze(${json(obj)});\n`;
    files.push({ path: join(iconsDir, `${name}.js`), text: body });
    total += body.length;
    for (const alias of ns) {
      if (alias !== name)
        files.push({ path: join(iconsDir, `${alias}.js`), text: `export { default } from './${name}.js';\n` });
    }
  }
  // Per-name declarations, so a subpath import of an unknown name fails to typecheck.
  for (const n of names)
    files.push({ path: join(iconsDir, `${n}.d.ts`), text: "export { default } from '../icon.js';\n" });

  const seen = new Map<string, string>();
  const exports: Array<[string, string]> = [];
  for (const n of names) {
    const ex = exportName(n);
    if (seen.has(ex)) throw new Error(`export name collision: ${n} vs ${seen.get(ex)}`);
    seen.set(ex, n);
    exports.push([ex, n]);
  }

  const write = (file: string, text: string) => files.push({ path: join(pkg, file), text });
  write('index.js', exports.map(([ex, n]) => `export { default as ${ex} } from './icons/${n}.js';\n`).join(''));
  write(
    'index.d.ts',
    "import type { IconData } from './types.js';\nexport type { IconData };\n" +
      exports.map(([ex]) => `export declare const ${ex}: IconData;\n`).join(''),
  );
  write('names.js', `export const names = /* @__PURE__ */ Object.freeze(${json(names)});\n`);
  write(
    'names.d.ts',
    'export type IconName =\n' +
      names.map((n) => `  | ${json(n)}`).join('\n') +
      ';\n' +
      'export declare const names: readonly IconName[];\n',
  );
  write(
    'types.d.ts',
    '/** Mutually assignable with IconData in @material-symbols-dynamic/core (see test/types/icon-data.ts). */\n' +
      "export interface IconData {\n  readonly name: string;\n  readonly style: 'outlined' | 'rounded' | 'sharp' | (string & {});\n" +
      '  readonly data: string;\n  readonly fill?: string | undefined;\n}\n',
  );
  write(
    'icon.d.ts',
    "import type { IconData } from './types.js';\ndeclare const icon: IconData;\nexport default icon;\n",
  );
  write(
    'dynamic.js',
    "import { names } from './names.js';\n\n" +
      'const known = new Set(names);\n\n' +
      '/** True if `name` is an icon in this style. */\n' +
      'export const isIconName = (name) => known.has(name);\n\n' +
      '/** Lazily load one icon by name (each icon becomes its own small chunk in Vite/webpack/Rollup). */\n' +
      'export function loadIcon(name) {\n' +
      `  if (!known.has(name)) return Promise.reject(new Error(\`Unknown Material Symbol "\${name}" (${style})\`));\n` +
      '  return import(`./icons/${name}.js`).then((m) => m.default);\n' +
      '}\n',
  );
  write(
    'dynamic.d.ts',
    "import type { IconData } from './types.js';\nimport type { IconName } from './names.js';\n" +
      'export declare function isIconName(name: string): name is IconName;\n' +
      'export declare function loadIcon(name: IconName | (string & {})): Promise<IconData>;\n',
  );
  const meta = {
    style,
    fontVersion: font.name(5) ?? 'unknown',
    icons: byGlyph.size,
    names: names.length,
    formatVersion: FORMAT_VERSION,
  };
  write('meta.json', JSON.stringify(meta, null, 2) + '\n');

  // Start from an empty icons/ so icons (and aliases) dropped upstream disappear from the package too.
  return rm(iconsDir, { recursive: true, force: true })
    .then(() => mkdir(iconsDir, { recursive: true }))
    .then(() => inBatches(files, WRITE_BATCH, (f) => writeFile(f.path, f.text)))
    .then(() => {
      console.log(
        `${style}: ${byGlyph.size} icons + ${names.length - byGlyph.size} aliases, ` +
          `${(total / 1e6).toFixed(1)} MB of modules, font ${meta.fontVersion}`,
      );
      return names;
    });
}

// Standard Macintosh glyph order, referenced by post format 2 indices < 258.
const MAC_GLYPH_NAMES = (
  '.notdef .null nonmarkingreturn space exclam quotedbl numbersign dollar percent ampersand quotesingle ' +
  'parenleft parenright asterisk plus comma hyphen period slash zero one two three four five six seven eight ' +
  'nine colon semicolon less equal greater question at A B C D E F G H I J K L M N O P Q R S T U V W X Y Z ' +
  'bracketleft backslash bracketright asciicircum underscore grave a b c d e f g h i j k l m n o p q r s t u ' +
  'v w x y z braceleft bar braceright asciitilde Adieresis Aring Ccedilla Eacute Ntilde Odieresis Udieresis ' +
  'aacute agrave acircumflex adieresis atilde aring ccedilla eacute egrave ecircumflex edieresis iacute igrave ' +
  'icircumflex idieresis ntilde oacute ograve ocircumflex odieresis otilde uacute ugrave ucircumflex udieresis ' +
  'dagger degree cent sterling section bullet paragraph germandbls registered copyright trademark acute ' +
  'dieresis notequal AE Oslash infinity plusminus lessequal greaterequal yen mu partialdiff summation product ' +
  'pi integral ordfeminine ordmasculine Omega ae oslash questiondown exclamdown logicalnot radical florin ' +
  'approxequal Delta guillemotleft guillemotright ellipsis nonbreakingspace Agrave Atilde Otilde OE oe endash ' +
  'emdash quotedblleft quotedblright quoteleft quoteright divide lozenge ydieresis Ydieresis fraction currency ' +
  'guilsinglleft guilsinglright fi fl daggerdbl periodcentered quotesinglbase quotedblbase perthousand ' +
  'Acircumflex Ecircumflex Aacute Edieresis Egrave Iacute Icircumflex Idieresis Igrave Oacute Ocircumflex ' +
  'apple Ograve Uacute Ucircumflex Ugrave dotlessi circumflex tilde macron breve dotaccent ring cedilla ' +
  'hungarumlaut ogonek caron Lslash lslash Scaron scaron Zcaron zcaron brokenbar Eth eth Yacute yacute Thorn ' +
  'thorn minus multiply onesuperior twosuperior threesuperior onehalf onequarter threequarters franc Gbreve ' +
  'gbreve Idotaccent Scedilla scedilla Cacute cacute Ccaron ccaron dcroat'
).split(' ');

const fontsDir = resolve(process.argv[2] ?? join(ROOT, 'fonts'));

inBatches(STYLES, 1, (s) => generate(s, fontsDir)) // one style at a time: bounded memory, ordered log
  .then((perStyle) => Object.fromEntries(STYLES.map((s, i) => [s, perStyle[i].toSorted()])))
  // Committed so an upstream update shows up as a diff; scripts/diff-names.ts flags removed icons.
  .then((manifest) => writeFile(join(ROOT, 'fonts', 'names.json'), JSON.stringify(manifest, null, 1) + '\n'))
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
