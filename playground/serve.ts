/**
 * Static server for the playground: serves only the paths the page loads (the same set
 * scripts/build-site.ts copies), straight from the repo and on localhost only.
 *
 * Usage: node playground/serve.ts [port]     (run `pnpm generate && pnpm build` first)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { styleText } from 'node:util';
import { resolveRequest } from './resolve-request.ts';

const ROOT = resolve(import.meta.dirname, '..');
const HOST = '127.0.0.1';
const PORT = Number(process.argv.at(2) ?? process.env['PORT'] ?? 5174);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
};
async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let rel: string | null;
  try {
    rel = resolveRequest(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    rel = null;
  }
  if (!rel) {
    res.writeHead(404).end('not found');
    return;
  }
  try {
    const body = await readFile(join(ROOT, rel));
    // no-store: an open tab always picks up edits on reload
    res
      .writeHead(200, {
        'content-type': TYPES[extname(rel)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      .end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}

const server = createServer((req, res) => {
  handle(req, res).catch((err: unknown) => {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

// styleText drops the styling when stdout isn't a TTY or NO_COLOR is set.
const style = (format: Parameters<typeof styleText>[0], text: string) => styleText(format, text);

// Port taken: try the next ones.
let port = PORT;
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code !== 'EADDRINUSE' || port >= PORT + 20) throw err;
  console.log(style('yellow', `  port ${port} is in use, trying ${port + 1}…`));
  server.listen(++port, HOST);
});
server.on('listening', () => {
  // Style the URL as one unit: escape codes inside it would break terminals' link detection.
  const url = style(['cyan', 'bold'], `http://localhost:${port}/`);
  console.log(
    [
      '',
      `  ${style(['bold', 'cyan'], 'Material Symbols Dynamic')} ${style('dim', 'playground')}`,
      '',
      `  ${style('green', '➜')}  ${style('bold', 'Local:')}   ${url}`,
      `  ${style('dim', '➜  Serving the playground from')} ${style('dim', ROOT)}`,
      `  ${style('dim', '➜  Press')} ${style('bold', 'Ctrl+C')} ${style('dim', 'to stop')}`,
      '',
    ].join('\n'),
  );
});
server.listen(port, HOST);
