// Serves the site as the phones get it (npm run serve, then open the address).
// npm run serve -- app   the pages as packed into the Android and iPhone app
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from './build.mjs';
import { root } from './versions.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };

export function serve({ app = false, port = 0 } = {}) {
  build();
  if (app) {
    const r = spawnSync(process.execPath, ['android-app/scripts/build-www.mjs'], { cwd: root, stdio: 'inherit' });
    if (r.status) throw new Error('the app pages could not be packed');
  }
  const base = app ? join(root, 'android-app/www') : root;
  const server = createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path.endsWith('/')) path += 'index.html';
      const file = normalize(join(base, path));
      // Hidden files are refused, but the folder itself may sit in one (a Mac session's .claude/worktrees).
      if (!file.startsWith(base + sep) || file.slice(base.length).includes(sep + '.')) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': (TYPES[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(body);
    } catch (e) { res.writeHead(404); res.end('not found'); }
  });
  return new Promise((ok, no) => {
    server.on('error', no);
    server.listen(port, '127.0.0.1', () => ok({ url: 'http://localhost:' + server.address().port, close: () => server.close() }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await serve({ app: process.argv[2] === 'app', port: +process.env.PORT || 8790 });
  console.log(`No internet  ${s.url}/index.html\nInternet     ${s.url}/cell/index.html\nCtrl+C stops it.`);
}
