// models.html: every model kind and reusable part, with search, the
// catalogue's facts (previews/catalog.json, written by tools/catalog.mjs) and a 3D
// view that turns on its own and can be orbited and zoomed.
// Link to one: models.html?kind=zoo or ?part=kiosk. The bug button's link also keeps
// size, v (variant), floors, comm (1 = commercial lot), biome and cam (camera position and target), to reopen
// the exact view: models.html?kind=house&size=1x1&v=7&floors=30&cam=1.2,3,2.1,0,1.5,0

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from './models.js';
import * as F from './figures.js';
import { VERSION } from './version.js';

const $ = (id) => document.getElementById(id);
const CATS = [['all', 'All'], ['landmark', 'Landmarks'], ['spread', 'Spread'], ['grown', 'Grown'], ['part', 'Parts']];
const CAT_NAME = { landmark: 'Landmark', spread: 'Spread building', grown: 'Grown building', part: 'Reusable part' };
const CAT_HELP = {
  landmark: 'A one-off building the city gets at a set population, listed in the landmark panel.',
  spread: 'A common building added many times as the city grows, kept apart from others of its kind.',
  grown: 'Built by the simulation itself, not from the population list.',
  part: 'Not a building: a piece many models draw inside their lots.',
};

// ---- data: one entry per item, with the text the search looks through
const data = await (await fetch('previews/catalog.json')).json();
const items = [
  ...data.kinds.map((k) => ({ id: 'kind:' + k.kind, cat: k.category, title: k.name, sub: k.kind, pic: `previews/${k.kind}.jpg`, k })),
  ...data.parts.map((p) => ({ id: 'part:' + p.name, cat: 'part', title: p.name, sub: p.group, pic: `previews/parts/${p.name}.jpg`, p })),
];
// The parts each kind draws, so a search for "kiosk" also finds the parks.
const partsOf = new Map();
for (const p of data.parts) for (const k of p.users) (partsOf.get(k) || partsOf.set(k, []).get(k)).push(p.name);
for (const it of items) {
  const x = it.k || it.p;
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
// The game's light (as src/preview.js).
function lit(scene) {
  scene.add(new THREE.HemisphereLight('#dff1ff', '#7a6a4f', 0.9));
  const sun = new THREE.DirectionalLight('#fff1d6', 2);
  sun.position.set(-3, 5, 4);
  scene.add(sun);
  return scene;
}
const scene = lit(new THREE.Scene());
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
// A group for model geometry ({plain, wall, glass}). Kinds keep their lot centred
// on the origin, with a plate of w×h tiles under them; parts are centred.
// Returns the group, the geometry it made (to dispose) and its framing.
function makeGroup(model, lot) {
  const g = new THREE.Group(), box = new THREE.Box3(), owned = [];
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
  const size = box.getSize(new THREE.Vector3());
  return { g, owned, frame: { radius: Math.max(0.06, size.length() / 2), midY: size.y / 2 } };
}
function showGeometry(model, lot) {
  clearModel();
  const made = makeGroup(model, lot);
  scene.add(made.g);
  shown = made.g; owned = made.owned; frame = made.frame;
}
// Same framing as the landmark turntable (src/preview.js): the whole thing, looking slightly down.
function aim(cam, fr) {
  const dist = fr.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05;
  cam.position.set(dist * 0.55, fr.midY + dist * 0.45, dist * 0.8);
  cam.lookAt(0, fr.midY, 0);
  return dist;
}
function resetView() {
  if (!frame) return;
  const dist = aim(camera, frame);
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
const opt = { size: 0, v: 0, floors: 1, biome: 'plains', comm: false };
// Homes and big blocks on a commercial lot (b.comm in growth.js) draw other designs:
// shops below, glass, the office towers. Only those two kinds look at it.
const hasComm = (it) => !!it.k && (it.k.kind === 'house' || it.k.kind === 'big');
function draw(keepView) {
  const it = current;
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
    showGeometry(M.getModel({ kind: it.k.kind, w, h, v: opt.v, floors, x: 10, y: 10, rot: 0, cut: opt.v % 4, comm: hasComm(it) && opt.comm }), { w, h });
  }
  if (!keepView) resetView();
}
// ---- styles: the variants grouped by the design they draw (models.js → look), one
// thumbnail each. Kinds that never call look only change colours, positions and angles.
const styleCache = new Map();
let styleRun = 0, styleGroups = null, styleNames = [], thumbR = null;
const lotOf = (it) => {
  const [w, h] = it.k.sizes[opt.size] || [1, 1];
  return { w, h, floors: it.k.kind === 'house' || it.k.kind === 'big' ? opt.floors : 1 };
};
const specOf = (it, v) => { const { w, h, floors } = lotOf(it); return { kind: it.k.kind, w, h, v, floors, x: 10, y: 10, rot: 0, cut: v % 4, comm: hasComm(it) && opt.comm }; };
// A small picture of one model, with its own renderer (kept, made on first use).
function thumb(model, lot) {
  if (!thumbR) {
    const c = Object.assign(document.createElement('canvas'), { width: 224, height: 168 });
    const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.toneMapping = THREE.NeutralToneMapping;
    thumbR = { c, r, scene: lit(new THREE.Scene()), cam: new THREE.PerspectiveCamera(30, 4 / 3, 0.01, 500) };
  }
  const made = makeGroup(model, lot), { c, r, scene: s, cam } = thumbR;
  s.add(made.g);
  aim(cam, made.frame);
  cam.near = Math.max(0.002, made.frame.radius / 200);
  cam.updateProjectionMatrix();
  r.render(s, cam);
  const url = c.toDataURL('image/png');
  s.remove(made.g);
  made.owned.forEach((g) => g.dispose());
  return url;
}
async function findStyles() {
  const it = current, run = ++styleRun;
  styleGroups = null;
  $('styles').hidden = !it.k;
  if (!it.k) return;
  const { w, h, floors } = lotOf(it), key = `${it.k.kind}|${w}x${h}|${floors}|${opt.biome}|${hasComm(it) && opt.comm ? 1 : 0}`;
  let found = styleCache.get(key);
  if (!found) {
    // The old thumbnails stay until the new ones are ready, so the page doesn't jump.
    $('stylesHead').textContent = 'Finding its styles…';
    const cancelled = () => run !== styleRun, lookOf = (v) => M.drawModel(new M.Builder(), specOf(it, v)).look;
    const byLook = new Map();
    if (lookOf(0)) {
      let t = performance.now();
      for (let v = 0; v < 64; v++) {
        const name = lookOf(v);
        (byLook.get(name) || byLook.set(name, []).get(name)).push(v);
        if (performance.now() - t > 30) {
          $('stylesHead').textContent = `Finding its styles… ${v + 1} of 64 variants`;
          await new Promise((r) => setTimeout(r));
          if (cancelled()) return;
          t = performance.now();
        }
      }
    }
    if (cancelled()) return;
    const names = [...byLook.keys()], groups = [...byLook.values()], pics = [];
    if (groups.length > 1) for (const g of groups) {
      pics.push(thumb(M.getModel(specOf(it, g[0])), { w, h }));
      await new Promise((r) => setTimeout(r));
      if (cancelled()) return;
    }
    found = { groups: groups.length ? groups : [[...Array(64).keys()]], names, pics };
    styleCache.set(key, found);
  }
  styleGroups = found.groups; styleNames = found.names;
  const n = found.groups.length;
  const head = $('stylesHead');
  head.replaceChildren(Object.assign(document.createElement('b'), { textContent: `${n} style${n === 1 ? '' : 's'}` }),
    Object.assign(document.createElement('span'), { textContent: n === 1
      ? ' · its 64 variants only change colours, and move or turn things (people, cars, trees).'
      : ' · each has variants that change colours and move or turn things. Pick one:' }));
  $('styleList').replaceChildren(...(n === 1 ? [] : found.groups.map((g, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'style' });
    b.dataset.style = String(i);
    b.append(Object.assign(document.createElement('img'), { src: found.pics[i], alt: '' }),
      Object.assign(document.createElement('span'), { textContent: found.names[i] }),
      Object.assign(document.createElement('small'), { textContent: `${g.length} variant${g.length === 1 ? '' : 's'}` }));
    b.addEventListener('click', () => { opt.v = g.includes(opt.v) ? g[(g.indexOf(opt.v) + 1) % g.length] : g[0]; $('vOut').value = opt.v; draw(true); markStyle(); });
    return b;
  })));
  markStyle();
}
// Highlights the style of the variant on show, and names it next to the variant number.
function markStyle() {
  const k = styleGroups ? styleGroups.findIndex((g) => g.includes(opt.v)) : -1;
  for (const b of $('styleList').children) b.setAttribute('aria-current', String(+b.dataset.style === k));
  $('vStyle').textContent = k >= 0 && styleGroups.length > 1
    ? `${styleNames[k]} · variant ${styleGroups[k].indexOf(opt.v) + 1} of ${styleGroups[k].length}` : '';
}

function controlsFor(it) {
  const isKind = !!it.k;
  $('sizeBox').hidden = !isKind || it.k.sizes.length < 2;
  $('variantBox').hidden = !isKind;
  $('floorsBox').hidden = !isKind || (it.k.kind !== 'house' && it.k.kind !== 'big');
  $('commBox').hidden = !hasComm(it);
  $('styles').classList.toggle('steady', !$('floorsBox').hidden);   // its style count changes with the floors
  if (isKind) {
    $('size').replaceChildren(...it.k.sizes.map(([w, h], i) => new Option(`${w}x${h}`, String(i))));
    opt.size = it.k.sizes.length - 1;
    for (let i = 0; i < it.k.sizes.length; i++) if (it.k.sizes[i][0] * it.k.sizes[i][1] > it.k.sizes[opt.size][0] * it.k.sizes[opt.size][1]) opt.size = i;
    $('size').value = String(opt.size);
    opt.floors = it.k.kind === 'big' ? 20 : 1;
    $('floors').min = it.k.kind === 'big' ? 5 : 1;
    $('floors').value = $('fOut').value = opt.floors;
    $('comm').checked = opt.comm = false;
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
  }
  info.replaceChildren(h, badge, help, dl);
}
// init (from a link): { size: '2x1', v, floors, biome, cam: [px, py, pz, tx, ty, tz] }.
function select(it, fromUrl, init = {}) {
  current = it;
  controlsFor(it);
  if (it.k) {
    const i = it.k.sizes.findIndex(([w, h]) => `${w}x${h}` === init.size);
    if (i >= 0) $('size').value = String(opt.size = i);
    if (Number.isInteger(init.v) && init.v >= 0 && init.v < 64) $('vOut').value = opt.v = init.v;
    if (init.floors > 0 && !$('floorsBox').hidden) $('floors').value = $('fOut').value = opt.floors = init.floors;
    if (init.comm && hasComm(it)) $('comm').checked = opt.comm = true;
  }
  if (['plains', 'desert', 'snow', 'beach'].includes(init.biome)) $('biome').value = opt.biome = init.biome;
  draw(false);
  if (init.cam?.length === 6 && init.cam.every(Number.isFinite)) {   // the reported view, held still
    camera.position.set(...init.cam.slice(0, 3));
    controls.target.set(...init.cam.slice(3));
    controls.update();
    if (controls.autoRotate) $('spin').click();
  }
  findStyles();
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
$('size').addEventListener('change', () => { opt.size = +$('size').value; draw(false); findStyles(); });
// − / + walk every variant of one style, then the next style (wrapping round), once the
// styles are known; the raw number (v=…) stays in links and bug reports.
const variant = (d) => {
  const order = styleGroups ? styleGroups.flat() : [], i = order.indexOf(opt.v);
  opt.v = i >= 0 ? order[(i + d + order.length) % order.length] : (opt.v + d + 64) % 64;
  $('vOut').value = opt.v; draw(true); markStyle();
};
$('vPrev').addEventListener('click', () => variant(-1));
$('vNext').addEventListener('click', () => variant(1));
// While dragging, the camera stays put (the height changes every step); it frames
// the building again on release.
$('floors').addEventListener('input', () => { opt.floors = +$('floors').value; $('fOut').value = opt.floors; draw(true); findStyles(); });
$('floors').addEventListener('change', () => resetView());
$('comm').addEventListener('change', () => { opt.comm = $('comm').checked; draw(true); findStyles(); });
$('biome').addEventListener('change', () => { opt.biome = $('biome').value; draw(true); findStyles(); });
$('spin').addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  $('spin').setAttribute('aria-pressed', String(controls.autoRotate));
  $('spin').textContent = controls.autoRotate ? 'Rotating' : 'Still';
});
$('reset').addEventListener('click', () => resetView());

// ---- bug button: copies what it takes to see the same model again, with a link
// that opens it there (the same idea as the game's bug button).
function pageLink() {
  const it = current, [type, name] = it.id.split(':'), r = (x) => Math.round(x * 1000) / 1000;
  const q = new URLSearchParams({ [type]: name });
  if (it.k) {
    const { w, h, floors } = lotOf(it);
    q.set('size', `${w}x${h}`); q.set('v', String(opt.v));
    if (!$('floorsBox').hidden) q.set('floors', String(floors));
    if (hasComm(it) && opt.comm) q.set('comm', '1');
  }
  if (opt.biome !== 'plains') q.set('biome', opt.biome);
  q.set('cam', [...camera.position.toArray(), ...controls.target.toArray()].map(r).join(','));
  return `${location.origin}${location.pathname}?${q}`;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
    return ok;
  }
}
function toast(text) {
  const note = Object.assign(document.createElement('div'), { className: 'copied', textContent: text });
  document.body.append(note);
  setTimeout(() => { note.style.opacity = '0'; setTimeout(() => note.remove(), 400); }, 1800);
}
$('bugBtn').addEventListener('click', async () => {
  const it = current, p = camera.position, t = controls.target, f = (x) => x.toFixed(2);
  const lines = ['TinyCity model bug report', `Version: ${VERSION}`];
  if (it.k) {
    const { w, h, floors } = lotOf(it), k = styleGroups ? styleGroups.findIndex((g) => g.includes(opt.v)) : -1;
    lines.push(`Model: ${it.title} (${it.k.kind}), ${CAT_NAME[it.cat].toLowerCase()}`,
      `Size: ${w}x${h}`, `Variant: ${opt.v}`,
      `Style: ${k >= 0 && styleGroups.length > 1 ? `${styleNames[k]} (${k + 1} of ${styleGroups.length})` : styleGroups ? 'the only one' : 'not worked out yet'}`);
    if (!$('floorsBox').hidden) lines.push(`Floors: ${floors}`);
    if (hasComm(it)) lines.push(`Commercial: ${opt.comm ? 'yes' : 'no'}`);
  } else lines.push(`Part: ${it.p.name} (${it.p.group}, src/${it.p.file})`);
  lines.push(`Terrain: ${opt.biome}`, `View: camera at ${f(p.x)}, ${f(p.y)}, ${f(p.z)} looking at ${f(t.x)}, ${f(t.y)}, ${f(t.z)}`, `Link: ${pageLink()}`);
  const text = lines.join('\n'), ok = await copyText(text);
  toast(ok ? 'Bug details copied: paste them in your report' : 'Could not copy');
  if (!ok) console.log(text);
});

// ---- start: the item in the URL, else the first landmark
const q = new URLSearchParams(location.search);
const want = q.get('kind') ? 'kind:' + q.get('kind') : q.get('part') ? 'part:' + q.get('part') : null;
if (q.get('q')) $('q').value = q.get('q');
fit();
const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined);
select(items.find((i) => i.id === want) || items[0], true, {
  size: q.get('size'), v: num('v'), floors: num('floors'), biome: q.get('biome'), comm: q.get('comm') === '1',
  cam: q.get('cam')?.split(',').map(Number),
});
