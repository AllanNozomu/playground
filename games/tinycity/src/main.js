import { City, cityStats, isLandmark, BIOMES, N } from './growth.js';
import { setBiome } from './models.js';
import { CityView, MAX_ZOOM } from './renderer.js';
import { ModelPreview } from './preview.js';
import { VERSION } from './version.js';
import { TIERS, tierIndex, reach, SPECIALS } from './tiers.js';

// Startup timing: the first statement runs once every module has downloaded.
const T = { scripts: performance.now() };

const MAX_POP = 1_000_000;
const $ = (id) => document.getElementById(id);
const ui = {
  pop: $('pop'), slider: $('slider'), minus: $('minus'), plus: $('plus'),
  seed: $('seed'), newSeed: $('newSeed'), biome: $('biome'), compass: $('compass'),
  tierName: $('tierName'), tierBlurb: $('tierBlurb'), loading: $('loading'),
  sHomes: $('sHomes'), sLand: $('sLand'), sTall: $('sTall'), sFarms: $('sFarms'),
  landmarks: $('landmarks'), landmarksBtn: $('landmarksBtn'), landmarkList: $('landmarkList'), landmarkNone: $('landmarkNone'),
  landmarkSoon: $('landmarkSoon'), landmarkSoonHead: $('landmarkSoonHead'),
  lmDialog: $('lmDialog'), lmTitle: $('lmTitle'), lmBuilt: $('lmBuilt'),
};

const LANDMARK_NAMES = {
  parish: 'Parish church', hotel: 'Hotel', localschool: 'Neighbourhood school', coalmine: 'Coal mine', quarry: 'Stone quarry',
  townhall: 'Town hall', firestation: 'Fire station', police: 'Police station', postoffice: 'Post office', gasstation: 'Gas station', kombini: 'Kombini', drugstore: 'Drugstore', centralpark: 'Central park',
  bigpark: 'Big park', station: 'Train station', tvtower: 'TV tower', powerplant: 'Power plant',
  needle: 'Needle tower', latticetower: 'Lattice tower', skyspire: 'Sky spire',
  watertower: 'Water tower', market: 'Market hall', ferriswheel: 'Ferris wheel', amusementpark: 'Amusement park',
  parkinglot: 'Parking lot', busstation: 'Bus station', waterpark: 'Water park', cathedral: 'Cathedral', zoo: 'Zoo', racecourse: 'Racecourse', circuit: 'Racing circuit', karttrack: 'Kart track', bigstadium: 'Grand stadium', club: 'Club', forestpark: 'Forest park', lakepark: 'Lake park', botanicgarden: 'Botanical garden', railterminal: 'Rail terminal', ballpark: 'Ballpark', launchsite: 'Space launch site', observatory: 'Space observatory', circus: 'Circus',
  spahotel: 'Spa hotel', athletics: 'Athletics stadium', lumbercamp: 'Lumber camp', sawmill: 'Sawmill', suspensionbridge: 'Suspension bridge', oilrefinery: 'Oil refinery', oilrig: 'Oil platform', marina: 'Marina', seaport: 'Seaport', skiresort: 'Ski resort',
};
const TOWNHALL_NAMES = { 1: 'Town hall', 2: 'Town hall', 4: 'City hall', 9: 'Town hall palace' }; // by lot area
const PORT_NAMES = { 4: 'Dockyard', 12: 'Harbour', 21: 'Harbour' }; // by lot area
const AIRPORT_NAMES = { 21: 'Airfield', 35: 'Airport', 49: 'Airport', 77: 'International airport' }; // by lot area
const landmarkName = (b) => b.kind === 'townhall' ? TOWNHALL_NAMES[b.w * b.h]
  : b.kind === 'airport' ? AIRPORT_NAMES[b.w * b.h]
  : b.kind === 'port' ? PORT_NAMES[b.w * b.h]
  : LANDMARK_NAMES[b.kind] || b.kind.charAt(0).toUpperCase() + b.kind.slice(1);

const store = {
  get(k, d) { try { return localStorage.getItem('tinycity.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tinycity.' + k, String(v)); } catch { /* private mode */ } },
};

let tv = performance.now();
const view = new CityView($('view'));
T.webgl = performance.now() - tv;
const params = new URLSearchParams(location.search);
let seed = params.get('seed') || store.get('seed', 'meadowbrook');
let pop = clampPop(Number(params.get('pop') || store.get('pop', 40)));
// Map type: plains, desert, snow or beach (?biome=desert), remembered like the seed.
let biome = params.get('biome') || store.get('biome', 'plains');
if (!BIOMES.includes(biome)) biome = 'plains';
setBiome(biome);
let city = new City(seed, biome);

function clampPop(n) {
  return Number.isFinite(n) ? Math.min(MAX_POP, Math.max(1, Math.round(n))) : 1;
}
const toSlider = (p) => Math.round((Math.log10(p) / 6) * 1000);
const fromSlider = (v) => clampPop(10 ** ((v / 1000) * 6));
const fmt = (n) => n.toLocaleString('en-US');

function render() {
  const st = city.growTo(pop);
  view.sync(st);
  const t = TIERS[tierIndex(pop)];
  ui.tierName.textContent = t.name;
  ui.tierBlurb.textContent = t.blurb;
  const s = cityStats(st);
  ui.sHomes.textContent = fmt(s.homes);
  ui.sLand.textContent = fmt(s.landmarks);
  ui.sTall.textContent = `${s.tallest} floor${s.tallest === 1 ? '' : 's'}`;
  ui.sFarms.textContent = fmt(s.farms);
  // The selected landmark is gone when the city shrinks below the point it was built.
  if (selected !== null && !(st.buildings[selected] && isLandmark(st.buildings[selected]))) closeLandmark();
  if (!ui.landmarks.hidden) renderLandmarks(st);
  if (!$('stats').hidden) renderStats(st);
}

// Landmarks in the order they were built, each with the population it arrived at.
function renderLandmarks(st) {
  const rows = [];
  for (const b of st.buildings) {
    if (!isLandmark(b)) continue;
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    if (b.id === selected) btn.setAttribute('aria-current', 'true');
    const name = document.createElement('span');
    name.textContent = landmarkName(b);
    const at = document.createElement('span');
    at.className = 'at';
    at.textContent = fmt(b.builtAt);
    btn.append(name, at);
    btn.addEventListener('click', () => selectLandmark(b));
    li.append(btn);
    rows.push(li);
  }
  ui.landmarkList.replaceChildren(...rows);
  ui.landmarkNone.hidden = rows.length > 0;
  // The next few landmarks still to come on this map type (not the whole list), with
  // the population each one arrives at. Later stages of a built one don't count.
  const have = new Set(st.buildings.map((b) => b.kind)), soon = [];
  for (const s of [...SPECIALS].sort((a, b) => a.at - b.at)) {
    if (soon.length === 3) break;
    if (s.at <= st.pop || s.retire || s.dockGrow || !isLandmark(s) || have.has(s.kind) || soon.some((o) => o.kind === s.kind)) continue;
    if ((s.only && !s.only.includes(st.biome)) || s.not?.includes(st.biome)) continue;
    soon.push(s);
  }
  ui.landmarkSoon.replaceChildren(...soon.map((s) => {
    const li = document.createElement('li'), name = document.createElement('span'), at = document.createElement('span');
    name.textContent = landmarkName({ kind: s.kind, w: s.w || 1, h: s.h || 1 });
    at.className = 'at';
    at.textContent = fmt(s.at);
    li.append(name, at);
    return li;
  }));
  ui.landmarkSoon.hidden = ui.landmarkSoonHead.hidden = soon.length === 0;
}

// The statistics panel: counts of buildings by kind, and of what the street life
// shows (traffic, boats, animals, people outdoors, trains).
const STAT_GROUPS = [
  ['Living', [
    ['Inhabitants', (st) => st.pop],
    ['Houses', (st, n) => n((b) => (b.kind === 'house' && b.floors <= 2) || b.kind === 'house2' || b.kind === 'lhouse' || b.kind === 'mansion')],
    ['Apartment blocks', (st, n) => n((b) => (b.kind === 'house' && b.floors >= 3 && b.floors < 15) || b.kind === 'big')],
    ['Skyscrapers', (st, n) => n((b) => b.kind === 'house' && b.floors >= 15)],
  ]],
  ['Services', [
    ['Schools', (st, n) => n((b) => b.kind === 'school' || b.kind === 'localschool')],
    ['Universities', (st, n) => n((b) => b.kind === 'university')],
    ['Hospitals and clinics', (st, n) => n((b) => b.kind === 'hospital' || b.kind === 'clinic')],
    ['Fire stations', (st, n) => n((b) => b.kind === 'firestation')],
    ['Police stations', (st, n) => n((b) => b.kind === 'police')],
    ['Post offices', (st, n) => n((b) => b.kind === 'postoffice')],
    ['Churches', (st, n) => n((b) => b.kind === 'church' || b.kind === 'parish' || b.kind === 'cathedral')],
    ['Hotels', (st, n) => n((b) => b.kind === 'hotel')],
    ['Libraries', (st, n) => n((b) => b.kind === 'library')],
    ['Museums', (st, n) => n((b) => b.kind === 'museum')],
    ['Water towers', (st, n) => n((b) => b.kind === 'watertower')],
  ]],
  ['Shops and work', [
    ['Shops and markets', (st, n) => n((b) => b.kind === 'store' || b.kind === 'market' || b.kind === 'mall' || (b.kind === 'house' && b.comm))],
    ['Supermarkets', (st, n) => n((b) => b.kind === 'supermarket')],
    ['Gyms', (st, n) => n((b) => b.kind === 'gym')],
    ['Gas stations', (st, n) => n((b) => b.kind === 'gasstation')],
    ['Kombini', (st, n) => n((b) => b.kind === 'kombini')],
    ['Drugstores', (st, n) => n((b) => b.kind === 'drugstore')],
    ['Restaurants', (st, n) => n((b) => b.kind === 'restaurant')],
    ['Bars', (st, n) => n((b) => b.kind === 'bar')],
    ['Clothes shops', (st, n) => n((b) => b.kind === 'clothes')],
    ['Car dealers', (st, n) => n((b) => b.kind === 'cardealer')],
    ['Factories', (st, n) => n((b) => ['industry', 'carplant', 'aircraftfactory', 'oilrefinery'].includes(b.kind))],
    ['Farms', (st, n) => n((b) => b.kind === 'farm')],
    ['Lumber camps and sawmills', (st, n) => n((b) => b.kind === 'lumbercamp' || b.kind === 'sawmill')],
  ]],
  ['Leisure', [
    ['Parks', (st, n) => n((b) => ['park', 'bigpark', 'centralpark', 'forestpark', 'lakepark', 'botanicgarden'].includes(b.kind))],
    ['Playgrounds', (st, n) => n((b) => b.kind === 'playground')],
    ['Sports fields', (st, n) => n((b) => ['soccer', 'baseball', 'tennis', 'icerink'].includes(b.kind))],
    ['Stadiums', (st, n) => n((b) => ['stadium', 'bigstadium', 'ballpark', 'athletics'].includes(b.kind))],
  ]],
  ['Out and about', [
    ['Cars', (st, n, c) => c.cars],
    ['Buses', (st, n, c) => c.buses],
    ['Lorries', (st, n, c) => c.trucks],
    ['Motorbikes', (st, n, c) => c.motorbikes],
    ['Trains', (st, n, c) => c.trains],
    ['Boats', (st, n, c) => c.boats],
    ['People outdoors', (st, n, c) => c.people],
    ['Cows', (st, n, c) => c.cows],
    ['Horses', (st, n, c) => c.horses],
  ]],
];
// A building row can be clicked to mark its buildings on the map (any number: the
// renderer draws them instanced); clicking it again, another row, or closing the
// panel changes or clears it. Street life rows (cars, people, ...) can't be marked.
let marked = null; // label of the marked statistics row, or null
function statList(st, f) {
  let list = null;
  f(st, (pred) => (list = st.buildings.filter((b) => b.kind !== 'gone' && pred(b))).length, {});
  return list;
}
function markStat(label) {
  marked = label;
  const f = label && STAT_GROUPS.flatMap(([, rows]) => rows).find(([l]) => l === label)?.[1];
  const list = f ? statList(city.st, f) : null;
  if (!list?.length) marked = null;
  view.setMarks(marked ? list : null);
}
function renderStats(st) {
  const n = (f) => st.buildings.reduce((k, b) => k + (b.kind !== 'gone' && f(b) ? 1 : 0), 0), c = view.streetCounts();
  const parts = [];
  if (marked) markStat(marked);                                         // the city changed: mark what is there now
  for (const [title, rows] of STAT_GROUPS) {
    const dl = document.createElement('dl');
    for (const [label, f] of rows) {
      const v = f(st, n, c);
      if (!v && label !== 'Inhabitants') continue;                       // only what the town has
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = fmt(v);
      const list = statList(st, f);
      if (list?.length) {                                               // buildings: clickable, to see where they are
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stat-pick';
        btn.textContent = label;
        btn.title = marked === label ? 'Hide them on the map' : 'Show them on the map';
        btn.setAttribute('aria-pressed', String(marked === label));
        btn.addEventListener('click', () => { markStat(marked === label ? null : label); renderStats(city.st); });
        dt.replaceChildren(btn);
        if (marked === label) dt.classList.add('marked'), dd.classList.add('marked');
      }
      dl.append(dt, dd);
    }
    if (!dl.children.length) continue;
    const h = document.createElement('h3');
    h.textContent = title;
    parts.push(h, dl);
  }
  $('statsBody').replaceChildren(...parts);
}

function setPop(p, from) {
  pop = clampPop(p);
  if (from !== 'input') ui.pop.value = pop;
  if (from !== 'slider') ui.slider.value = toSlider(pop);
  store.set('pop', pop);
  schedule();
}

// Coalesce rapid changes (slider drags, held keys) into one update per frame.
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}

function newCity(s) {
  seed = s.trim() || 'meadowbrook';
  ui.seed.value = seed;
  store.set('seed', seed);
  city = new City(seed, biome);
  closeLandmark(); // building ids belong to the old map
  view.reset();
  render();
}

const stepSize = () => Math.max(1, Math.round(pop * 0.05));

ui.pop.addEventListener('input', () => {
  const n = Number(ui.pop.value);
  if (ui.pop.value !== '' && Number.isFinite(n)) setPop(n, 'input');
});
ui.pop.addEventListener('change', () => { ui.pop.value = pop; });
ui.slider.addEventListener('input', () => setPop(fromSlider(Number(ui.slider.value)), 'slider'));
ui.minus.addEventListener('click', () => setPop(pop - stepSize()));
ui.plus.addEventListener('click', () => setPop(pop + stepSize()));
ui.seed.addEventListener('change', () => newCity(ui.seed.value));
ui.biome.value = biome;
ui.biome.addEventListener('change', () => {
  biome = BIOMES.includes(ui.biome.value) ? ui.biome.value : 'plains';
  store.set('biome', biome);
  setBiome(biome);   // models are rebuilt (snow on the roofs)
  view.reset();
  newCity(seed);
});
ui.newSeed.addEventListener('click', () => {
  const syll = ['ash', 'brook', 'by', 'den', 'ford', 'ham', 'ley', 'mere', 'mill', 'port', 'ton', 'vale', 'wick', 'wood', 'stone', 'field'];
  const r = () => syll[Math.floor(Math.random() * syll.length)];
  let s = r() + r();
  newCity(s.charAt(0).toUpperCase() + s.slice(1));
});

const DIRS = ['N', 'E', 'S', 'W'];
const rotate = (d) => { view.rotate(d); ui.compass.textContent = DIRS[view.view]; };
$('rotL').addEventListener('click', () => rotate(-1));
$('rotR').addEventListener('click', () => rotate(1));
$('zoomIn').addEventListener('click', () => view.zoomBy(1.25));
// Bug button: copies what it takes to see the same spot again (map, terrain,
// inhabitants, the tile in the middle of the screen, zoom, direction, the open
// landmark) and a link that opens it there.
const tileAt = () => [Math.floor(view.target.x + N / 2), Math.floor(view.target.z + N / 2)];
function showView(x, y, z, d) {                     // from link parameters ?x=&y=&zoom=&dir=
  if (Number.isFinite(x) && Number.isFinite(y)) view.target.set(Math.min(N - 1, Math.max(0, x)) - N / 2 + 0.5, 0, Math.min(N - 1, Math.max(0, y)) - N / 2 + 0.5);
  if (Number.isFinite(z)) view.zoom = Math.min(MAX_ZOOM, Math.max(0.3, z));
  const k = DIRS.indexOf(d);
  if (k > 0) { view.view = k; view.yaw = view.yawTo = Math.PI / 4 + k * Math.PI / 2; ui.compass.textContent = d; }
  view.needsRender = true;
}
// A link to this exact city and view. The city is worked out again from the seed,
// terrain and inhabitants, the same every time, so whoever opens it sees the same
// buildings, cars and people in the same places.
function viewLink() {
  const [x, y] = tileAt(), dir = DIRS[view.view], zoom = Math.round(view.zoom * 100) / 100;
  const q = new URLSearchParams({ seed, biome, pop: String(pop), x: String(x), y: String(y), zoom: String(zoom), dir });
  return { x, y, dir, zoom, url: `${location.origin}${location.pathname}?${q}` };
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
async function share() {
  const { url } = viewLink();
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {               // phones: the system share sheet
    try { await navigator.share({ title: `TinyCity: ${seed}`, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  toast((await copyText(url)) ? 'Link copied: anyone opening it sees this city' : 'Could not copy the link');
}
$('shareBtn').addEventListener('click', share);
$('bugBtn').addEventListener('click', async () => {
  const { x, y, dir, zoom, url } = viewLink();
  const b = selected !== null && view.st ? view.st.buildings.find((o) => o.id === selected) : null;
  const lines = [
    'TinyCity bug report',
    `Version: ${VERSION}`,
    `Map: ${seed}`, `Terrain: ${biome}`, `Inhabitants: ${pop}`,
    `View: tile ${x},${y} · zoom ${zoom} · facing ${dir}`,
    ...(b ? [`Landmark: ${b.kind} ${b.w}x${b.h} at ${b.x},${b.y}`] : []),
    `Link: ${url}`,
  ];
  const text = lines.join('\n');
  const ok = await copyText(text);
  toast(ok ? 'Bug details copied: paste them in your report' : 'Could not copy');
  if (!ok) console.log(text);
});
$('zoomOut').addEventListener('click', () => view.zoomBy(0.8));
// Clicking a landmark highlights it in the city and shows it in a window.
let selected = null; // id of the landmark shown, or null
const preview = new ModelPreview($('lmPreview'), view.mats);

function selectLandmark(b) {
  selected = b.id;
  view.setHighlight(b);
  ui.lmTitle.textContent = landmarkName(b);
  ui.lmBuilt.textContent = `Built when the city had ${fmt(b.builtAt)} people`;
  if (!ui.lmDialog.open) ui.lmDialog.show();
  preview.show(b);
  renderLandmarks(city.st);
}

// Cleans up right away rather than on the dialog's 'close' event, which some
// browsers fire a task later.
function closeLandmark() {
  if (selected === null) return;
  selected = null;
  ui.lmDialog.close();
  view.setHighlight(null);
  preview.stop();
  if (!ui.landmarks.hidden) renderLandmarks(city.st);
}
$('lmClose').addEventListener('click', closeLandmark);

ui.landmarksBtn.addEventListener('click', () => {
  ui.landmarks.hidden = !ui.landmarks.hidden;
  ui.landmarksBtn.setAttribute('aria-pressed', String(!ui.landmarks.hidden));
  if (!ui.landmarks.hidden) { renderLandmarks(city.st); showStats(false); }
});
// One side panel at a time: the statistics take the landmarks' place.
function showStats(on) {
  $('stats').hidden = !on;
  if (!on && marked) markStat(null);
  $('statsBtn').setAttribute('aria-pressed', String(on));
  if (on) {
    renderStats(city.st);
    ui.landmarks.hidden = true;
    ui.landmarksBtn.setAttribute('aria-pressed', 'false');
  }
}
$('statsBtn').addEventListener('click', () => showStats($('stats').hidden));
$('shadows').addEventListener('click', (e) => {
  view.setShadows(!view.shadows);
  e.currentTarget.setAttribute('aria-pressed', String(view.shadows));
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected !== null) { closeLandmark(); return; }
  if (e.target instanceof HTMLInputElement) return;
  const k = e.key.toLowerCase();
  if (k === 'q') rotate(-1);
  else if (k === 'e') rotate(1);
  else if (k === '+' || k === '=') view.zoomBy(1.2);
  else if (k === '-' || k === '_') view.zoomBy(1 / 1.2);
  else if (k === 'arrowleft' || k === 'a') view.pan(60, 0);
  else if (k === 'arrowright' || k === 'd') view.pan(-60, 0);
  else if (k === 'arrowup' || k === 'w') view.pan(0, 60);
  else if (k === 'arrowdown' || k === 's') view.pan(0, -60);
  else return;
  e.preventDefault();
});

// The map card (name, terrain, new map) opens beside the tools.
const mapCard = $('mapCard'), mapBtn = $('mapBtn');
const showMapCard = (on) => { mapCard.hidden = !on; mapBtn.setAttribute('aria-expanded', on); };
mapBtn.addEventListener('click', () => showMapCard(mapCard.hidden));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !mapCard.hidden) showMapCard(false); });
// Narrow screens keep the side panels above the population card (--panel-h).
const panel = document.querySelector('.panel');
// Phones: the hamburger shows the tools (and the map card if open); the pill shows the population panel.
for (const [btn, cls] of [['menuBtn', 'menu-open'], ['popBtn', 'pop-open']]) $(btn).addEventListener('click', () => {
  const on = document.body.classList.toggle(cls);
  $(btn).setAttribute('aria-expanded', on);
  if (btn === 'popBtn') $(btn).lastElementChild.textContent = on ? '▾' : '▴';
});
new ResizeObserver(() => document.documentElement.style.setProperty('--panel-h', panel.offsetHeight + 'px')).observe(panel);

// First paint: frame the city to its size, then build it.
ui.seed.value = seed;
ui.pop.value = pop;
ui.slider.value = toSlider(pop);
view.zoom = Math.max(0.35, Math.min(1.8, 22 / (reach(pop) + 8)));
showView(Number(params.get('x') ?? NaN), Number(params.get('y') ?? NaN), Number(params.get('zoom') ?? NaN), params.get('dir'));
const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
(async () => {
  ui.loading.textContent = 'Building the city…';
  await paint();
  let t = performance.now();
  render();
  T.city = performance.now() - t;

  ui.loading.textContent = 'Preparing graphics…';
  await paint();
  t = performance.now();
  await view.warmup();
  T.graphics = performance.now() - t;
  ui.loading.classList.add('hidden');
  reportStartup();
})();

// If startup was slow, say where the time went, so it can be fixed.
function reportStartup() {
  const total = performance.now();
  const files = performance.getEntriesByType('resource')
    .map((e) => ({ name: e.name.split('/').pop() || e.name, ms: e.duration }))
    .sort((a, b) => b.ms - a.ms);
  const s = (ms) => (ms / 1000).toFixed(1) + ' s';
  const rows = [
    ['Downloading scripts', T.scripts, files[0] ? `slowest: ${files[0].name}, ${s(files[0].ms)}` : ''],
    ['Starting WebGL', T.webgl, ''],
    ['Generating the city', T.city, `${fmt(pop)} inhabitants`],
    ['Compiling shaders and building models', T.graphics, ''],
  ];
  console.table(rows.map(([phase, ms, note]) => ({ phase, seconds: +(ms / 1000).toFixed(2), note })));
  console.table(files.slice(0, 8).map((f) => ({ file: f.name, seconds: +(f.ms / 1000).toFixed(2) })));
  if (total < 3000) return;
  const box = document.createElement('div');
  box.className = 'report';
  box.setAttribute('role', 'status');
  const h = document.createElement('strong');
  h.textContent = `Startup took ${s(total)}`;
  const list = document.createElement('ul');
  for (const [phase, ms, note] of rows) {
    const li = document.createElement('li');
    li.textContent = `${phase}: ${s(ms)}${note ? ` (${note})` : ''}`;
    list.append(li);
  }
  const close = document.createElement('button');
  close.textContent = 'Close';
  close.addEventListener('click', () => box.remove());
  box.append(h, list, close);
  document.body.append(box);
}
