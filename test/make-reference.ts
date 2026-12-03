/**
 * Writes test/fixtures/reference.json, the ground truth for the runtime: outlines drawn by HarfBuzz
 * (harfbuzzjs) at various axis settings. None of this repo's code is involved, so the tests compare
 * against an independent implementation.
 *
 * Usage: node test/make-reference.ts [fonts-dir]     (needs `pnpm generate` first, for names.js)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as hb from 'harfbuzzjs';
import { contoursFromCommands, type Command, type Contour } from './outline-nodes.ts';

const ROOT = resolve(import.meta.dirname, '..');
const FONTS = resolve(process.argv[2] ?? join(ROOT, 'fonts'));
const FIXED = [
  'home',
  'delete',
  'favorite',
  'settings',
  'search',
  'account_circle',
  'check_circle',
  '10k',
  'progress_activity',
];
// wght 100..400..700 spans the six avar segments 100-200-300-400-500-600-700. The fill glyph swaps in
// at FILL >= 0.98999. Fixed icons get every setting; sampled icons a random subset.
const SETTINGS: Array<Record<string, number>> = [
  {},
  { wght: 100 },
  { wght: 150 },
  { wght: 200 },
  { wght: 250 },
  { wght: 350 },
  { wght: 450 },
  { wght: 550 },
  { wght: 600 },
  { wght: 650 },
  { wght: 700 },
  { FILL: 0.5 },
  { FILL: 0.98 },
  { FILL: 0.99 },
  { FILL: 0.995 },
  { FILL: 1 },
  { GRAD: -50 },
  { GRAD: -25 },
  { GRAD: 50 },
  { GRAD: 200 },
  { opsz: 20 },
  { opsz: 21 },
  { opsz: 22 },
  { opsz: 30 },
  { opsz: 40 },
  { opsz: 48 },
  { wght: 300, FILL: 0.3, GRAD: 100, opsz: 32 },
  { wght: 700, FILL: 1, GRAD: -25, opsz: 48 },
  { wght: 150, FILL: 0.99, GRAD: 50, opsz: 21 },
  { wght: 650, FILL: 0.98, GRAD: -50, opsz: 22 },
  { wght: 450, FILL: 0.995, GRAD: 200, opsz: 30 },
  { wght: 200, FILL: 0.7, GRAD: -25, opsz: 40 },
];
const SAMPLED_ICONS = 30;
const SAMPLED_SETTINGS = 8;
const TO_TS: Record<string, string> = { FILL: 'fill', wght: 'weight', GRAD: 'grade', opsz: 'opticalSize' };

interface NamesModule {
  names: readonly string[];
}

export interface ReferenceCase {
  name: string;
  axes: Record<string, number>;
  glyph: string;
  contours: Contour[];
}

/** Deterministic PRNG (mulberry32), so the random sample is reproducible. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sample<T>(items: T[], k: number, random: () => number): T[] {
  const a = items.slice();
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(random() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, k);
}

let commands: Command[] = [];
const draw = new hb.DrawFuncs();
draw.setMoveToFunc((x, y) => commands.push(['M', x, y]));
draw.setLineToFunc((x, y) => commands.push(['L', x, y]));
draw.setQuadraticToFunc((cx, cy, x, y) => commands.push(['Q', cx, cy, x, y]));
draw.setCubicToFunc(() => {
  throw new Error('unexpected cubic in a TrueType outline');
});
draw.setClosePathFunc(() => commands.push(['Z']));

const out: Record<string, ReferenceCase[]> = {};
const random = rng(42);
for (const style of ['outlined', 'rounded', 'sharp']) {
  const font = new hb.Font(new hb.Face(new hb.Blob(readFileSync(join(FONTS, `${style}.ttf`)))));
  const { names } = (await import(join(ROOT, 'packages', style, 'names.js'))) as NamesModule;
  const sampled = sample(
    names.filter((n) => !FIXED.includes(n)),
    SAMPLED_ICONS,
    random,
  );
  const plan = [
    ...FIXED.map((name) => [name, SETTINGS] as const),
    ...sampled.map((name) => [name, sample(SETTINGS, SAMPLED_SETTINGS, random)] as const),
  ];
  const cases: ReferenceCase[] = [];
  for (const [name, settings] of plan) {
    for (const loc of settings) {
      const full = { FILL: 0, GRAD: 0, opsz: 24, wght: 400, ...loc };
      font.setVariations(Object.entries(full).map(([tag, v]) => new hb.Variation(tag, v)));
      const buf = new hb.Buffer();
      buf.addText(name);
      buf.guessSegmentProperties();
      hb.shape(font, buf);
      const glyphs = buf.getGlyphInfos();
      if (glyphs.length !== 1)
        throw new Error(`${style}/${name}: shaped to ${glyphs.length} glyphs, expected one ligature`);
      commands = [];
      font.drawGlyph(glyphs[0].codepoint, draw);
      cases.push({
        name,
        axes: Object.fromEntries(Object.entries(loc).map(([k, v]) => [TO_TS[k], v])),
        glyph: font.glyphName(glyphs[0].codepoint),
        contours: contoursFromCommands(commands),
      });
    }
  }
  out[style] = cases;
  console.log(`${style}: ${cases.length} cases (HarfBuzz ${hb.versionString()})`);
}

mkdirSync(join(ROOT, 'test', 'fixtures'), { recursive: true });
writeFileSync(join(ROOT, 'test', 'fixtures', 'reference.json'), JSON.stringify(out));
