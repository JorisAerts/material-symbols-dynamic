/**
 * Decides which style packages (outlined, rounded, sharp) need a new npm release and bumps the
 * version of those whose contents changed. Run it after `pnpm generate`.
 *
 * Per style package:
 *   - never published, or package.json version ahead of npm  -> release as-is (a first publish, or a
 *     previous run that pushed the bump but failed to publish)
 *   - packed contents differ from the latest npm version     -> bump in package.json, release
 *   - on npm, but its GitHub release `<style>@<version>` is missing -> release (publish is skipped)
 *   - otherwise                                              -> nothing to do
 *
 * Contents are what `npm pack` ships, compared file by file with the published tarball (minus
 * package.json, of which only the core peer range counts). Every icon and alias is its own file, so
 * the diff also sizes the bump:
 *   - a file removed (icon dropped upstream), or a new
 *     meta.json formatVersion                 -> breaking: major, or minor while on 0.x
 *   - a file added (new icon names)           -> feature:  minor, or patch while on 0.x
 *   - files changed only (outlines redrawn),
 *     or a new core peer range                -> fix:      patch
 *
 * The core peer range must match the packages' formatVersion (CORE_RANGES), and the workspace core
 * must be in it; otherwise the plan fails.
 *
 * Usage: node scripts/release-plan.ts [--dry-run]   (--dry-run reports the plan without writing package.json)
 *
 * Writes release notes per style to release-notes/<style>.md, from the same diff: the icons added
 * and removed since the previous npm version (not git HEAD, so a rerun after a failed publish still
 * describes the release).
 *
 * Appends `packages` (space-separated style names), `count` and `breaking` to $GITHUB_OUTPUT when set.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { FORMAT_VERSION } from '../packages/core/src/format-version.ts';
import { fetchWithRetry } from './fetch-with-retry.ts';
import { inBatches } from './in-batches.ts';
import { releaseExists } from './release-exists.ts';
import { bump, compare, formatRange, satisfies, type Change, type Range } from './semver.ts';

const ROOT = resolve(import.meta.dirname, '..');
const STYLES = ['outlined', 'rounded', 'sharp'] as const;
const CORE = '@material-symbols-dynamic/core';
const REGISTRY = process.env['NPM_CONFIG_REGISTRY']?.replace(/\/$/, '') ?? 'https://registry.npmjs.org';
const dryRun = process.argv.includes('--dry-run');
const READ_BATCH = 64;
/** More removed icons than this per style suggests a broken upstream or generator, not a real removal. */
const MAX_REMOVED_ICONS = 100;

/**
 * Core versions that decode each blob format version. Core changes FORMAT_VERSION only in a major
 * release; close the old range and add the new one then.
 */
const CORE_RANGES: Partial<Record<number, Range>> = {
  1: { min: '0.1.0', below: '2.0.0' },
};

type Style = (typeof STYLES)[number];

interface PackageManifest {
  name: string;
  version: string;
  peerDependencies?: Record<string, string>;
}

interface Meta {
  formatVersion: number;
}

interface PublishedVersion {
  version: string;
  tarball: string;
  /** Every published version, with its tarball URL. */
  tarballs: Map<string, string>;
}

interface Packument {
  'dist-tags': { latest: string };
  versions: Record<string, { dist: { tarball: string } }>;
}

interface PackResult {
  filename: string;
}

/** What the local package should ship, beyond its files. */
interface Expected {
  formatVersion: number;
  corePeer: string;
}

interface Diff {
  change: Change;
  summary: string;
  addedIcons: string[];
  removedIcons: string[];
}

interface StylePlan {
  style: Style;
  release: boolean;
  breaking: boolean;
}

// Corepack's npm shim refuses to run in a pnpm project unless strict mode is off; `npm pack` is still right here.
const env = { ...process.env, COREPACK_ENABLE_STRICT: '0' };
const run = (cmd: string, args: string[], cwd?: string) =>
  promisify(execFile)(cmd, args, { cwd, env, encoding: 'utf8' }).then(({ stdout }) => stdout);

const readJson = <T>(path: string) => readFile(path, 'utf8').then((raw) => JSON.parse(raw) as T);

/** Latest published version and its tarball URL, or null if the package was never published. */
function published(name: string): Promise<PublishedVersion | null> {
  const url = `${REGISTRY}/${name.replace('/', '%2f')}`;
  return fetchWithRetry(url, { headers: { accept: 'application/vnd.npm.install-v1+json' } }).then((res) => {
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return (res.json() as Promise<Packument>).then((doc) => {
      const version = doc['dist-tags'].latest;
      const tarballs = new Map(Object.entries(doc.versions).map(([v, meta]) => [v, meta.dist.tarball]));
      return { version, tarball: doc.versions[version].dist.tarball, tarballs };
    });
  });
}

/** Relative path -> SHA-256 for every file under `dir`, except package.json. */
function hashTree(dir: string): Promise<Map<string, string>> {
  return readdir(dir, { recursive: true, withFileTypes: true })
    .then((entries) =>
      entries
        .filter((e) => e.isFile())
        .map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'))
        .filter((rel) => rel !== 'package.json'),
    )
    .then((rels) =>
      inBatches(rels, READ_BATCH, (rel) =>
        readFile(join(dir, rel)).then((buf) => [rel, createHash('sha256').update(buf).digest('hex')] as const),
      ),
    )
    .then((pairs) => new Map(pairs));
}

const untar = (tgz: string, into: string) => run('tar', ['-xzf', tgz, '-C', into]);

/** Packs the local package and unpacks it into `into`. */
function unpackLocal(pkgDir: string, tmp: string, into: string): Promise<unknown> {
  return mkdir(into, { recursive: true })
    .then(() => run('npm', ['pack', '--json', '--pack-destination', tmp], pkgDir))
    .then((stdout) => JSON.parse(stdout) as PackResult[])
    .then((packed) => untar(join(tmp, packed[0].filename), into));
}

/** Downloads the published tarball and unpacks it into `into`. */
function unpackRemote(tarball: string, tmp: string, into: string): Promise<unknown> {
  const tgz = join(tmp, 'remote.tgz');
  return mkdir(into, { recursive: true })
    .then(() => fetchWithRetry(tarball, {}, { timeoutMs: 120_000 }))
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${tarball}`);
      return res.arrayBuffer();
    })
    .then((buf) => writeFile(tgz, new Uint8Array(buf)))
    .then(() => untar(tgz, into));
}

/** Icon names in a list of package files (each icon is icons/<name>.js plus its .d.ts). */
const iconNames = (files: string[]) =>
  files.filter((f) => f.startsWith('icons/') && f.endsWith('.js')).map((f) => f.slice('icons/'.length, -'.js'.length));

const list = (names: string[]) => names.map((n) => `\`${n}\``).join(', ');

/** Markdown release notes: what changed since `base` (the previous npm version), if any. */
function releaseNotes(name: string, base: string | null, changes: Diff | null): string {
  if (!base) return 'First release.';
  if (!changes) return `Same contents as \`${name}@${base}\`.`;
  const lines = [`Changes since \`${name}@${base}\` (${changes.change}): ${changes.summary}.`];
  if (changes.removedIcons.length) {
    lines.push('', `> [!WARNING]\n> **Breaking:** ${changes.removedIcons.length} icon name(s) removed upstream.`);
    lines.push('', `**Removed:** ${list(changes.removedIcons)}`);
  }
  if (changes.addedIcons.length) lines.push('', `**Added:** ${list(changes.addedIcons)}`);
  return lines.join('\n');
}

function writeNotes(style: Style, text: string): Promise<void> {
  if (dryRun) return Promise.resolve();
  const dir = join(ROOT, 'release-notes');
  return mkdir(dir, { recursive: true }).then(() => writeFile(join(dir, `${style}.md`), `${text}\n`));
}

/** The highest published version below `version`, or null. */
function previous(npm: PublishedVersion, version: string): string | null {
  const older = [...npm.tarballs.keys()].filter((v) => /^\d+\.\d+\.\d+$/.test(v) && compare(v, version) < 0);
  return older.toSorted(compare).at(-1) ?? null;
}

function compareTrees(
  local: Map<string, string>,
  remote: Map<string, string>,
  expected: Expected,
  remoteManifest: PackageManifest,
  remoteMeta: Meta,
): Diff | null {
  const added = [...local.keys()].filter((f) => !remote.has(f));
  const removed = [...remote.keys()].filter((f) => !local.has(f));
  const changed = [...local].filter(([f, h]) => remote.has(f) && remote.get(f) !== h).length;
  const formatChanged = remoteMeta.formatVersion !== expected.formatVersion;
  const remotePeer = remoteManifest.peerDependencies?.[CORE];
  const peerChanged = remotePeer !== expected.corePeer;
  if (!added.length && !removed.length && !changed && !formatChanged && !peerChanged) return null;
  const notes = [`${changed} changed, ${added.length} added, ${removed.length} removed files`];
  if (formatChanged) notes.push(`formatVersion ${remoteMeta.formatVersion} -> ${expected.formatVersion}`);
  if (peerChanged) notes.push(`core peer ${remotePeer ?? 'none'} -> ${expected.corePeer}`);
  return {
    change: removed.length || formatChanged ? 'breaking' : added.length ? 'feature' : 'fix',
    summary: notes.join(', '),
    addedIcons: iconNames(added),
    removedIcons: iconNames(removed),
  };
}

/** How the local package differs from the published one, or null if identical. */
function diff(pkgDir: string, tarball: string, expected: Expected): Promise<Diff | null> {
  return mkdtemp(join(tmpdir(), 'release-plan-')).then((tmp) => {
    const localDir = join(tmp, 'local', 'package'); // tarballs unpack into "package/"
    const remoteDir = join(tmp, 'remote', 'package');
    return Promise.all([unpackLocal(pkgDir, tmp, join(tmp, 'local')), unpackRemote(tarball, tmp, join(tmp, 'remote'))])
      .then(() =>
        Promise.all([
          hashTree(localDir),
          hashTree(remoteDir),
          readJson<PackageManifest>(join(remoteDir, 'package.json')),
          readJson<Meta>(join(remoteDir, 'meta.json')),
        ]),
      )
      .then(([local, remote, remoteManifest, remoteMeta]) =>
        compareTrees(local, remote, expected, remoteManifest, remoteMeta),
      )
      .finally(() => rm(tmp, { recursive: true, force: true }));
  });
}

/** The core peer range for `style`, checked against the workspace core. */
function corePeer(style: Style, meta: Meta, coreVersion: string): string {
  if (meta.formatVersion !== FORMAT_VERSION) {
    throw new Error(`${style}: meta.json formatVersion ${meta.formatVersion}, but core decodes ${FORMAT_VERSION}`);
  }
  const range = CORE_RANGES[meta.formatVersion];
  if (!range) throw new Error(`${style}: no core range for formatVersion ${meta.formatVersion} in CORE_RANGES`);
  if (!satisfies(coreVersion, range)) {
    throw new Error(
      `${style}: core ${coreVersion} is outside ${formatRange(range)} (CORE_RANGES[${meta.formatVersion}])`,
    );
  }
  return formatRange(range);
}

function checkRemoved(style: Style, changes: Diff | null): void {
  if (!changes?.removedIcons.length) return;
  console.log(`  removed icons: ${changes.removedIcons.join(', ')}`);
  if (changes.removedIcons.length > MAX_REMOVED_ICONS) {
    throw new Error(
      `${style}: ${changes.removedIcons.length} icons removed (limit ${MAX_REMOVED_ICONS}); ` +
        'check upstream and the generator, then raise MAX_REMOVED_ICONS in scripts/release-plan.ts if intended',
    );
  }
}

function plan(style: Style, coreVersion: string): Promise<StylePlan> {
  const pkgDir = join(ROOT, 'packages', style);
  const manifestPath = join(pkgDir, 'package.json');
  return Promise.all([readFile(manifestPath, 'utf8'), readJson<Meta>(join(pkgDir, 'meta.json'))]).then(
    ([raw, meta]) => {
      const manifest = JSON.parse(raw) as PackageManifest;
      const expected: Expected = { formatVersion: meta.formatVersion, corePeer: corePeer(style, meta, coreVersion) };
      if (manifest.peerDependencies?.[CORE] !== expected.corePeer) {
        throw new Error(
          `${style}: peerDependencies["${CORE}"] is ${manifest.peerDependencies?.[CORE] ?? 'missing'}, ` +
            `expected "${expected.corePeer}" (formatVersion ${meta.formatVersion}); update it and pnpm-lock.yaml`,
        );
      }
      return published(manifest.name).then((npm): StylePlan | Promise<StylePlan> => {
        if (!npm) {
          console.log(`${style}: not on npm yet -> release ${manifest.version}`);
          return writeNotes(style, releaseNotes(manifest.name, null, null)).then(() => ({
            style,
            release: true,
            breaking: false,
          }));
        }
        return diff(pkgDir, npm.tarball, expected).then((changes): StylePlan | Promise<StylePlan> => {
          const breaking = changes?.change === 'breaking';
          if (compare(manifest.version, npm.version) > 0) {
            console.log(
              `${style}: ${manifest.version} is ahead of npm (${npm.version}) -> release ${manifest.version}` +
                (changes ? ` (${changes.summary}: ${changes.change})` : ''),
            );
            checkRemoved(style, changes);
            return writeNotes(style, releaseNotes(manifest.name, npm.version, changes)).then(() => ({
              style,
              release: true,
              breaking,
            }));
          }
          if (changes) {
            const next = bump(npm.version, changes.change);
            console.log(`${style}: ${changes.summary} vs npm ${npm.version} -> ${changes.change}, bump to ${next}`);
            checkRemoved(style, changes);
            const result: StylePlan = { style, release: true, breaking };
            const notes = writeNotes(style, releaseNotes(manifest.name, npm.version, changes));
            if (dryRun) return notes.then(() => result);
            return notes
              .then(() => writeFile(manifestPath, raw.replace(/"version":\s*"[^"]+"/, `"version": "${next}"`)))
              .then(() => result);
          }
          return releaseExists(`${style}@${manifest.version}`).then((released): StylePlan | Promise<StylePlan> => {
            console.log(
              released
                ? `${style}: identical to npm ${npm.version} -> skip`
                : `${style}: identical to npm ${npm.version}, GitHub release missing -> release`,
            );
            const result: StylePlan = { style, release: !released, breaking: false };
            if (released) return result;
            // Published, release missing: describe it against the version before it.
            const base = previous(npm, manifest.version);
            const baseTarball = base ? npm.tarballs.get(base) : undefined;
            return (baseTarball ? diff(pkgDir, baseTarball, expected) : Promise.resolve(null))
              .then((since) => writeNotes(style, releaseNotes(manifest.name, base, since)))
              .then(() => result);
          });
        });
      });
    },
  );
}

readJson<PackageManifest>(join(ROOT, 'packages/core/package.json'))
  .then((core) => inBatches(STYLES, 1, (style) => plan(style, core.version))) // one style at a time, so the log reads in order
  .then((plans) => {
    const release = plans.filter((p) => p.release).map((p) => p.style);
    const breaking = plans.some((p) => p.breaking);
    console.log(
      release.length ? `release: ${release.join(' ')}${breaking ? ' (breaking)' : ''}` : 'nothing to release',
    );
    const out = process.env['GITHUB_OUTPUT'];
    return out
      ? appendFile(out, `packages=${release.join(' ')}\ncount=${release.length}\nbreaking=${breaking}\n`)
      : undefined;
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
