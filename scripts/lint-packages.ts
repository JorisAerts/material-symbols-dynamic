/**
 * Packs every publishable package as it would be published and checks the tarball the way consumers
 * resolve it: publint (package.json and files) and attw (type resolution under node10, node16 and bundler).
 * Needs `pnpm build` and `pnpm generate` first.
 *
 * Usage: node scripts/lint-packages.ts
 */
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { inBatches } from './in-batches.ts';

const ROOT = resolve(import.meta.dirname, '..');
const BIN = join(ROOT, 'node_modules', '.bin');

interface Manifest {
  name: string;
  private?: boolean;
  exports?: Record<string, unknown>;
}

interface Result {
  name: string;
  ok: boolean;
  output: string;
}

const run = promisify(execFile);

async function exec(file: string, args: readonly string[], cwd: string): Promise<{ ok: boolean; output: string }> {
  try {
    const { stdout, stderr } = await run(file, args, { cwd, maxBuffer: 64 * 1024 * 1024 });
    return { ok: true, output: stdout + stderr };
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    return { ok: false, output: `${stdout}${stderr}` || String(error) };
  }
}

// ESM-only packages: CJS consumers resolving to ESM is by design.
function attwArgs(manifest: Manifest): string[] {
  const args = ['--ignore-rules', 'cjs-resolves-to-esm', '--no-emoji', '--no-color'];
  // Style packages: attw can't expand the per-icon wildcard, so check one icon. Their typesVersions
  // catch-all sends node10 JSON imports to icons/, and JSON carries no types anyway.
  if (manifest.exports?.['./*']) {
    args.push('--include-entrypoints', './home', '--exclude-entrypoints', './meta.json', './package.json');
  }
  return args;
}

async function lint(dir: string, tmp: string): Promise<Result | undefined> {
  const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8')) as Manifest;
  if (manifest.private) return undefined;
  const dest = await mkdtemp(join(tmp, 'pkg-'));
  const pack = await exec('pnpm', ['pack', '--pack-destination', dest], dir);
  const [tarball] = await readdir(dest);
  if (!pack.ok || !tarball) return { name: manifest.name, ok: false, output: pack.output };
  const path = join(dest, tarball);
  const [publint, attw] = await Promise.all([
    exec(join(BIN, 'publint'), ['run', path, '--level', 'warning', '--strict'], ROOT),
    exec(join(BIN, 'attw'), [path, ...attwArgs(manifest)], ROOT),
  ]);
  return { name: manifest.name, ok: publint.ok && attw.ok, output: publint.output + attw.output };
}

const tmp = await mkdtemp(join(tmpdir(), 'lint-packages-'));
try {
  const dirs = (await readdir(join(ROOT, 'packages'), { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => join(d.parentPath, d.name));
  const results = (await inBatches(dirs, availableParallelism(), (dir) => lint(dir, tmp))).filter(
    (r): r is Result => r !== undefined,
  );
  for (const { name, ok, output } of results) {
    console.log(`\n${ok ? 'ok  ' : 'FAIL'} ${name}\n${output.trim()}`);
  }
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  console.log(`\n${results.length - failed.length}/${results.length} packages passed`);
  if (failed.length) {
    console.error(`Failed: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}
