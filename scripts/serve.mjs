// scripts/serve.mjs — local preview that resolves clean URLs like Cloudflare Pages.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site');
const PORT = Number(process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

export function resolveRequest(urlPath, root = ROOT) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const candidates = [];
  if (clean === '/' || clean === '') candidates.push('index.html');
  const rel = clean.replace(/^\//, '');
  if (rel) {
    if (path.extname(rel)) candidates.push(rel);
    else candidates.push(`${rel}.html`, path.posix.join(rel, 'index.html'));
  }
  for (const c of candidates) {
    const abs = path.join(root, c);
    if (!abs.startsWith(root)) return null;
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return abs;
  }
  const notFound = path.join(root, '404.html');
  return fs.existsSync(notFound) ? notFound : null;
}

const server = http.createServer((req, res) => {
  const file = resolveRequest(req.url);
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404');
    return;
  }
  const status = path.basename(file) === '404.html' ? 404 : 200;
  res.writeHead(status, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log(`serving ${ROOT} on http://localhost:${PORT}`));
}
