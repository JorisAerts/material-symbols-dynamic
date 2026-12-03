/**
 * Prints a Markdown summary of the icons added and removed per style between two name manifests
 * (fonts/names.json). Removed names are a breaking change for the style packages.
 *
 * Usage: node scripts/diff-names.ts [old.json] [new.json]
 *   old defaults to fonts/names.json at git HEAD, new to the working tree's.
 *
 * Appends `breaking`, `added` and `removed` to $GITHUB_OUTPUT when set.
 */
import { execFile } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

type Manifest = Record<string, string[]>;

interface NamesDiff {
  report: string;
  added: number;
  removed: number;
}

const ROOT = resolve(import.meta.dirname, '..');
const oldPath = process.argv.at(2);
const newPath = process.argv.at(3);

const parse = (text: string) => JSON.parse(text) as Manifest;
const readOld = (): Promise<Manifest> =>
  oldPath
    ? readFile(oldPath, 'utf8').then(parse)
    : promisify(execFile)('git', ['show', 'HEAD:fonts/names.json'], { cwd: ROOT, encoding: 'utf8' }).then(
        ({ stdout }) => parse(stdout),
      );
const readNew = (): Promise<Manifest> => readFile(newPath ?? resolve(ROOT, 'fonts/names.json'), 'utf8').then(parse);

const list = (names: string[]) => names.map((n) => `\`${n}\``).join(', ');

function compare(oldManifest: Manifest, newManifest: Manifest): NamesDiff {
  const lines: string[] = [];
  const addedNames = new Set<string>();
  const removedNames = new Set<string>();

  for (const style of new Set([...Object.keys(oldManifest), ...Object.keys(newManifest)])) {
    const before = new Set(oldManifest[style] ?? []);
    const after = new Set(newManifest[style] ?? []);
    const plus = [...after].filter((n) => !before.has(n));
    const minus = [...before].filter((n) => !after.has(n));
    for (const n of plus) addedNames.add(n);
    for (const n of minus) removedNames.add(n);
    lines.push(`### ${style}: ${after.size} names (+${plus.length} / −${minus.length})`);
    if (minus.length) lines.push('', `**Removed:** ${list(minus)}`);
    if (plus.length) lines.push('', `**Added:** ${list(plus)}`);
    lines.push('');
  }

  const added = addedNames.size;
  const removed = removedNames.size;
  const summary = removed
    ? `> [!WARNING]\n> **Breaking:** ${removed} icon name(s) removed upstream. They are gone from the regenerated packages, so this is a breaking release (major bump, or minor while on 0.x).`
    : added
      ? `No icons removed; ${added} name(s) added (minor version bump, or patch while on 0.x).`
      : 'No icon names added or removed; only outlines changed (patch version bump).';

  return { report: [summary, '', ...lines].join('\n').trimEnd(), added, removed };
}

Promise.resolve()
  .then(() => Promise.all([readOld(), readNew()]))
  .then(([oldManifest, newManifest]) => compare(oldManifest, newManifest))
  .then(({ report, added, removed }) => {
    console.log(report);
    const out = process.env['GITHUB_OUTPUT'];
    return out ? appendFile(out, `breaking=${removed > 0}\nadded=${added}\nremoved=${removed}\n`) : undefined;
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
