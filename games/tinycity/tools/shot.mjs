#!/usr/bin/env node
// Screenshots in headless Chrome (never Firefox). From games/tinycity:
//
//   node tools/shot.mjs '<bug-report link>' [N,E,S,W]   the page at that view, per direction
//   node tools/shot.mjs --model=zoo:7:7:3[:floors],gym:2:1:0   single models on the turntable
//
//   --size=1280x800   viewport (default; --mobile is 390x844)
//
// Serves games/tinycity itself on a free port; only the link's query (?seed=…) is used,
// so links from any host work. Writes PNGs to tools/out/, and with more than one
// picture also tools/out/sheet.png, a single contact sheet to look at.
// Prints only the sheet's path then; the single pictures stay in tools/out/.
import { readFileSync, mkdirSync } from 'node:fs';
import { ROOT } from './lib/kinds.mjs';
import { serve, browser as launch } from './lib/serve.mjs';

const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const link = args.find((a) => /[?&]seed=/.test(a));
const dirs = (args.find((a) => /^[NESW](,[NESW])*$/.test(a)) || 'N').split(',');
const models = opt('model')?.split(',') || [];
const [vw, vh] = (args.includes('--mobile') ? '390x844' : opt('size') || '1280x800').split('x').map(Number);
if (!link && !models.length) { console.log('usage: node tools/shot.mjs <link> [N,E,S,W] | --model=kind:w:h:v'); process.exit(1); }
const OUT = ROOT + 'tools/out';
mkdirSync(OUT, { recursive: true });

const server = await serve(), base = server.base;
const browser = await launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.setViewport({ width: vw, height: vh });
const ready = async () => {
  await page.waitForSelector('#loading.hidden', { timeout: 300000 });
  await page.evaluate(() => document.querySelectorAll('.report').forEach((e) => e.remove())); // the "Startup took" box
};
const saved = [];

if (link) {
  const q = new URLSearchParams(link.slice(link.indexOf('?') + 1));
  for (const d of dirs) {
    q.set('dir', d);
    await page.goto(`${base}/?${q}`, { waitUntil: 'networkidle0' });
    await ready();
    await new Promise((r) => setTimeout(r, 2500));      // grow-in animations settle
    const f = `${OUT}/shot-${d}.png`;
    await page.screenshot({ path: f });
    saved.push(f);
  }
}

if (models.length) {                                   // the landmark dialog's turntable, full screen
  await page.setRequestInterception(true);
  page.on('request', (req) => req.url().endsWith('/src/main.js')
    ? req.respond({ status: 200, contentType: 'text/javascript', body: readFileSync(ROOT + 'src/main.js', 'utf8') + "\nwindow.__show = (b) => { window.__pv?.stop(); window.__el?.remove(); const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:99;background:#cfe3ef'; document.body.append(el); const p = new ModelPreview(el, view.mats); p.show(b); window.__pv = p; window.__el = el; };\n" })
    : req.continue());
  await page.goto(`${base}/?seed=meadowbrook&pop=10`, { waitUntil: 'networkidle0' });
  await ready();
  for (const m of models) {
    const [kind, w, h, v = 0, floors = 1] = m.split(':');
    await page.evaluate((b) => window.__show(b), { kind, w: +w, h: +h, v: +v, floors: +floors, x: 10, y: 10, rot: 0, cut: +v % 4 });
    await new Promise((r) => setTimeout(r, 2000));
    const f = `${OUT}/model-${m.replace(/:/g, '-')}.png`;
    await page.screenshot({ path: f });
    saved.push(f);
  }
}

if (saved.length > 1) {                                // one contact sheet: one picture to look at
  const cols = saved.length <= 4 ? 2 : 3, sheet = `${OUT}/sheet.png`, p = await browser.newPage();
  await p.setViewport({ width: 1400, height: 400 });
  await p.setContent(`<body style="margin:0;background:#ddd;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px">${saved.map((f) => `<figure style="margin:0;position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption style="position:absolute;left:6px;bottom:4px;font:12px sans-serif;background:#fffc;padding:1px 4px">${f.split('/').pop()}</figcaption></figure>`).join('')}</body>`);
  await p.screenshot({ path: sheet, fullPage: true });
  saved.push(sheet);
}
await browser.close();
server.close();
// One path to look at: the contact sheet when there are several pictures.
console.log(saved.length > 1 ? `${saved.at(-1)} (${saved.length - 1} pictures)` : saved[0]);
