/**
 * Renders docs/axes.svg, the README's axis demo, with the library itself.
 *
 * Usage: node scripts/axes-image.ts     (run `pnpm generate && pnpm build` first)
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { iconPath, type IconData, type SymbolAxes } from '@material-symbols-dynamic/core';
import Favorite from '@material-symbols-dynamic/outlined/favorite';
import Settings from '@material-symbols-dynamic/outlined/settings';
import Notifications from '@material-symbols-dynamic/rounded/notifications';
import Search from '@material-symbols-dynamic/sharp/search';

interface Row {
  label: string;
  icon: IconData;
  steps: SymbolAxes[];
}

const OUT = resolve(import.meta.dirname, '../docs/axes.svg');
const CELL = 48;
const GAP = 20;
const LABEL_WIDTH = 190;
const ROW_HEIGHT = 72;
const COLUMNS = 7;

const range = (from: number, to: number): number[] =>
  Array.from({ length: COLUMNS }, (_, i) => from + ((to - from) * i) / (COLUMNS - 1));

const ROWS: Row[] = [
  { label: 'weight 100 → 700', icon: Settings, steps: range(100, 700).map((weight) => ({ weight })) },
  { label: 'fill 0 → 1', icon: Favorite, steps: range(0, 1).map((fill) => ({ fill, weight: 300 })) },
  { label: 'grade −50 → 200', icon: Search, steps: range(-50, 200).map((grade) => ({ grade, weight: 500 })) },
  { label: 'optical size 20 → 48', icon: Notifications, steps: range(20, 48).map((opticalSize) => ({ opticalSize })) },
];

const width = LABEL_WIDTH + COLUMNS * CELL + (COLUMNS - 1) * GAP;
const height = ROWS.length * ROW_HEIGHT;

const rows = ROWS.map((row, r) => {
  const y = r * ROW_HEIGHT + (ROW_HEIGHT - CELL) / 2;
  const label = `<text x="0" y="${String(y + CELL / 2)}" dominant-baseline="central">${row.label}</text>`;
  const icons = row.steps.map((axes, c) => {
    const x = LABEL_WIDTH + c * (CELL + GAP);
    const d = iconPath(row.icon, { ...axes, viewBox: CELL });
    return `<path transform="translate(${String(x)} ${String(y)})" d="${d}"/>`;
  });
  return [label, ...icons].join('\n  ');
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(width)} ${String(height)}" width="${String(width)}" height="${String(height)}" role="img" aria-label="One icon per row rendered at seven axis values: weight 100 to 700, fill 0 to 1, grade −50 to 200, optical size 20 to 48">
  <style>
    path, text { fill: #1f2328; }
    text { font: 15px ui-monospace, SFMono-Regular, Menlo, monospace; }
    @media (prefers-color-scheme: dark) { path, text { fill: #e6edf3; } }
  </style>
  ${rows.join('\n  ')}
</svg>
`;

await mkdir(resolve(OUT, '..'), { recursive: true });
await writeFile(OUT, svg);
console.log(`wrote ${OUT} (${String(Math.round(svg.length / 1024))} KB)`);
