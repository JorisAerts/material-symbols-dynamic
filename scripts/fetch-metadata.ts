/**
 * Downloads the icon metadata behind fonts.google.com/icons and writes fonts/metadata.json for the
 * playground's search, ranking and category filter. The endpoint is undocumented, so the snapshot
 * is committed.
 *
 * Output: { "<icon name>": [popularity, "<category>", ["<tag>", …]], … }, limited to the names in
 * fonts/names.json. Legacy-only names keep their tags but get popularity 0 and no category.
 *
 * Usage: node scripts/fetch-metadata.ts
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fetchWithRetry } from './fetch-with-retry.ts';

const URL_ = 'https://fonts.google.com/metadata/icons?incomplete=1&key=material_symbols';
const FAMILY = 'Material Symbols Outlined';
const OUT = new URL('../fonts/metadata.json', import.meta.url);
const NAMES = new URL('../fonts/names.json', import.meta.url);

interface GoogleIcon {
  name: string;
  popularity: number;
  categories: string[];
  tags: string[];
  unsupported_families: string[];
}

interface GoogleMetadata {
  icons: GoogleIcon[];
}

type Entry = [popularity: number, category: string, tags: string[]];

/** Drops tags the search already covers: words of the name, and "x icon" when "x" is a tag too. */
function usefulTags(icon: GoogleIcon): string[] {
  const tags = new Set(icon.tags.map((t) => t.toLowerCase().trim()).filter(Boolean));
  const words = new Set(icon.name.split('_'));
  return [...tags].filter((t) => !words.has(t) && !(t.endsWith(' icon') && tags.has(t.slice(0, -5)))).sort();
}

function knownNames(): Promise<Set<string> | null> {
  return readFile(NAMES, 'utf8')
    .then((text) => new Set(Object.values(JSON.parse(text) as Record<string, string[]>).flat()))
    .catch(() => null);
}

function format(entries: Array<[string, Entry]>): string {
  const lines = entries.map(([name, e]) => `${JSON.stringify(name)}:${JSON.stringify(e)}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

Promise.all([
  fetchWithRetry(URL_, { headers: { 'user-agent': 'material-symbols-dynamic' } }).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${URL_}`);
    return res.text();
  }),
  knownNames(),
])
  .then(([text, names]) => {
    // The response starts with an anti-XSSI prefix: )]}'
    const data = JSON.parse(text.slice(text.indexOf('{'))) as GoogleMetadata;
    const byName = new Map<string, Entry>();
    for (const i of data.icons) {
      if (names && !names.has(i.name)) continue;
      if (!i.unsupported_families.includes(FAMILY))
        byName.set(i.name, [i.popularity, i.categories[0] ?? '', usefulTags(i)]);
      else if (!byName.has(i.name) && i.tags.length) byName.set(i.name, [0, '', usefulTags(i)]); // legacy-only; a Symbols entry wins
    }
    const entries = [...byName].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    if (entries.length < 1000) throw new Error(`only ${entries.length} icons in the response; endpoint changed?`);
    const missing = names ? [...names].filter((n) => !byName.has(n)).length : 0;
    return writeFile(OUT, format(entries)).then(() =>
      console.log(`metadata: ${entries.length} icons${names ? `, ${missing} font names without metadata` : ''}`),
    );
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
