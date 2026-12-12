// models.html: every model kind, reusable part and road type, with search, the
// catalogue's facts (previews/catalog.json, written by tools/catalog.mjs) and a 3D
// view that turns on its own and can be orbited and zoomed.
// Link to one: models.html?kind=zoo, ?part=kiosk or ?road=dirt.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './models.js';
import * as F from './figures.js';

const $ = (id) => document.getElementById(id);
const CATS = [['all', 'All'], ['landmark', 'Landmarks'], ['spread', 'Spread'], ['grown', 'Grown'], ['part', 'Parts'], ['road', 'Roads']];
const CAT_NAME = { landmark: 'Landmark', spread: 'Spread building', grown: 'Grown building', part: 'Reusable part', road: 'Road or bridge' };
const CAT_HELP = {
  landmark: 'A one-off building the city gets at a set population, listed in the landmark panel.',
  spread: 'A common building added many times as the city grows, kept apart from others of its kind.',
  grown: 'Built by the simulation itself, not from the population list.',
  part: 'Not a building: a piece many models draw inside their lots.',
  road: 'Drawn as part of the ground, not as a model: a picture from a grown city.',
};

// ---- data: one entry per item, with the text the search looks through
const data = await (await fetch('previews/catalog.json')).json();
const items = [
  ...data.kinds.map((k) => ({ id: 'kind:' + k.kind, cat: k.category, title: k.name, sub: k.kind, pic: `previews/${k.kind}.jpg`, k })),
  ...data.parts.map((p) => ({ id: 'part:' + p.name, cat: 'part', title: p.name, sub: p.group, pic: `previews/parts/${p.name}.jpg`, p })),
  ...data.roads.map((r) => ({ id: 'road:' + r.name, cat: 'road', title: r.label, sub: 'road', pic: `previews/roads/${r.name}.jpg`, r })),
];
// The parts each kind draws, so a search for "kiosk" also finds the parks.
const partsOf = new Map();
for (const p of data.parts) for (const k of p.users) (partsOf.get(k) || partsOf.set(k, []).get(k)).push(p.name);
for (const it of items) {
  const x = it.k || it.p || it.r;
  it.text = [it.title, it.sub, CAT_NAME[it.cat], ...Object.values(x).flat().map(String), ...(it.k ? partsOf.get(it.k.kind) || [] : [])].join(' ').toLowerCase();
}

// ---- list, search and category filter
let cat = 'all', current = null;
$('cats').replaceChildren(...CATS.map(([id, label]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.cat = id;
  b.textContent = `${label} ${id === 'all' ? items.length : items.filter((i) => i.cat === id).length}`;
  b.addEventListener('click', () => { cat = id; renderList(); });
  return b;
}));
function renderList() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => (cat === 'all' || i.cat === cat) && words.every((w) => i.text.includes(w)));
  for (const b of $('cats').children) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
  $('list').replaceChildren(...shown.map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.setAttribute('aria-current', String(it === current));
    const img = Object.assign(document.createElement('img'), { src: it.pic, alt: '', loading: 'lazy' });
    const t = Object.assign(document.createElement('span'), { className: 'card-title', textContent: it.title });
    const s = Object.assign(document.createElement('span'), { className: 'card-sub', textContent: it.k ? `${it.k.first === '–' ? CAT_NAME[it.cat] : 'from ' + it.k.first} · ${it.k.sizes.map((w) => w.join('x')).join(', ')}` : it.sub });
    b.append(img, t, s);
    b.addEventListener('click', () => select(it));
    return b;
  }));
  if (!shown.length) $('list').textContent = 'Nothing matches.';
}
$('q').addEventListener('input', renderList);

// ---- 3D view: the game's materials and light, orbit and zoom, a lot plate for scale
const canvas = $('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#dff1ff', '#7a6a4f', 0.9));
const sun = new THREE.DirectionalLight('#fff1d6', 2);
sun.position.set(-3, 5, 4);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.6;
const mats = M.makeMaterials();
let shown = null, owned = [], frame = null;   // shown: the group in the scene; owned: geometry to dispose

function clearModel() {
  if (shown) scene.remove(shown);
  for (const g of owned) g.dispose();
  shown = null; owned = [];
}
// Puts model geometry ({plain, wall, glass}) in the scene. Kinds keep their lot
// centred on the origin, with a plate of w×h tiles under them; parts are centred.
function showGeometry(model, lot) {
  clearModel();
  const g = new THREE.Group(), box = new THREE.Box3();
  for (const k of ['plain', 'wall', 'glass']) {
    if (!model[k]) continue;
    model[k].computeBoundingBox();
    box.union(model[k].boundingBox);
    g.add(new THREE.Mesh(model[k], mats[k]));
  }
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.1, 0, -0.1), new THREE.Vector3(0.1, 0.1, 0.1));
  const c = box.getCenter(new THREE.Vector3());
  if (lot) {
    for (const m of g.children) m.position.y = -box.min.y;
    const plate = new THREE.BoxGeometry(lot.w, 0.02, lot.h), lines = [];
    owned.push(plate);
    const pm = new THREE.Mesh(plate, new THREE.MeshLambertMaterial({ color: '#cfd6c6' }));
    pm.position.y = -0.012;
    g.add(pm);
    for (let i = 0; i <= lot.w; i++) lines.push(i - lot.w / 2, -0.001, -lot.h / 2, i - lot.w / 2, -0.001, lot.h / 2);
    for (let j = 0; j <= lot.h; j++) lines.push(-lot.w / 2, -0.001, j - lot.h / 2, lot.w / 2, -0.001, j - lot.h / 2);
    const lg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    owned.push(lg);
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#9aa596' })));
    box.min.x = Math.min(box.min.x, -lot.w / 2); box.max.x = Math.max(box.max.x, lot.w / 2);
    box.min.z = Math.min(box.min.z, -lot.h / 2); box.max.z = Math.max(box.max.z, lot.h / 2);
    box.max.y -= box.min.y; box.min.y = 0;
  } else {
    for (const m of g.children) m.position.set(-c.x, -box.min.y, -c.z);
    box.translate(new THREE.Vector3(-c.x, -box.min.y, -c.z));
  }
  scene.add(g);
  shown = g;
  const size = box.getSize(new THREE.Vector3());
  frame = { radius: Math.max(0.06, size.length() / 2), midY: size.y / 2 };
}
// Same framing as the landmark turntable (src/preview.js): the whole thing, looking slightly down.
function resetView() {
  if (!frame) return;
  const dist = frame.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05;
  camera.position.set(dist * 0.55, frame.midY + dist * 0.45, dist * 0.8);
  controls.target.set(0, frame.midY, 0);
  controls.minDistance = frame.radius * 0.3;
  controls.maxDistance = dist * 4;
  camera.near = Math.max(0.002, frame.radius / 200);
  camera.updateProjectionMatrix();
  controls.update();
}
function fit() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(fit).observe($('view'));
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

// ---- the selected item: model options, drawing, facts
const opt = { size: 0, v: 0, floors: 1, biome: 'plains' };
function draw(keepView) {
  const it = current;
  $('roadPic').hidden = it.cat !== 'road';
  canvas.hidden = it.cat === 'road';
  $('hint').hidden = it.cat === 'road';
  if (it.cat === 'road') { clearModel(); $('roadPic').src = it.pic; $('roadPic').alt = it.title; return; }
  M.setBiome(opt.biome);
  if (it.p) {
    const B = new M.Builder();
    new Function('B', 'D', 'F', 'M', it.p.draw)(B, M.figD(B), F, M);
    const model = B.build();
    showGeometry(model, null);
    owned.push(...Object.values(model).filter(Boolean));
  } else {
    const [w, h] = it.k.sizes[opt.size] || [1, 1];
    const floors = it.k.kind === 'house' || it.k.kind === 'big' ? opt.floors : 1;
    showGeometry(M.getModel({ kind: it.k.kind, w, h, v: opt.v, floors, x: 10, y: 10, rot: 0, cut: opt.v % 4, comm: false }), { w, h });
  }
  if (!keepView) resetView();
}
function controlsFor(it) {
  const isKind = !!it.k;
  $('controls').hidden = it.cat === 'road';
  $('sizeBox').hidden = !isKind || it.k.sizes.length < 2;
  $('variantBox').hidden = !isKind;
  $('floorsBox').hidden = !isKind || (it.k.kind !== 'house' && it.k.kind !== 'big');
  if (isKind) {
    $('size').replaceChildren(...it.k.sizes.map(([w, h], i) => new Option(`${w}x${h}`, String(i))));
    opt.size = it.k.sizes.length - 1;
    for (let i = 0; i < it.k.sizes.length; i++) if (it.k.sizes[i][0] * it.k.sizes[i][1] > it.k.sizes[opt.size][0] * it.k.sizes[opt.size][1]) opt.size = i;
    $('size').value = String(opt.size);
    opt.floors = it.k.kind === 'big' ? 20 : 1;
    $('floors').min = it.k.kind === 'big' ? 5 : 1;
    $('floors').value = $('fOut').value = opt.floors;
  }
}
function fact(dl, label, value) {
  if (value === undefined || value === '' || value === '–') return;
  const dt = document.createElement('dt'), dd = document.createElement('dd');
  dt.textContent = label;
  if (value instanceof Node) dd.append(value); else dd.textContent = value;
  dl.append(dt, dd);
}
// Names as links that open that kind or part.
function links(type, names) {
  const span = document.createElement('span');
  names.forEach((k, i) => {
    const target = items.find((x) => x.id === `${type}:${k}`);
    if (i) span.append(', ');
    if (!target) { span.append(k); return; }
    const a = Object.assign(document.createElement('a'), { href: `?${type}=${k}`, textContent: target.title });
    a.addEventListener('click', (e) => { e.preventDefault(); select(target); });
    span.append(a);
  });
  return span;
}
function renderInfo(it) {
  const info = $('info');
  const h = Object.assign(document.createElement('h2'), { textContent: it.title });
  const badge = Object.assign(document.createElement('p'), { className: 'badge ' + it.cat, textContent: CAT_NAME[it.cat] });
  const help = Object.assign(document.createElement('p'), { className: 'help', textContent: CAT_HELP[it.cat] });
  const dl = document.createElement('dl');
  if (it.k) {
    const k = it.k;
    fact(dl, 'Kind', k.kind);
    fact(dl, 'First appears', k.first === '–' ? undefined : `${k.first} inhabitants`);
    fact(dl, 'Sizes', k.sizes.map((w) => w.join('x')).join(', ') + ' tiles');
    fact(dl, 'Stages', k.stages);
    fact(dl, 'Placed', k.place);
    fact(dl, 'Terrain', k.terrain);
    fact(dl, 'Rules', k.flags);
    fact(dl, 'How many at 10k / 100k / 1M', k.counts);
    fact(dl, 'Spacing at 1M', k.spacing === '–' ? undefined : `${k.spacing} tiles to the nearest one`);
    fact(dl, 'Never placed by 1M', k.missing);
    if (partsOf.has(k.kind)) fact(dl, 'Shared parts it uses', links('part', partsOf.get(k.kind)));
  } else if (it.p) {
    const p = it.p;
    fact(dl, 'Group', p.group);
    fact(dl, 'Defined in', `src/${p.file}`);
    fact(dl, `Drawn by ${p.users.length} building kind${p.users.length === 1 ? '' : 's'}`, p.users.length ? links('kind', p.users) : undefined);
    fact(dl, 'Street life', p.street ? 'also drawn on roads, pavements or fields' : undefined);
    const code = Object.assign(document.createElement('code'), { textContent: p.draw });
    fact(dl, 'Sample call (drawn here)', code);
  } else {
    fact(dl, 'What it is', it.r.note);
    fact(dl, 'Pictured at', `${it.r.pop.toLocaleString('en')} inhabitants`);
  }
  info.replaceChildren(h, badge, help, dl);
}
function select(it, fromUrl) {
  current = it;
  controlsFor(it);
  draw(false);
  renderInfo(it);
  renderList();
  const [type, name] = it.id.split(':');
  if (!fromUrl) history.replaceState(null, '', `?${type}=${encodeURIComponent(name)}`);
  // Bring the card into view inside the list only (on phones the list doesn't scroll).
  const L = $('list'), card = L.querySelector('.card[aria-current="true"]');
  if (card && L.scrollHeight > L.clientHeight + 1 && (card.offsetTop < L.scrollTop || card.offsetTop + card.offsetHeight > L.scrollTop + L.clientHeight))
    L.scrollTop = card.offsetTop - 10;
}

// ---- controls
$('size').addEventListener('change', () => { opt.size = +$('size').value; draw(false); });
const variant = (d) => { opt.v = (opt.v + d + 64) % 64; $('vOut').value = opt.v; draw(true); };
$('vPrev').addEventListener('click', () => variant(-1));
$('vNext').addEventListener('click', () => variant(1));
$('floors').addEventListener('input', () => { opt.floors = +$('floors').value; $('fOut').value = opt.floors; draw(false); });
$('biome').addEventListener('change', () => { opt.biome = $('biome').value; draw(true); });
$('spin').addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  $('spin').setAttribute('aria-pressed', String(controls.autoRotate));
  $('spin').textContent = controls.autoRotate ? 'Rotating' : 'Still';
});
$('reset').addEventListener('click', () => resetView());

// ---- start: the item in the URL, else the first landmark
const q = new URLSearchParams(location.search);
const want = q.get('kind') ? 'kind:' + q.get('kind') : q.get('part') ? 'part:' + q.get('part') : q.get('road') ? 'road:' + q.get('road') : null;
if (q.get('q')) $('q').value = q.get('q');
fit();
select(items.find((i) => i.id === want) || items[0], true);
