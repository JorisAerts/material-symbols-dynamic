import { fetchWithRetry } from './fetch-with-retry.ts';

/**
 * Whether the GitHub release `tag` exists in $GITHUB_REPOSITORY (authenticated with $GITHUB_TOKEN
 * if set). Without $GITHUB_REPOSITORY (local runs) releases aren't checked: always true.
 */
export function releaseExists(tag: string): Promise<boolean> {
  const repo = process.env['GITHUB_REPOSITORY'];
  if (!repo) return Promise.resolve(true);
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'material-symbols-dynamic',
  };
  const token = process.env['GITHUB_TOKEN'];
  if (token) headers['authorization'] = `Bearer ${token}`;
  const url = `https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`;
  return fetchWithRetry(url, { headers }).then((res) => {
    if (res.status === 404) return false;
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return true;
  });
}
