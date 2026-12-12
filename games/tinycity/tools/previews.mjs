#!/usr/bin/env node
// Pictures for CATALOG.md (400×300): every model kind, previews/<kind>.jpg, and every
// reusable part (tools/lib/parts.mjs: people, vehicles, animals, plants, furniture),
// previews/parts/<name>.jpg; and every road and bridge type (tools/lib/roads.mjs),
// previews/roads/<name>.jpg, as close-ups of a real grown city in the game page.
// Roads are retaken only when the code that grows or draws them changed.
// From games/tinycity:  node tools/previews.mjs [--all]
//
// Headless Chrome (never Firefox) on a tiny generated page that imports
// src/models.js: no city is grown. Lighting and framing match the landmark
// turntable (src/preview.js), at a fixed 3/4 angle. Only kinds whose geometry
// changed since the last run are redrawn (hashes in previews/index.json), so
// git only sees pictures of models that changed; --all redraws everything.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { allKinds, sizesOf, ROOT } from './lib/kinds.mjs';
import { serve, browser as launch, importMap } from './lib/serve.mjs';
import { PARTS } from './lib/parts.mjs';
import { ROADS, CITY, find } from './lib/roads.mjs';
import { createHash } from 'node:crypto';

const DIR = ROOT + 'previews', INDEX = DIR + '/index.json', W = 400, H = 300;
const all = process.argv.includes('--all');
mkdirSync(DIR + '/parts', { recursive: true });
mkdirSync(DIR + '/roads', { recursive: true });
const prev = existsSync(INDEX) && !all ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};

// One model per kind: its largest real lot, variant 0, plains.
const specs = allKinds().map((kind) => {
  const [w, h] = sizesOf(kind).sort((a, b) => b[0] * b[1] - a[0] * a[1])[0];
  return { kind, w, h, v: 0, x: 10, y: 10, rot: 0, cut: 0, comm: false, floors: kind === 'big' ? 20 : 1 };
});

// models.js keeps its helpers private: serve a copy that also exports the ones the
// parts list draws (in memory only; the file on disk is never changed).
const modelsSrc = readFileSync(ROOT + 'src/models.js', 'utf8');
const exposed = ['Builder', 'figD', ...new Set(PARTS.filter((p) => p.file === 'models.js').map((p) => p.name))];
const exposeJs = modelsSrc + `\nexport { ${exposed.join(', ')} };\n`;
const parts = PARTS.map((p) => ({ key: 'part:' + p.name, name: p.name, draw: p.draw }));

const page = `<!DOCTYPE html><html><body style="margin:0">${importMap()}
<script type="module">
import * as THREE from 'three';
import * as M from '/src/models-expose.js';
import * as F from '/src/figures.js';
const { getModel, makeMaterials, setBiome } = M;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(${W}, ${H});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setClearColor('#cfe3ef');
document.body.append(renderer.domElement);
const mats = makeMaterials();
const sha = async (parts) => {
  const d = await crypto.subtle.digest('SHA-1', new Blob(parts).size ? await new Blob(parts).arrayBuffer() : new ArrayBuffer(0));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
};
// Same scene and framing as ModelPreview.show (src/preview.js), at a fixed angle.
// Items are model kinds ({ kind, ... }) or parts ({ key, draw }): a part is drawn
// with a fresh Builder from its sample call. Small things get a closer camera.
window.__render = async (specs, prev) => {
  setBiome('plains');
  const out = [];
  for (const b of specs) {
    const key = b.key || b.kind;
    let model;
    if (b.draw) { const B = new M.Builder(); new Function('B', 'D', 'F', 'M', b.draw)(B, M.figD(B), F, M); model = B.build(); }
    else model = getModel(b);
    const parts = [];
    for (const k of ['plain', 'wall', 'glass']) if (model[k]) parts.push(model[k].attributes.position.array, model[k].attributes.color.array);
    const hash = await sha(parts);
    if (prev[key] === hash) { out.push({ key, hash }); continue; }
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#dff1ff', '#7a6a4f', 0.9));
    const sun = new THREE.DirectionalLight('#fff1d6', 2);
    sun.position.set(-3, 5, 4);
    scene.add(sun);
    const spin = new THREE.Group(), box = new THREE.Box3();
    for (const k of ['plain', 'wall', 'glass']) {
      if (!model[k]) continue;
      model[k].computeBoundingBox();
      box.union(model[k].boundingBox);
      spin.add(new THREE.Mesh(model[k], mats[k]));
    }
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    for (const m of spin.children) m.position.set(-center.x, -box.min.y, -center.z);
    spin.rotation.y = 0.6;                                 // a 3/4 view
    scene.add(spin);
    const radius = Math.max(b.draw ? 0.05 : 0.5, size.length() / 2), midY = size.y / 2;
    const camera = new THREE.PerspectiveCamera(30, ${W} / ${H}, 0.05, 500);
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05;
    camera.position.set(0, midY + dist * 0.45, dist);
    camera.lookAt(0, midY, 0);
    renderer.render(scene, camera);
    out.push({ key, hash, jpg: renderer.domElement.toDataURL('image/jpeg', 0.82) });
  }
  return out;
};
window.__ready = true;
</script></body></html>`;

const t0 = performance.now();
const server = await serve({ '/__previews.html': page, '/src/models-expose.js': exposeJs });
const browser = await launch();
const tab = await browser.newPage();
const errors = [];
tab.on('pageerror', (e) => errors.push(e.message));
await tab.goto(`${server.base}/__previews.html`, { waitUntil: 'networkidle0' });
await tab.waitForFunction(() => window.__ready, { timeout: 120000 });
const results = await tab.evaluate((s, p) => window.__render(s, p), [...specs, ...parts], prev);
await tab.close();

// Roads and bridges: one page load per population, then a close-up of each spot
// with the UI hidden. 800×600 shrunk to 400×300.
const roadsHash = createHash('sha1').update(['growth.js', 'tiers.js', 'rng.js', 'renderer.js', 'figures.js', 'main.js']
  .map((f) => readFileSync(ROOT + 'src/' + f)).join('\0') + JSON.stringify(ROADS)).digest('hex').slice(0, 16);
let roadsDrawn = 0;
if (prev.roads !== roadsHash || ROADS.some((r) => !existsSync(`${DIR}/roads/${r.name}.jpg`))) {
  const spots = find(), road = await browser.newPage();
  road.on('pageerror', (e) => errors.push(e.message));
  await road.setViewport({ width: 800, height: 600 });
  await road.setRequestInterception(true);
  road.on('request', (req) => req.url().endsWith('/src/main.js')
    ? req.respond({ status: 200, contentType: 'text/javascript', body: readFileSync(ROOT + 'src/main.js', 'utf8') + '\nwindow.__look = (x, y, z, d) => { for (const g of view.chunks) g.visible = false; view.animGroup.visible = false; showView(x, y, z, d); };\n' })
    : req.continue());
  for (const pop of [...new Set(ROADS.map((r) => r.pop))]) {
    await road.goto(`${server.base}/?seed=${CITY.seed}&biome=${CITY.biome}&pop=${pop}`, { waitUntil: 'networkidle0' });
    await road.waitForSelector('#loading.hidden', { timeout: 300000 });
    await road.addStyleTag({ content: 'body > :not(canvas) { display: none !important }' });
    await new Promise((r) => setTimeout(r, 2500));                  // grow-in animations settle
    for (const r of ROADS.filter((r) => r.pop === pop)) {
      if (!spots[r.name]) { errors.push(`no ${r.name} in ${CITY.seed} at ${pop}`); continue; }
      await road.evaluate((x, y, z) => window.__look(x, y, z, 'N'), ...spots[r.name], r.zoom);
      await new Promise((r) => setTimeout(r, 1200));                // chunks near the camera redraw
      await road.screenshot({ path: `${DIR}/roads/${r.name}.jpg`, type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 800, height: 600, scale: 0.5 } });
      roadsDrawn++;
    }
  }
}
await browser.close();
server.close();

const index = { roads: roadsHash };
let drawn = 0;
for (const r of results) {
  index[r.key] = r.hash;
  const file = r.key.startsWith('part:') ? `${DIR}/parts/${r.key.slice(5)}.jpg` : `${DIR}/${r.key}.jpg`;
  if (r.jpg) { writeFileSync(file, Buffer.from(r.jpg.split(',')[1], 'base64')); drawn++; }
}
writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');
for (const e of errors) console.log('PAGE ERROR', e);
console.log(`previews: ${drawn} drawn, ${roadsDrawn} road pictures, ${results.length - drawn} unchanged, in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(errors.length ? 1 : 0);
