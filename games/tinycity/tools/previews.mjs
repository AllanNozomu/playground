#!/usr/bin/env node
// Thumbnails of every model kind for CATALOG.md: previews/<kind>.jpg (240×180).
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

const DIR = ROOT + 'previews', INDEX = DIR + '/index.json', W = 240, H = 180;
const all = process.argv.includes('--all');
mkdirSync(DIR, { recursive: true });
const prev = existsSync(INDEX) && !all ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};

// One model per kind: its largest real lot, variant 0, plains.
const specs = allKinds().map((kind) => {
  const [w, h] = sizesOf(kind).sort((a, b) => b[0] * b[1] - a[0] * a[1])[0];
  return { kind, w, h, v: 0, x: 10, y: 10, rot: 0, cut: 0, comm: false, floors: kind === 'big' ? 20 : 1 };
});

const page = `<!DOCTYPE html><html><body style="margin:0">${importMap()}
<script type="module">
import * as THREE from 'three';
import { getModel, makeMaterials, setBiome } from '/src/models.js';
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
window.__render = async (specs, prev) => {
  setBiome('plains');
  const out = [];
  for (const b of specs) {
    const model = getModel(b), parts = [];
    for (const k of ['plain', 'wall', 'glass']) if (model[k]) parts.push(model[k].attributes.position.array, model[k].attributes.color.array);
    const hash = await sha(parts);
    if (prev[b.kind] === hash) { out.push({ kind: b.kind, hash }); continue; }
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
    const radius = Math.max(0.5, size.length() / 2), midY = size.y / 2;
    const camera = new THREE.PerspectiveCamera(30, ${W} / ${H}, 0.05, 500);
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05;
    camera.position.set(0, midY + dist * 0.45, dist);
    camera.lookAt(0, midY, 0);
    renderer.render(scene, camera);
    out.push({ kind: b.kind, hash, jpg: renderer.domElement.toDataURL('image/jpeg', 0.82) });
  }
  return out;
};
window.__ready = true;
</script></body></html>`;

const t0 = performance.now();
const server = await serve({ '/__previews.html': page });
const browser = await launch();
const tab = await browser.newPage();
const errors = [];
tab.on('pageerror', (e) => errors.push(e.message));
await tab.goto(`${server.base}/__previews.html`, { waitUntil: 'networkidle0' });
await tab.waitForFunction(() => window.__ready, { timeout: 120000 });
const results = await tab.evaluate((s, p) => window.__render(s, p), specs, prev);
await browser.close();
server.close();

const index = {};
let drawn = 0;
for (const r of results) {
  index[r.kind] = r.hash;
  if (r.jpg) { writeFileSync(`${DIR}/${r.kind}.jpg`, Buffer.from(r.jpg.split(',')[1], 'base64')); drawn++; }
}
writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');
for (const e of errors) console.log('PAGE ERROR', e);
console.log(`previews: ${drawn} drawn, ${results.length - drawn} unchanged, in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(errors.length ? 1 : 0);
