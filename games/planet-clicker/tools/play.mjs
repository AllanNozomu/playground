// Opens the real game in headless Chrome with any planet and upgrades, and takes screenshots.
//   node tools/play.mjs                      every planet, dialog and size: the check before a commit
//   node tools/play.mjs --planet=ice --dirt=piracy:3 --levels=auto:9 --open=stats --size=390x844
// --planet  where to start            --dirt    levels on dirt, `all` for one of everything
// --levels  levels on every planet    --coins   coins on every planet (default 1e6)
// --keys    keys to press, as `15e`   --open    projects, catalogue, map, stats or menu
// --size    1280x800,390x844          --wait    ms before the screenshot (default 700)
// --eval    code to run in the page; `world`, `view` and `stats` are there, and its value is printed
// Power-ups are unlocked. Prints the counters and any console error, which also makes it fail.
// Screenshots go to $PLAY_OUT or the system's temp folder. One Chrome at a time: it waits for others.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PLANETS } from '../src/config.js';
import { UPGRADES, POWERUPS } from '../src/entries.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), CHROME = join(ROOT, '../tinycity/tools/');
const OUT = process.env.PLAY_OUT || join(tmpdir(), 'planet-clicker'), LOCK = join(tmpdir(), 'planet-clicker-chrome.lock');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const BUTTONS = { projects: 'projects-button', catalogue: 'catalogue-button', map: 'map-button', stats: 'stats-button', menu: 'menu-button' };
const options = Object.fromEntries(process.argv.slice(2).map((arg) => arg.match(/^--(\w+)=(.*)$/s)?.slice(1) ?? [arg.replace(/^--/, ''), 'true']));
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const everything = Object.fromEntries(UPGRADES.filter((u) => !u.away).map((u) => [u.id, u.once ? 1 : 3]));
everything.satellite = Object.keys(PLANETS).length - 1;
const levels = (text = '') => (text === 'all' ? everything : Object.fromEntries(text.split(',').filter(Boolean).map((s) => [s.split(':')[0], Number(s.split(':')[1] ?? 1)])));

function save({ planet = 'dirt', dirt, levels: every, coins = 1e6 }) {
  const items = Object.fromEntries(POWERUPS.map((p) => [p.id, { unlocked: true, levels: {}, active: 0, cooldown: 0 }]));
  const one = (id) => ({ coins: Number(coins), powerups: { at: Date.now(), items },
    levels: { ...levels(every), ...(id === 'dirt' ? { launcher: 1, satellite: everything.satellite, ...levels(dirt) } : {}) } });
  return { planet, planets: Object.fromEntries(Object.keys(PLANETS).map((id) => [id, one(id)])) };
}

// Serves the game with three.js from node_modules, so no network is needed.
function serve() {
  const server = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
    const base = path.startsWith('/three/') ? join(CHROME, 'node_modules') : resolve(ROOT), file = resolve(base, `.${path}`);
    if (!file.startsWith(base + sep) || !existsSync(file)) return res.writeHead(404).end();
    let body = readFileSync(file);
    if (path === '/index.html') body = String(body).replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/three/');
    if (path === '/src/main.js') body += '\nObject.assign(window, { world, view, stats });';
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function lock() {
  for (;;) {
    try { return mkdirSync(LOCK); } catch {
      // A run takes less than two minutes, so an older lock was left by one that was killed.
      if (existsSync(LOCK) && Date.now() - statSync(LOCK).mtimeMs > 120000) rmdirSync(LOCK);
      else await sleep(300);
    }
  }
}

mkdirSync(OUT, { recursive: true });
await lock();
const errors = [];
let server, browser;
try {
  server = await serve();
  process.env.PUPPETEER_CACHE_DIR ||= join(CHROME, '.cache');
  const module = await import(createRequire(CHROME).resolve('puppeteer'));
  const puppeteer = [module, module.default, module.default?.default].find((m) => m?.launch);
  browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !m.location()?.url?.endsWith('favicon.ico')) errors.push(m.text()); });

  const load = async (what) => {
    const script = await page.evaluateOnNewDocument((s) => localStorage.setItem('planet-miner', s), JSON.stringify(save(what)));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction('window.stats');
    await page.removeScriptToEvaluateOnNewDocument(script.identifier);
  };
  const size = (text) => { const [width, height] = text.split('x').map(Number); return page.setViewport({ width, height }); };
  const open = (name) => page.evaluate((id) => document.getElementById(id).click(), BUTTONS[name]);
  const counters = () => page.evaluate(() => ['planet-name', 'coins', 'rates'].map((id) => document.getElementById(id).textContent.trim()).join(' | '));
  // Buttons that cover each other, or a page or dialog that is wider than the screen.
  const layout = () => page.evaluate(() => {
    const found = [], boxes = [...document.querySelectorAll('.stage-button, .powerup-use, #menu-button')].map((el) => [el.id || el.getAttribute('aria-label'), el.getBoundingClientRect()]).filter(([, r]) => r.width);
    boxes.forEach(([a, p], i) => boxes.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) found.push(`${a} covers ${b}`); }));
    for (const el of [document.documentElement, ...document.querySelectorAll('dialog[open], dialog[open] *')]) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') found.push(`${el.id || el.className || el.tagName} is too wide`);
    return found;
  });
  const shoot = async (name) => {
    for (const problem of await layout()) errors.push(`${name}: ${problem}`);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    console.log(`${name}.png  ${await counters()}`);
  };

  if (process.argv.length > 2) {
    for (const s of (options.size ?? '1280x800').split(',')) {
      await size(s);
      await load(options);
      for (const key of options.keys ?? '') await page.keyboard.press(key);
      if (options.eval) console.log(JSON.stringify(await page.evaluate(options.eval)));
      if (options.open) await open(options.open);
      await sleep(Number(options.wait ?? 700));
      await shoot(`${options.planet ?? 'dirt'}${options.open ? `-${options.open}` : ''}-${s}`);
    }
  } else {
    await size('1280x800');
    for (const planet of Object.keys(PLANETS)) {
      await load({ planet, dirt: 'all', levels: 'auto:6,heavyMiner:1,terminal:1' });
      for (const key of '12345') await page.keyboard.press(key);
      await sleep(400);
      const active = await page.$$eval('.powerup-use[data-phase="active"]', (all) => all.length);
      if (active !== POWERUPS.length) errors.push(`${planet}: ${active} power-ups active`);
      await shoot(planet);
    }
    for (const s of ['1280x800', '390x844', '320x568', '667x375']) {
      await size(s);
      await load({ dirt: 'all', levels: 'auto:6' });
      await shoot(`stage-${s}`);
      for (const name of Object.keys(BUTTONS)) {
        await open(name);
        await sleep(60);
        if (name !== 'menu') await shoot(`${name}-${s}`);
        await page.keyboard.press('Escape');
      }
    }
  }
} finally {
  await browser?.close();
  server?.close();
  rmdirSync(LOCK);
}
console.log(`screenshots in ${OUT}`);
if (errors.length) { console.error(`PROBLEMS\n${[...new Set(errors)].join('\n')}`); process.exitCode = 1; }
