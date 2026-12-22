// Serves /docs at /kitty-krunch/, the way GitHub Pages does. Run directly to play locally.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
export function serve(port = 0, rewrite = {}) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = url.replace(/^\/kitty-krunch\//, '');
    if (file === url) { res.writeHead(404).end(); return; }
    if (file === '' || file.endsWith('/')) file += 'index.html';
    const full = path.join(docs, file);
    if (!full.startsWith(docs) || !fs.existsSync(full)) { res.writeHead(404).end(); return; }
    const body = rewrite[file] ? rewrite[file](fs.readFileSync(full, 'utf8')) : fs.readFileSync(full);
    res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=0' }).end(body);
  });
  return new Promise(ok => server.listen(port, () => ok({ server, url: `http://localhost:${server.address().port}/kitty-krunch/` })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(8080).then(s => console.log('Playing at ' + s.url));
