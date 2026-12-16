// A static server for games/tinycity and headless Chrome (never Firefox), shared by
// tools/shot.mjs and tools/previews.mjs.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { ROOT } from './kinds.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml' };

// Serves ROOT on a free local port; pages load three from tools/node_modules, not the CDN. `pages` adds generated files: { '/path.html': text }.
export async function serve(pages = {}) {
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pages[path]) { res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'text/html' }); return res.end(pages[path]); }
    const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
    if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    if (extname(file) === '.html') return res.end(localThree(readFileSync(file, 'utf8')));
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

// Headless Chrome with software WebGL; puppeteer's Chrome lives in tools/.cache.
export async function browser() {
  process.env.PUPPETEER_CACHE_DIR ||= ROOT + 'tools/.cache';
  const { default: puppeteer } = await import('puppeteer');
  return puppeteer.launch({ headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

// The import map of index.html, so a generated page can import src/ modules.
export function importMap() {
  const html = readFileSync(ROOT + 'index.html', 'utf8');
  // three comes from tools/node_modules (pinned to the CDN version), so the tools
  // also work where the CDN can't be reached.
  return localThree(html.match(/<script type="importmap">[\s\S]*?<\/script>/)[0]);
}
const localThree = (html) => html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/tools/node_modules/three/');
