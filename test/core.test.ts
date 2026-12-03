import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AXIS_RANGES,
  iconDataUri,
  iconOutline,
  iconPath,
  iconSvg,
  type IconData,
  type SvgOptions,
  type SymbolAxes,
} from '../packages/core/src/index.ts';
import { resolveAxes } from '../packages/core/src/resolve-axes.ts';
import { sizeInPx } from '../packages/core/src/size-in-px.ts';
import { loadIcon, isIconName } from '../packages/outlined/dynamic.js';
import { names } from '../packages/outlined/names.js';
import * as Outlined from '../packages/outlined/index.js';

import { commandsFromSvgPath, contoursFromCommands, maxContourDistance, type Contour } from './outline-nodes.ts';

interface Case {
  name: string;
  axes: SymbolAxes;
  glyph: string;
  contours: Contour[];
}

interface PackageMeta {
  names: number;
  icons: number;
}
const reference = JSON.parse(readFileSync(new URL('./fixtures/reference.json', import.meta.url), 'utf8')) as Record<
  string,
  Case[]
>;

interface IconModule {
  default: IconData;
}

const load = async (style: string, name: string) =>
  ((await import(`../packages/${style}/icons/${name}.js`)) as IconModule).default;

describe('matches the font engine (HarfBuzz reference)', () => {
  for (const [style, cases] of Object.entries(reference)) {
    it(`${style}: ${cases.length} icon/axis combinations`, async () => {
      let worst = 0;
      for (const c of cases) {
        const icon = await load(style, c.name);
        const label = `${c.name} ${JSON.stringify(c.axes)}`;
        // HarfBuzz picked c.glyph through GSUB FeatureVariations; swapping at another FILL changes the structure.
        const ours = contoursFromCommands(
          commandsFromSvgPath(iconPath(icon, { ...c.axes, precision: 3, keepEmpty: true })),
        );
        const d = maxContourDistance(c.contours, ours);
        expect(d, `${label} outline structure (glyph ${c.glyph})`).not.toBe(Infinity);
        worst = Math.max(worst, d);
      }
      // In font units (1/960 em). HarfBuzz rounds normalized axis coordinates to 2.14 fixed point, as
      // real rasterizers do, which accounts for differences of up to about 0.01.
      expect(worst).toBeLessThan(0.02);
    });
  }

  it('covers the fill-glyph swap on both sides of the threshold', () => {
    const glyphsAt = (fill: number) =>
      Object.values(reference)
        .flat()
        .filter((c) => c.axes.fill === fill)
        .map((c) => c.glyph.endsWith('.fill'));
    expect(glyphsAt(0.98)).not.toContain(true);
    expect(glyphsAt(0.99)).toContain(true);
    expect(glyphsAt(0.995)).toContain(true);
  });
});

describe('rendering', () => {
  it('produces a well-formed path for every outlined icon at extreme settings', async () => {
    const settings: SymbolAxes[] = [
      {},
      { weight: 100, opticalSize: 20 },
      { weight: 700, fill: 1, grade: 200, opticalSize: 48 },
      { fill: 0.5 },
    ];
    for (const name of names) {
      const icon = await load('outlined', name);
      for (const s of settings) {
        const d = iconPath(icon, s);
        if (!/^M[-\d. LQZM]+$/.test(d) || d.includes('NaN')) throw new Error(`bad path for ${name}: ${d.slice(0, 80)}`);
      }
    }
  });

  it('builds standalone SVG markup', () => {
    const svg = iconSvg(Outlined.Home, {
      size: 32,
      color: '#c00',
      title: 'Home & <garden>',
      attrs: { class: 'x', 'data-a': 1 },
    });
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="32" height="32" viewBox="0 -960 960 960" fill="#c00" role="img" class="x" data-a="1"><title>Home &amp; &lt;garden&gt;<\/title><path d="M[^"]+"\/><\/svg>$/,
    );
    expect(iconSvg(Outlined.Home)).toContain('aria-hidden="true"');
    expect(iconDataUri(Outlined.Home)).toMatch(/^data:image\/svg\+xml,%3Csvg/);
  });

  it('auto optical size follows numeric size, like font-optical-sizing: auto', () => {
    expect(resolveAxes({}, 40).opticalSize).toBe(40);
    expect(resolveAxes({}, 12).opticalSize).toBe(20);
    expect(resolveAxes({}, '2rem').opticalSize).toBe(24);
    expect(resolveAxes({ opticalSize: 30 }, 48).opticalSize).toBe(30);
    expect(iconPath(Outlined.Home, { size: 48 })).toBe(iconPath(Outlined.Home, { opticalSize: 48 }));
  });

  it('clamps out-of-range axes and accepts booleans/strings', () => {
    expect(resolveAxes({ weight: 9999, grade: -1e3, fill: true })).toEqual({
      fill: 1,
      weight: 700,
      grade: -50,
      opticalSize: 24,
    });
    expect(resolveAxes({ weight: '300' as unknown as number }).weight).toBe(300);
    expect(iconPath(Outlined.Home, { weight: 9999 })).toBe(iconPath(Outlined.Home, { weight: 700 }));
  });

  it('scales the path to a 0 0 24 24 viewBox, like @mdi/js', () => {
    const axes: SymbolAxes = { weight: 300, fill: 1 };
    const font = commandsFromSvgPath(iconPath(Outlined.Home, { ...axes, precision: 4 }));
    const small = commandsFromSvgPath(iconPath(Outlined.Home, { ...axes, viewBox: 24, precision: 4 }));
    expect(small.map((c) => c[0])).toEqual(font.map((c) => c[0]));
    small.forEach((c, i) => {
      const f = font[i];
      for (let j = 1; j < c.length; j += 2) {
        expect(c[j] as number).toBeCloseTo((f[j] as number) / 40, 3);
        // The parser flips y back to font y-up, so the +960 shift shows up as -960.
        expect(c[j + 1] as number).toBeCloseTo(((f[j + 1] as number) - 960) / 40, 3);
      }
    });
    // Default precision is 2 decimals, and every point lies inside the 24×24 box.
    const d = iconPath(Outlined.Home, { viewBox: 24 });
    expect(d).not.toMatch(/\.\d{3}/);
    for (const n of d.match(/-?[\d.]+/g)!.map(Number)) expect(n >= 0 && n <= 24).toBe(true);
  });

  it('drops contours that collapse to a single point unless keepEmpty is set', async () => {
    const alarm = await load('outlined', 'alarm');
    const contours = (d: string) => d.split('Z').filter(Boolean);
    const collapsed = (c: string) => new Set(c.match(/-?[\d.]+ -?[\d.]+/g)).size === 1;
    for (const axes of [{}, { weight: 131, grade: 126, viewBox: 24 }] as const) {
      const kept = contours(iconPath(alarm, { ...axes, keepEmpty: true }));
      const dropped = contours(iconPath(alarm, axes));
      expect(kept.some(collapsed)).toBe(true);
      expect(dropped.some(collapsed)).toBe(false);
      expect(dropped).toEqual(kept.filter((c) => !collapsed(c)));
    }
    // With keepEmpty the command structure is the same at every setting (for the non-fill glyph), so `d`
    // can be animated.
    const shape = (d: string) => d.replaceAll(/[-\d. ]+/g, '');
    expect(shape(iconPath(alarm, { weight: 100, keepEmpty: true }))).toBe(
      shape(iconPath(alarm, { weight: 700, keepEmpty: true })),
    );
  });

  it('swaps to the dedicated fill glyph at FILL >= 0.99', () => {
    expect(Outlined.Delete.fill).toBeTruthy();
    const ends = (fill: number) => [...iconOutline(Outlined.Delete, { fill }).ends];
    expect(ends(0.98)).not.toEqual(ends(1));
    // The font's condition is FILL >= 0.98999: just below it keeps the base glyph, 0.99 swaps.
    expect(ends(0.989)).toEqual(ends(0));
    expect(ends(0.99)).toEqual(ends(1));
    // Engines round FILL to 2.14 fixed point before comparing (measured with HarfBuzz).
    expect(ends(0.98995)).toEqual(ends(0));
    expect(ends(0.98996)).toEqual(ends(1));
  });

  it('iconOutline takes the size in its options, like iconPath', () => {
    expect([...iconOutline(Outlined.Home, { size: 48 }).points]).toEqual([
      ...iconOutline(Outlined.Home, { opticalSize: 48 }).points,
    ]);
  });

  it('exports the axis ranges it clamps to', () => {
    for (const axis of ['fill', 'weight', 'grade', 'opticalSize'] as const) {
      const { min, max, default: fallback } = AXIS_RANGES[axis];
      expect(resolveAxes({ [axis]: -1e6 })[axis]).toBe(min);
      expect(resolveAxes({ [axis]: 1e6 })[axis]).toBe(max);
      expect(resolveAxes()[axis]).toBe(fallback);
    }
  });

  it('throws a descriptive error for a missing or malformed icon', () => {
    const invalid = [undefined, null, 'home', { name: 'home' }] as unknown as IconData[];
    for (const icon of invalid) {
      expect(() => iconPath(icon)).toThrow(/Expected icon data from @material-symbols-dynamic/);
    }
  });

  it('iconSvg falls back to 24 for an unusable size', () => {
    for (const size of [Number.NaN, Infinity, -1, '', '  ']) {
      expect(iconSvg(Outlined.Home, { size })).toContain(' width="24" height="24" ');
    }
    expect(iconSvg(Outlined.Home, { size: '2em' })).toContain(' width="2em" height="2em" ');
  });

  it('iconSvg keeps its own xmlns and viewBox, also against untyped options', () => {
    const untyped = { viewBox: 24, attrs: { xmlns: 'x', viewBox: '0 0 24 24', width: '1em' } } as SvgOptions;
    const svg = iconSvg(Outlined.Home, untyped);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('viewBox="0 -960 960 960"');
    expect(svg).toContain('width="1em"');
    expect(svg).toContain(`d="${iconPath(Outlined.Home)}"`);
  });

  it('iconSvg is hidden from assistive technology only when nothing names it', () => {
    const labelled = iconSvg(Outlined.Home, { attrs: { 'aria-label': 'Home' } });
    expect(labelled).toContain('role="img"');
    expect(labelled).not.toContain('aria-hidden');
    const withRole = iconSvg(Outlined.Home, { attrs: { role: 'presentation' } });
    expect(withRole).toContain('role="presentation"');
    expect(withRole).not.toContain('aria-hidden');
    expect(iconSvg(Outlined.Home, { title: 'Home', attrs: { role: 'button' } })).toContain('role="button"');
  });

  it('treats numeric size strings ("32", "32px") as px, like numbers', () => {
    const at32 = iconPath(Outlined.Home, { size: 32 });
    expect(iconPath(Outlined.Home, { size: '32' })).toBe(at32);
    expect(iconPath(Outlined.Home, { size: ' 32px ' })).toBe(at32);
    expect(iconPath(Outlined.Home, { size: '2em' })).toBe(iconPath(Outlined.Home, { size: 24 }));
    expect(sizeInPx('40.5px')).toBe(40.5);
    expect(sizeInPx('100%')).toBeUndefined();
    expect(sizeInPx(Number.NaN)).toBeUndefined();
  });

  it('falls back to the default precision for invalid values and clamps it to 0–6', () => {
    const d = iconPath(Outlined.Home);
    expect(iconPath(Outlined.Home, { precision: Number.NaN })).toBe(d);
    expect(iconPath(Outlined.Home, { precision: Infinity })).toBe(d);
    expect(iconPath(Outlined.Home, { precision: 99 })).toBe(iconPath(Outlined.Home, { precision: 6 }));
    expect(iconPath(Outlined.Home, { precision: -3 })).toBe(iconPath(Outlined.Home, { precision: 0 }));
    expect(iconPath(Outlined.Home, { viewBox: Number.NaN })).toBe(d);
  });

  it('drops attribute names that could inject markup', () => {
    const svg = iconSvg(Outlined.Home, {
      attrs: { 'onload="alert(1)" x': 'y', 'data-ok': 'yes', 'xlink:href': '#a', '>': 'z' },
    });
    expect(svg).not.toContain('onload');
    expect(svg).not.toContain(' >=');
    expect(svg).toContain('data-ok="yes"');
    expect(svg).toContain('xlink:href="#a"');
  });
});

describe('style packages', () => {
  it('exposes names, aliases and digit-leading icons', async () => {
    expect(names.length).toBeGreaterThan(4000);
    expect(isIconName('home')).toBe(true);
    expect(isIconName('../../etc/passwd')).toBe(false);
    expect(Outlined.Icon10k.name).toBe('10k');
    expect((await loadIcon('home')).name).toBe('home');
    await expect(loadIcon('nope')).rejects.toThrow(/Unknown Material Symbol/);
  });

  it('aliases resolve to the same data as their canonical icon', async () => {
    const meta = JSON.parse(
      readFileSync(new URL('../packages/outlined/meta.json', import.meta.url), 'utf8'),
    ) as PackageMeta;
    expect(meta.names - meta.icons).toBeGreaterThan(0);
    const aliasFile = names.find((n) =>
      readFileSync(new URL(`../packages/outlined/icons/${n}.js`, import.meta.url), 'utf8').startsWith('export {'),
    )!;
    const alias = await load('outlined', aliasFile);
    expect(alias.name).not.toBe(aliasFile);
    expect(alias).toBe(await load('outlined', alias.name));
  });
});
