import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type NamesManifest = Record<string, string[]>;

interface NamesModule {
  names: readonly string[];
}

interface IconSubpathTypes {
  exports: Record<string, unknown>;
  typesVersions: Record<string, Record<string, string[]>>;
}

const STYLES = ['outlined', 'rounded', 'sharp'];
const manifest = JSON.parse(readFileSync(new URL('../fonts/names.json', import.meta.url), 'utf8')) as NamesManifest;

describe.each(STYLES)('%s package contents', (style) => {
  const pkg = new URL(`../packages/${style}/`, import.meta.url);
  const loadNames = async () => ((await import(`../packages/${style}/names.js`)) as NamesModule).names;

  it('has exactly one module and one declaration per icon name (nothing stale from earlier font versions)', async () => {
    const names = [...(await loadNames())].toSorted();
    const files = readdirSync(new URL('icons/', pkg));
    const withExt = (ext: string) =>
      files
        .filter((f) => f.endsWith(ext))
        .map((f) => f.slice(0, -ext.length))
        .toSorted();
    expect(withExt('.d.ts')).toEqual(names);
    expect(withExt('.js')).toEqual(names);
    expect(files).toHaveLength(names.length * 2);
  });

  it('types subpath imports per icon, so an unknown name fails to typecheck', () => {
    const json = JSON.parse(readFileSync(new URL('package.json', pkg), 'utf8')) as IconSubpathTypes;
    expect(json.exports['./*']).toEqual({ types: './icons/*.d.ts', default: './icons/*.js' });
    expect(json.typesVersions['*']['*']).toEqual(['./icons/*.d.ts']);
  });

  it('index.js exports every name and nothing else', async () => {
    const names = await loadNames();
    const index = readFileSync(new URL('index.js', pkg), 'utf8');
    const targets = [...index.matchAll(/from '\.\/icons\/(.+)\.js'/g)].map((m) => m[1]);
    expect(targets.toSorted()).toEqual([...names].toSorted());
  });

  it('matches the committed fonts/names.json (run `pnpm generate` and commit it)', async () => {
    const names = await loadNames();
    expect([...names].toSorted()).toEqual(manifest[style]);
  });
});

interface PackageAuthor {
  name: string;
  email?: string;
}

interface PackageJson {
  license?: string;
  author?: PackageAuthor;
  description?: string;
  keywords?: string[];
  files?: string[];
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

describe('publish metadata', () => {
  const packages = new URL('../packages/', import.meta.url);
  const dirs = readdirSync(packages, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const read = (dir: string) =>
    JSON.parse(readFileSync(new URL(`${dir}/package.json`, packages), 'utf8')) as PackageJson;

  it.each(dirs)('%s ships a license, author, description and keywords', (dir) => {
    const pkg = read(dir);
    expect(pkg.license).toBe('Apache-2.0');
    expect(pkg.author).toMatchObject({ name: 'Joris Aerts' });
    expect(pkg.description).toEqual(expect.any(String));
    expect(pkg.keywords?.length).toBeGreaterThan(5);
    expect(pkg.files).toEqual(expect.arrayContaining(['LICENSE', 'NOTICE']));
    expect(readFileSync(new URL(`${dir}/LICENSE`, packages), 'utf8')).toBe(
      readFileSync(new URL('../LICENSE', import.meta.url), 'utf8'),
    );
  });

  const wrappers = ['elements', 'react', 'solid', 'solid-1', 'svelte', 'vue'];
  it.each(wrappers)('%s depends on core (it renders through it)', (dir) => {
    expect(read(dir).dependencies?.['@material-symbols-dynamic/core']).toBe('workspace:*');
  });

  const EXACT = /^(workspace:\*|(npm:@?[^@]+@)?\d+\.\d+\.\d+(-[\w.]+)?)$/;
  it.each(dirs)('%s pins dependencies exactly and keeps peers as ranges', (dir) => {
    const pkg = read(dir);
    for (const range of Object.values({ ...pkg.dependencies, ...pkg.devDependencies })) expect(range).toMatch(EXACT);
    for (const range of Object.values(pkg.peerDependencies ?? {})) expect(range).not.toMatch(EXACT);
  });

  it.each(STYLES)('%s declares the core range its data format needs, as an optional peer', (dir) => {
    expect(read(dir).peerDependencies?.['@material-symbols-dynamic/core']).toBeDefined();
  });
});
