// Petit serveur statique pour jouer en local : node tools/serve.js [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const root = path.resolve(import.meta.dirname, '..'), port = +process.argv[2] || 8080;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer((q, r) => {
  const p = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''));
  const f = p.endsWith(path.sep) || p === root ? path.join(p, 'index.html') : p;
  if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(d); });
}).listen(port, () => {
  console.log(`Ferraille Royale : http://localhost:${port}`);
  for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Sur le téléphone (même Wi-Fi) : http://${l.address}:${port}`);
});
