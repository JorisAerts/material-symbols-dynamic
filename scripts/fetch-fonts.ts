/**
 * Downloads the Material Symbols variable fonts (Apache-2.0) from google/material-design-icons,
 * pinned to the upstream commit recorded in fonts/lock.json (and verified by SHA-256).
 *
 * Usage:
 *   node scripts/fetch-fonts.ts [fonts-dir]            download the pinned fonts
 *   node scripts/fetch-fonts.ts --check                report whether upstream has newer fonts (no download)
 *   node scripts/fetch-fonts.ts --latest [fonts-dir]   download the newest upstream fonts and update the lock
 *   node scripts/fetch-fonts.ts --commit <sha> [fonts-dir]   download the fonts of upstream commit <sha> and update the lock
 *
 * With --check / --latest / --commit, `changed`, `commit` and `date` are appended to $GITHUB_OUTPUT when set.
 */
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchWithRetry } from './fetch-with-retry.ts';

const STYLES = ['outlined', 'rounded', 'sharp'] as const;
type Style = (typeof STYLES)[number];
type Hashes = Record<Style, string>;

/** fonts/lock.json: the pinned upstream commit and the expected SHA-256 of each font. */
interface Lock {
  repo: string;
  commit: string;
  date: string;
  sha256: Hashes;
}

interface UpstreamCommit {
  commit: string;
  date: string;
}

interface GitHubCommit {
  sha: string;
  commit: { committer: { date: string } };
}

const LOCK_PATH = new URL('../fonts/lock.json', import.meta.url);
/** Sanity bounds for a downloaded font; the variable fonts are around 10 MB each. */
const MIN_FONT_BYTES = 1e6;
const MAX_FONT_BYTES = 100e6;
/** sfnt versions of a TrueType font: 0x00010000 and 'true'. */
const TTF_MAGIC = [0x00010000, 0x74727565];

const args = process.argv.slice(2);
const commitIndex = args.indexOf('--commit');
const commitArg = commitIndex >= 0 ? args[commitIndex + 1] : undefined;
if (commitIndex >= 0 && !/^[0-9a-f]{40}$/.test(commitArg ?? '')) {
  throw new Error('--commit needs a full 40-character commit SHA');
}
const mode = commitArg
  ? 'commit'
  : args.includes('--latest')
    ? 'latest'
    : args.includes('--check')
      ? 'check'
      : 'pinned';
const dir = resolve(
  args.find((a, i) => !a.startsWith('--') && !(commitIndex >= 0 && i === commitIndex + 1)) ??
    fileURLToPath(new URL('../fonts', import.meta.url)),
);

const fontUrl = (repo: string, commit: string, style: Style) =>
  `https://raw.githubusercontent.com/${repo}/${commit}/variablefont/` +
  `MaterialSymbols${style[0].toUpperCase()}${style.slice(1)}%5BFILL,GRAD,opsz,wght%5D.ttf`;

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

function output(values: Record<string, string>): Promise<void> {
  const out = process.env['GITHUB_OUTPUT'];
  if (!out) return Promise.resolve();
  return appendFile(
    out,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}\n`)
      .join(''),
  );
}

/** Fetches `url` with retries, rejecting on a non-2xx status; `label` prefixes the error. */
function fetchOk(url: string, init?: RequestInit, label = '', timeoutMs?: number): Promise<Response> {
  return fetchWithRetry(url, init, timeoutMs ? { timeoutMs } : {}).then((res) => {
    if (!res.ok) throw new Error(`${label}HTTP ${res.status} for ${url}`);
    return res;
  });
}

function githubApi<T>(path: string): Promise<T> {
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'material-symbols-dynamic',
  };
  if (process.env['GITHUB_TOKEN']) headers['authorization'] = `Bearer ${process.env['GITHUB_TOKEN']}`;
  return fetchOk(`https://api.github.com/${path}`, { headers }).then((res) => res.json() as Promise<T>);
}

const toUpstream = (c: GitHubCommit): UpstreamCommit => ({ commit: c.sha, date: c.commit.committer.date });

/** Newest upstream commit that touched the variable fonts. */
function latestCommit(repo: string): Promise<UpstreamCommit> {
  return githubApi<GitHubCommit[]>(`repos/${repo}/commits?path=variablefont&per_page=1`).then(([c]) => toUpstream(c));
}

/** An upstream commit by SHA. */
function upstreamCommit(repo: string, sha: string): Promise<UpstreamCommit> {
  return githubApi<GitHubCommit>(`repos/${repo}/commits/${sha}`).then(toUpstream);
}

/** Rejects bytes that can't be one of the variable fonts (an error page, a truncated download). */
function checkFont(style: Style, bytes: Uint8Array): void {
  if (bytes.length < MIN_FONT_BYTES || bytes.length > MAX_FONT_BYTES) {
    throw new Error(`${style}: unexpected font size ${bytes.length} bytes`);
  }
  const magic = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0);
  if (!TTF_MAGIC.includes(magic)) throw new Error(`${style}: not a TrueType font (magic 0x${magic.toString(16)})`);
}

/** Downloads one style's font into `dir` and returns its SHA-256, checked against `expected` if given. */
function downloadStyle(repo: string, commit: string, style: Style, expected?: string): Promise<string> {
  return fetchOk(fontUrl(repo, commit, style), undefined, `${style}: `, 120_000)
    .then((res) => res.arrayBuffer())
    .then((buf) => {
      const bytes = new Uint8Array(buf);
      const hash = sha256(bytes);
      if (expected && expected !== hash) {
        throw new Error(`${style}: SHA-256 mismatch (expected ${expected}, got ${hash})`);
      }
      checkFont(style, bytes);
      return writeFile(resolve(dir, `${style}.ttf`), bytes).then(() => {
        console.log(`${style}: ${(bytes.length / 1e6).toFixed(1)} MB`);
        return hash;
      });
    });
}

function download(repo: string, commit: string, expected?: Hashes): Promise<Hashes> {
  return mkdir(dir, { recursive: true })
    .then(() => Promise.all(STYLES.map((style) => downloadStyle(repo, commit, style, expected?.[style]))))
    .then((hashes) => Object.fromEntries(STYLES.map((style, i) => [style, hashes[i]])) as Hashes);
}

function pinned(lock: Lock): Promise<void> {
  console.log(`fonts @ ${lock.commit.slice(0, 7)} (${lock.date})`);
  return download(lock.repo, lock.commit, lock.sha256).then(() => undefined);
}

function upstream(lock: Lock): Promise<void> {
  const target = commitArg ? upstreamCommit(lock.repo, commitArg) : latestCommit(lock.repo);
  return target.then((found) => {
    const changed = found.commit !== lock.commit;
    console.log(
      changed
        ? `upstream fonts: ${found.commit.slice(0, 7)} (${found.date}), pinned ${lock.commit.slice(0, 7)} (${lock.date})`
        : `fonts are up to date (${lock.commit.slice(0, 7)}, ${lock.date})`,
    );
    const update =
      mode !== 'check'
        ? download(lock.repo, found.commit).then((sha256) => {
            const next: Lock = { ...lock, commit: found.commit, date: found.date, sha256 };
            return writeFile(LOCK_PATH, JSON.stringify(next, null, 2) + '\n');
          })
        : Promise.resolve();
    return update.then(() => output({ changed: String(changed), commit: found.commit, date: found.date }));
  });
}

Promise.resolve()
  .then(() => readFile(LOCK_PATH, 'utf8'))
  .then((text) => JSON.parse(text) as Lock)
  .then((lock) => (mode === 'pinned' ? pinned(lock) : upstream(lock)))
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
