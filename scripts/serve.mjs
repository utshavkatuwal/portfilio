// Zero-dependency static server. `node scripts/serve.mjs` serves the source;
// `node scripts/serve.mjs dist` serves a production build.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('..', import.meta.url));
const root = resolve(project, process.argv[2] || '.');
const port = Number(process.env.PORT) || 5173;
const isSource = root === resolve(project);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};
// In source mode only these top-level entries are reachable.
const allowed = new Set(['index.html', 'css', 'js', 'assets']);

createServer(async (request, response) => {
  try {
    let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const relative = path.replace(/^\/+/, '');
    // Reject encoded ".." segments so the source allow-list cannot be sidestepped.
    if (relative.split(/[\\/]/).some((part) => part.startsWith('.'))) throw new Error('blocked');
    let base = root;
    if (isSource && !allowed.has(relative.split('/')[0])) base = join(root, 'public');
    const file = resolve(base, relative);
    if (!file.startsWith(base + sep)) throw new Error('outside root');
    if (!(await stat(file)).isFile()) throw new Error('not a file');
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' });
    response.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Serving ${root} at http://localhost:${port}`));
