/**
 * Lists the hand-versioned packages (core and the framework wrappers) that need a release:
 * .github/workflows/publish.yml publishes them (skipping versions already on npm) and creates the
 * missing GitHub releases. The style packages are released by scripts/release-plan.ts, except their
 * first release: until a style package is on npm, it is listed here too, so the first push publishes
 * all ten packages.
 *
 * A package needs a release if its package.json version is not on npm yet, or its GitHub release
 * `<package>@<version>` is missing. A version below the npm `latest` dist-tag is a backport.
 *
 * Fails if a published version would ship a stale `workspace:` dependency: with exact pins
 * (`workspace:*`), a new core version needs a new version of every wrapper that depends on it.
 *
 * Usage: node scripts/publish-plan.ts
 *
 * Appends `packages` (space-separated directory names, core first), `count` and `backport`
 * (the subset to publish under the `backport` dist-tag) to $GITHUB_OUTPUT when set.
 */
import { appendFile, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fetchWithRetry } from './fetch-with-retry.ts';
import { inBatches } from './in-batches.ts';
import { releaseExists } from './release-exists.ts';
import { compare, parse } from './semver.ts';

const ROOT = resolve(import.meta.dirname, '..');
// core first: the wrappers depend on it.
const PACKAGES = ['core', 'elements', 'react', 'vue', 'svelte', 'solid', 'solid-1'] as const;
const STYLES = ['outlined', 'rounded', 'sharp'] as const;
const REGISTRY = process.env['NPM_CONFIG_REGISTRY']?.replace(/\/$/, '') ?? 'https://registry.npmjs.org';

type Package = (typeof PACKAGES)[number] | (typeof STYLES)[number];

interface PackageManifest {
  name: string;
  version: string;
  dependencies?: Record<string, string>;
}

interface PublishedManifest {
  dependencies?: Record<string, string>;
}

interface Packument {
  'dist-tags'?: Record<string, string>;
  versions: Record<string, PublishedManifest>;
}

interface PackagePlan {
  pkg: Package;
  release: boolean;
  backport: boolean;
  /** Workspace dependencies whose published spec no longer matches the workspace. */
  stale: string[];
}

const readManifest = (dir: string) =>
  readFile(join(ROOT, 'packages', dir, 'package.json'), 'utf8').then((raw) => JSON.parse(raw) as PackageManifest);

/** The package document on npm, or null if it was never published. */
function packument(name: string): Promise<Packument | null> {
  const url = `${REGISTRY}/${name.replace('/', '%2f')}`;
  return fetchWithRetry(url, { headers: { accept: 'application/vnd.npm.install-v1+json' } }).then((res) => {
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json() as Promise<Packument>;
  });
}

/** What pnpm publishes for a `workspace:` spec, given the target's workspace version. */
function resolveWorkspace(spec: string, version: string): string {
  const range = spec.slice('workspace:'.length);
  if (range === '*') return version;
  if (range === '^' || range === '~') return `${range}${version}`;
  return range;
}

/** Workspace dependencies of `manifest` that `published` lists with a different spec. */
function staleDependencies(
  manifest: PackageManifest,
  published: PublishedManifest,
  versions: Map<string, string>,
): string[] {
  return Object.entries(manifest.dependencies ?? {})
    .filter(([, spec]) => spec.startsWith('workspace:'))
    .flatMap(([dep, spec]) => {
      const version = versions.get(dep);
      if (!version) throw new Error(`${manifest.name}: ${dep} is not a workspace package`);
      const now = resolveWorkspace(spec, version);
      const then = published.dependencies?.[dep];
      return then === now ? [] : [`${dep} ${then ?? '(none)'} on npm, ${now} in the workspace`];
    });
}

/** Whether npm has a version of a style package other than `version`: then release-plan.ts owns it. */
const releasedBefore = (doc: Packument | null, version: string) =>
  Object.keys(doc?.versions ?? {}).some((v) => v !== version);

function plan(pkg: Package, versions: Map<string, string>): Promise<PackagePlan> {
  const style = (STYLES as readonly string[]).includes(pkg);
  return readManifest(pkg).then((manifest) => {
    parse(manifest.version); // fail early on a version the release tags can't carry
    return Promise.all([packument(manifest.name), releaseExists(`${pkg}@${manifest.version}`)]).then(
      ([doc, released]): PackagePlan => {
        if (style && releasedBefore(doc, manifest.version)) {
          console.log(`${pkg}: released by update-fonts.yml -> skip`);
          return { pkg, release: false, backport: false, stale: [] };
        }
        const published = doc?.versions[manifest.version];
        const latest = doc?.['dist-tags']?.['latest'];
        // A prerelease on `latest` (a manual publish) compares as its release version.
        const latestRelease = latest?.replace(/[-+].*$/, '');
        const backport = !published && latestRelease !== undefined && compare(manifest.version, latestRelease) < 0;
        const stale = published ? staleDependencies(manifest, published, versions) : [];
        const state = published
          ? released
            ? 'on npm and released -> skip'
            : 'on npm, GitHub release missing -> release'
          : `not on npm -> publish${backport ? ` (backport, latest is ${latest})` : ''}`;
        console.log(`${pkg}: ${manifest.version} ${state}`);
        return { pkg, release: !published || !released, backport, stale };
      },
    );
  });
}

Promise.all([...PACKAGES, ...STYLES].map(readManifest))
  .then((manifests) => new Map(manifests.map((m) => [m.name, m.version])))
  .then((versions) => inBatches([...PACKAGES, ...STYLES], 1, (pkg) => plan(pkg, versions))) // in order, so the log reads like the publish order
  .then((plans) => {
    const stale = plans.flatMap((p) => p.stale.map((s) => `  ${p.pkg}: ${s}`));
    if (stale.length) {
      throw new Error(`published versions would ship stale workspace dependencies; bump them:\n${stale.join('\n')}`);
    }
    const release = plans.filter((p) => p.release).map((p) => p.pkg);
    const backport = plans.filter((p) => p.backport).map((p) => p.pkg);
    console.log(release.length ? `release: ${release.join(' ')}` : 'nothing to release');
    const out = process.env['GITHUB_OUTPUT'];
    return out
      ? appendFile(out, `packages=${release.join(' ')}\ncount=${release.length}\nbackport=${backport.join(' ')}\n`)
      : undefined;
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
