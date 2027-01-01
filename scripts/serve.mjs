import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../app', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };

export const serve = (port = 4173) => new Promise((resolve) => {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      const file = join(ROOT, path === '/' ? 'index.html' : path);
      const raw = await readFile(file);
      const body = server.edit ? server.edit(path, raw) : raw; // las pruebas simulan así una versión nueva
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(port, '127.0.0.1', () => resolve(server));
});

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await serve();
  console.log('http://127.0.0.1:4173');
}
