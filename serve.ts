// A tiny static server for the repository (Node 22, standard library only), so an entry can be
// played locally without a build step: `node serve.ts` then open http://localhost:8080/game/.
// It sends the MIME types a browser game needs, caches static assets briefly, answers 404 with a
// small readable page, refuses any path outside the repository, and otherwise does nothing clever:
// this is a development convenience, not a web server for the internet.
import { createReadStream, statSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));

function parsePort(argv: string[]): number {
  let port = 8080;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    let raw: string;
    if (arg === '--port') {
      const next = argv[i + 1];
      if (next === undefined) throw new Error('--port needs a value (usage: node serve.ts [--port <n>])');
      raw = next;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      raw = arg.slice('--port='.length);
    } else {
      throw new Error(`unknown argument ${JSON.stringify(arg)} (usage: node serve.ts [--port <n>])`);
    }
    if (!/^\d+$/.test(raw)) throw new Error(`--port needs a whole number between 1 and 65535, not ${JSON.stringify(raw)}`);
    port = Number(raw);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`--port ${raw} is outside 1..65535`);
  }
  return port;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
};

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

function sendPage(response: ServerResponse, status: number, title: string, detail: string, head: boolean): void {
  const body = [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8"><title>', title, '</title>',
    '<style>html{background:#0a0d14;color:#d7e1ea;font:14px/1.6 ui-monospace,Menlo,Consolas,monospace}',
    'body{max-width:34rem;margin:18vh auto;padding:0 1.5rem}a{color:#f6c344}',
    'h1{font-size:1.4rem;color:#f6c344;margin:0 0 .5rem}</style></head><body>',
    '<h1>', title, '</h1><p>', detail, '</p><p><a href="/game/">Open the mine</a></p></body></html>',
  ].join('');
  response.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  if (head) response.end();
  else response.end(body);
}

const server = createServer((request, response) => {
  const method = request.method ?? 'GET';
  const head = method === 'HEAD';
  if (method !== 'GET' && !head) {
    response.writeHead(405, { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' });
    response.end('method not allowed\n');
    return;
  }

  const url = new URL(request.url ?? '/', 'http://localhost');
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('bad request\n');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(root, normalize(pathname)));
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('forbidden\n');
    return;
  }

  let size: number;
  try {
    const stats = statSync(file);
    if (!stats.isFile()) throw new Error('not a file');
    size = stats.size;
  } catch {
    sendPage(response, 404, '404 — not found', `There is no file at <code>${escapeHtml(pathname)}</code>.`, head);
    return;
  }

  const extension = extname(file).toLowerCase();
  const isPage = extension === '.html';
  response.writeHead(200, {
    'content-type': MIME[extension] ?? 'application/octet-stream',
    'content-length': size,
    // Pages may change between edits; assets are safe to keep for a short while in dev.
    'cache-control': isPage ? 'no-cache' : 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
  });
  if (head) {
    response.end();
    return;
  }
  const stream = createReadStream(file);
  stream.on('error', () => response.destroy());
  stream.pipe(response);
});

let port: number;
try {
  port = parsePort(process.argv.slice(2));
} catch (err) {
  console.error(`serve.ts: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
  port = 0;
}

if (port !== 0) {
  server.on('error', (err) => {
    console.error(`serve.ts: cannot listen on port ${port}: ${err.message}`);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`serving ${root} on http://localhost:${port}/game/`);
  });
}
