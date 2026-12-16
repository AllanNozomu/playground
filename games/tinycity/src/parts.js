// Shared model parts and helpers: palettes, variant picks, roofs and lot layout,
// plants, furniture, fences, figures. Used by the kinds (src/kinds/) and models.js.
// Free of three.js: models draw through the Builder (B) they are given, and
// growth.js loads the kinds in Node.
import * as F from './figures.js';
import { SHIRTS, SKIN, hashN } from './figures.js';

export const FLOOR_H = 0.3;

export const AWNINGS = ['#e2574c', '#3d8fd1', '#f0a430', '#4caf7a', '#8e5bb5', '#e86a92'];

export const pick = (arr, v, shift = 0) => arr[(v >>> shift) % arr.length];

// ------------------------------------------------------------- textures

// People: one standard size everywhere (about 0.1 tall, a third of a floor):
// legs, body and head, standing on y. Seated people (in stands) show body and head.
// n people standing at hashed spots in a w x h box centred on (cx, cz).
export function crowd(B, n, v, cx, cz, w, h, y = 0, shirt) {
  for (let k = 0; k < n; k++) {
    const hx = (hashN(v, k * 2 + 11) % 1000) / 1000 - 0.5, hz = (hashN(v, k * 2 + 12) % 1000) / 1000 - 0.5;
    person(B, cx + hx * w, cz + hz * h, v + k * 31, y, typeof shirt === 'function' ? shirt(k) : shirt);
  }
}

// Names the design a variant draws, when a kind has several (the water tower's
// concrete or steel tower, the skyscraper shapes): models.html groups the variants
// by it. Not for colours, or for things that only move or turn.
export const look = (B, name) => { B.look = name; };
// A gable roof on a footprint w (along x) by d (along z), its ridge along x or z.
// Sizes are always the footprint as seen in the model's frame: never swapped, no
// rotation to add (B.gable's ridge is always along x).
export const gableRoof = (B, { w, d, h, ridge = 'x' }, x, y, z, color) =>
  ridge === 'z' ? B.gable(d, h, w, x, y, z, color, Math.PI / 2) : B.gable(w, h, d, x, y, z, color);
// The lot in the model's frame (front = +z, the street side for faceRoad kinds):
// size ('7x3', w along x first), area, long/short side, half sizes, the edges, every
// tile's centre, and slots(n, m): the centres of an even n (along x) by m grid.
export const layout = (b) => {
  const w = b.w, d = b.h;
  return {
    w, d, hw: w / 2, hd: d / 2, size: `${w}x${d}`, area: w * d, long: Math.max(w, d), short: Math.min(w, d),
    left: -w / 2, right: w / 2, back: -d / 2, front: d / 2,
    tiles: Array.from({ length: w * d }, (_, i) => [(i % w) + 0.5 - w / 2, Math.floor(i / w) + 0.5 - d / 2]),
    slots: (n, m) => Array.from({ length: n * m }, (_, i) => [((i % n) + 0.5) * w / n - w / 2, (Math.floor(i / n) + 0.5) * d / m - d / 2]),
  };
};

// ------------------------------------------------------------- models

export function plane(B, x, z, rot, s = 1) {
  const c = Math.cos(rot), n = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * n, z - lx * n + lz * c];
  let p = at(0, 0); B.box('plain', 0.09 * s, 0.09 * s, 0.7 * s, p[0], 0.06, p[1], '#f4f6f8', { rot });
  p = at(0, 0.02); B.box('plain', 0.62 * s, 0.02 * s, 0.14 * s, p[0], 0.09, p[1], '#dfe4ea', { rot });
  p = at(0, -0.3 * s); B.box('plain', 0.24 * s, 0.02 * s, 0.08 * s, p[0], 0.1, p[1], '#dfe4ea', { rot });
  p = at(0, -0.31 * s); B.box('plain', 0.02 * s, 0.14 * s, 0.08 * s, p[0], 0.12, p[1], '#d65a3a', { rot });
}

export function carPark(B, x, z, w, d, v, levels = 1) {
  if (levels > 1) {
    for (let l = 0; l < levels; l++) B.box('plain', w, 0.06, d, x, l * 0.14, z, l % 2 ? '#a9adb3' : '#9aa0a6');
    for (const s of [-1, 1]) for (const t of [-1, 1]) B.box('plain', 0.05, levels * 0.14, 0.05, x + s * (w / 2 - 0.05), 0, z + t * (d / 2 - 0.05), '#8c9298');
  } else B.box('plain', w, 0.012, d, x, 0, z, '#8d9198');
  const cols = ['#d9433a', '#3a78c2', '#f2f2ee', '#2f2f2f', '#f2c43d', '#9aa0a6'];
  for (let l = 0; l < levels; l++) {                                               // cars on every deck
    const y = levels > 1 ? l * 0.14 + 0.06 : 0.012;
    for (let i = 0; i < Math.floor(w / 0.18); i++) for (const r of [-1, 1]) {
      if (mix(v + l * 977 + i * 3 + (r > 0)) % 3 === 0) continue;
      car(B, x - w / 2 + 0.1 + i * 0.18, z + r * d * 0.25, cols[(i * 5 + (r > 0) + l) % cols.length], 0, y);
    }
  }
}

// A mesh fence from (x1, z1) to (x2, z2), keeping people off the airside.
export function meshFence(B, x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1), along = Math.abs(x2 - x1) > Math.abs(z2 - z1), H = 0.13, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  B.box('glass', along ? len : 0.006, H, along ? 0.006 : len, mx, 0, mz, '#8f99a3', { cell: 0.05, floorH: H });
  B.box('plain', along ? len : 0.01, 0.01, along ? 0.01 : len, mx, H, mz, '#5d646b');
  for (let k = 0, n = Math.max(1, Math.round(len / 0.5)); k <= n; k++) B.box('plain', 0.014, H + 0.02, 0.014, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, '#5d646b');
}

// TV aerial: a pole with a boom of crossbars (a Yagi), facing rot. Stands on y.
export function tvAerial(B, x, y, z, rot = 0, h = 0.26) {
  const c = '#5f666d', ca = Math.cos(rot), sa = Math.sin(rot);
  B.cyl(0.006, 0.006, h, x, y, z, c, 5);
  B.box('plain', 0.008, 0.008, 0.16, x, y + h - 0.01, z, c, { rot });           // the boom
  for (let k = 0; k < 5; k++) {                                                  // crossbars, shorter to the front
    const o = -0.065 + k * 0.032, len = 0.09 - k * 0.01;
    B.box('plain', len, 0.005, 0.005, x + sa * o, y + h - 0.006, z + ca * o, c, { rot });
  }
}

// Helipad: a concrete pad with a yellow ring and a white H, maybe a helicopter.
export function helipad(B, x, z, s, v, y = 0) {
  B.box('plain', s, 0.02, s, x, y, z, '#8d9198');
  B.cyl(s * 0.42, s * 0.42, 0.006, x, y + 0.02, z, '#f2c43d', 20);
  B.cyl(s * 0.37, s * 0.37, 0.008, x, y + 0.02, z, '#8d9198', 20);
  for (const dx of [-1, 1]) B.box('plain', s * 0.06, 0.004, s * 0.36, x + dx * s * 0.12, y + 0.028, z, '#f4f4f4');
  B.box('plain', s * 0.24, 0.004, s * 0.06, x, y + 0.028, z, '#f4f4f4');
  if (v % 3 === 0) return;
  const c = pick(['#d9302a', '#2f6db5', '#f2f2f2', '#e0b13c'], v);           // helicopter
  B.box('plain', s * 0.36, s * 0.14, s * 0.16, x - s * 0.02, y + 0.05, z, c);
  B.box('glass', s * 0.1, s * 0.1, s * 0.15, x + s * 0.18, y + 0.06, z, '#2b3440');
  B.box('plain', s * 0.34, s * 0.04, s * 0.03, x - s * 0.3, y + 0.12, z, c);
  for (const sk of [-1, 1]) B.box('plain', s * 0.4, 0.008, 0.012, x, y + 0.025, z + sk * s * 0.08, '#3a3f45');
  B.cyl(0.008, 0.008, s * 0.06, x, y + 0.05 + s * 0.14, z, '#3a3f45', 4);
  for (const r of [0.4, 2]) B.box('plain', s * 0.8, 0.006, 0.02, x, y + 0.06 + s * 0.2, z, '#2b2b2b', { rot: r });
}

// Draws fn's parts turned by rot and moved to (ox, oz).
export function placed(B, ox, oz, rot, fn) {
  const add = B.add, c = Math.cos(rot), s = Math.sin(rot);
  B.add = (mat, geo, color, x, y, z, rotY = 0) => add.call(B, mat, geo, color, ox + x * c + z * s, y, oz - x * s + z * c, rotY + rot);
  try { fn(); } finally { B.add = add; }
}

// People, vehicles and animals come from figures.js (one definition for the whole
// city); this is the drawer they draw into a building with.
export function figD(B) {
  return B.fig || (B.fig = {
    box: (w, h, d, x, y, z, c, rot = 0) => B.box('plain', w, h, d, x, y, z, c, rot ? { rot } : {}),
    cyl: (rt, rb, h, x, y, z, c) => B.cyl(rt, rb, h, x, y, z, c, 8),
    sphere: (r, x, y, z, c) => B.sphere(r, x, y, z, c),
    beam: (x1, y1, z1, x2, y2, z2, r, c) => B.beam(x1, y1, z1, x2, y2, z2, r, c, 4),
    at: (x, z, rot, fn) => placed(B, x, z, rot, fn),
  });
}
export const fig = (f) => (B, ...a) => f(figD(B), ...a);
export const person = fig(F.person), seated = fig(F.seated), car = fig(F.car), van = fig(F.van), bus = fig(F.bus), truck = fig(F.truck);
export const fireEngine = fig(F.fireEngine), raceCar = fig(F.raceCar), kart = fig(F.kart);
export const kiosk = fig(F.kiosk), outdoorGym = fig(F.outdoorGym), foodCart = fig(F.foodCart), forklift = fig(F.forklift);
export const dog = fig(F.dog), cat = fig(F.cat), elephant = fig(F.elephant), giraffe = fig(F.giraffe), zebra = fig(F.zebra), lion = fig(F.lion);
export const alligator = fig(F.alligator), monkey = fig(F.monkey), gorilla = fig(F.gorilla), rhino = fig(F.rhino), leopard = fig(F.leopard);
export const seaLion = fig(F.seaLion), penguin = fig(F.penguin), horse = fig(F.horse);
export const IND_TRUCKS = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#f2f2f2'];
export function windTurbine(B, x, z, h, L, spin) {
  B.cyl(0.04, 0.075, h, x, 0, z, '#f2f3f4', 10);
  B.box('plain', 0.12, 0.12, 0.28, x, h - 0.02, z - 0.02, '#e8eaec');
  B.sphere(0.04, x, h + 0.04, z + 0.09, '#e8eaec');
  for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * Math.PI * 2;
    B.beam(x, h + 0.04, z + 0.1, x + Math.cos(a) * L, h + 0.04 + Math.sin(a) * L, z + 0.1, 0.05, '#f4f5f6', 4);
  }
}
export const BRIGHT = ['#e2574c', '#f2c43d', '#3aa776', '#3a78c2', '#f08a3c', '#9b6fd1'];

// A round bed of small blooms, colours mixed by v.
export const BLOOMS = ['#e2574c', '#f2c43d', '#9b6fd1', '#f08ab8', '#ffffff'];
export function flowerBed(B, x, z, r, v) {
  B.cyl(r - 0.01, r, 0.03, x, 0, z, '#7a5634', 16);
  let k = 0;
  const lim = (r - 0.06) ** 2;
  for (let dz = -r; dz <= r; dz += 0.08) for (let dx = -r; dx <= r; dx += 0.08) {
    if (dx * dx + dz * dz > lim) continue;
    B.box('plain', 0.05, 0.04, 0.05, x + dx, 0.03, z + dz, pick(BLOOMS, v + k++ * 7, 3));
  }
}

// A park bench at (x, z) turned by r; its back is on the -z side before turning.
export function bench(B, x, z, r) {
  B.box('plain', 0.18, 0.02, 0.05, x, 0.03, z, '#8a6a48', { rot: r });
  B.box('plain', 0.18, 0.04, 0.012, x - Math.sin(r) * 0.022, 0.05, z - Math.cos(r) * 0.022, '#8a6a48', { rot: r });
  for (const s of [-1, 1]) B.box('plain', 0.012, 0.03, 0.04, x + Math.cos(r) * s * 0.08, 0, z - Math.sin(r) * s * 0.08, '#4a4f55', { rot: r });
}

// Water park on 7x3 tiles: wave pool with a beach (left), lazy river round a palm
// island (middle), slide tower with three slides into a splash pool (right),
// a kids' splash pad, sun loungers, changing rooms and a gate in front.
// On 7x7 tiles the 7x3 park above sits at the back, and the front gets a big
// family pool with a pirate ship, a racer slide, a picnic lawn and a car park.
// A sun lounger (head end raised) facing rot, now and then with a sunbather on a towel.
export function lounger(B, x, z, rot, v, k) {
  placed(B, x, z, rot, () => {
    B.box('plain', 0.07, 0.02, 0.12, 0, 0.015, -0.02, '#f6f1e6');                 // bed
    B.beam(0, 0.035, 0.04, 0, 0.08, 0.075, 0.02, '#f6f1e6', 4);                   // backrest
    for (const s of [-1, 1]) B.box('plain', 0.008, 0.015, 0.008, s * 0.03, 0, -0.07, '#9aa0a6');
    if (mix(v + k * 31) % 3) {
      const towel = pick(BRIGHT, v + k, 1);
      B.box('plain', 0.06, 0.003, 0.15, 0, 0.036, -0.005, towel);
      B.box('plain', 0.026, 0.02, 0.1, 0, 0.039, -0.02, pick(SKIN, v + k, 2));    // lying in the sun
      B.box('plain', 0.028, 0.012, 0.04, 0, 0.059, -0.01, pick(SHIRTS, v + k, 3)); // swimsuit
      B.box('plain', 0.024, 0.024, 0.024, 0, 0.05, 0.05, pick(SKIN, v + k, 2));
    }
  });
}
export function parasol(B, x, z, c) {
  B.cyl(0.006, 0.006, 0.22, x, 0, z, '#888', 4);
  B.pyramid(0.14, 0.06, x, 0.22, z, c, 8);
}
export function shopFront(B, x, z, w, d, h, wall, sign, opt = {}) {
  B.box('wall', w, h, d, x, 0, z, wall, { cell: 0.2, floorH: Math.min(h, FLOOR_H) });
  B.box('plain', w + 0.03, 0.03, d + 0.03, x, h, z, '#8a8f94');
  B.box(opt.glass === false ? 'plain' : 'glass', w * 0.8, FLOOR_H * 0.75, 0.012, x, 0, z + d / 2 + 0.006, opt.glass === false ? '#3a2a20' : '#bfe0ef', { cell: 0.14, floorH: FLOOR_H * 0.75 });
  B.box('plain', w * 0.86, 0.07, 0.02, x, FLOOR_H * 0.8, z + d / 2 + 0.012, sign);             // fascia sign
  B.box('plain', w * 0.5, 0.025, 0.006, x, FLOOR_H * 0.82, z + d / 2 + 0.024, opt.letters || '#f2f2ee');
  if (opt.awning) for (let k = 0; k < Math.round(w / 0.1); k++) {                             // striped awning
    const ax = x - w / 2 + 0.05 + k * 0.1;
    B.box('plain', 0.1, 0.012, 0.12, ax, FLOOR_H * 0.72, z + d / 2 + 0.06, k % 2 ? '#f6f1e6' : opt.awning, { rot: 0 });
  }
}
export function cafeTable(B, x, z, v, n, umbrella) {
  B.cyl(0.035, 0.035, 0.008, x, 0.04, z, '#f2f2ee', 10);
  B.cyl(0.004, 0.004, 0.04, x, 0, z, '#5d646b', 4);
  for (let k = 0; k < n; k++) { const a = k * Math.PI; seated(B, x + Math.cos(a) * 0.045, z + Math.sin(a) * 0.045, v + k, 0.02); }
  if (umbrella) { B.cyl(0.003, 0.003, 0.13, x, 0.04, z, '#8a8f94', 4); B.cyl(0, 0.08, 0.035, x, 0.15, z, umbrella, 8); }
}

export const rnd01 = (v, k) => (hashN(v, k) % 1000) / 1000;
export function bush(B, x, z, s = 1, c = '#4f8f3e') { B.sphere(0.045 * s, x, 0.03 * s, z, c); }
export function flowerPot(B, x, z, c) { B.cyl(0.012, 0.009, 0.02, x, 0, z, '#b0603a', 6); B.sphere(0.014, x, 0.03, z, c); }
// A low picket fence from (x1, z1) to (x2, z2).
export function lowFence(B, x1, z1, x2, z2, c = '#efe8da') {
  const len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(-(z2 - z1), x2 - x1), n = Math.max(1, Math.round(len / 0.07));
  B.box('plain', len, 0.008, 0.006, (x1 + x2) / 2, 0.03, (z1 + z2) / 2, c, { rot });
  for (let k = 0; k <= n; k++) B.box('plain', 0.008, 0.045, 0.008, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, c);
}
// Hotel (spread, 2x1 or 2x2), front +z on the street. Its height comes from the
// variant: 4-8 floors on 2x1, 6-13 on 2x2 (hotelFloors; modelHeight knows it).
export const hotelFloors = (b) => (layout(b).area >= 4 ? 6 + mix(b.v + 811) % 8 : 4 + mix(b.v + 811) % 5);
// Zoo on 7x3 tiles, front (+z) on the street. Back row of big enclosures:
// elephants, a savanna with giraffes and zebras, lions, gorillas.
// Front row: penguins, an aviary, an alligator pool, the gate and a fountain
// plaza, a reptile house, a monkey island. A promenade runs between the rows.
// On 7x7 tiles the 7x3 zoo above sits at the back; the front adds rhinos,
// leopards, an alligator lake, sea lions and the aquarium, a tropical house
// with a glass dome, a café and the entrance with a car park. Each animal is
// in one enclosure only.
// Trees of several kinds for the zoo grounds and enclosures.
export function zooTree(B, kind, x, z, s = 1) {
  const trunk = '#7a5634';
  if (kind === 'acacia') { B.cyl(0.015 * s, 0.02 * s, 0.28 * s, x, 0, z, trunk, 5); B.cyl(0.17 * s, 0.13 * s, 0.04 * s, x, 0.28 * s, z, '#6a9a3a', 10); }
  else if (kind === 'conifer') { B.cyl(0.02 * s, 0.025 * s, 0.08 * s, x, 0, z, trunk, 5); B.pyramid(0.14 * s, 0.22 * s, x, 0.08 * s, z, '#2f6b3a', 8); B.pyramid(0.1 * s, 0.16 * s, x, 0.22 * s, z, '#3a7a42', 8); }
  else if (kind === 'palm') {
    B.beam(x, 0, z, x + 0.04 * s, 0.34 * s, z, 0.018 * s, '#8a6a48', 5);
    for (let k = 0; k < 6; k++) { const a = k * 1.05; B.beam(x + 0.04 * s, 0.34 * s, z, x + 0.04 * s + Math.cos(a) * 0.16 * s, 0.28 * s, z + Math.sin(a) * 0.16 * s, 0.022 * s, '#4f9a3f', 4); }
  } else { B.cyl(0.02 * s, 0.025 * s, 0.16 * s, x, 0, z, trunk, 5); B.sphere(0.14 * s, x, 0.26 * s, z, kind === 'dark' ? '#3f7d3a' : '#5f9a3a'); }
}
export function drawPath(B, path, w, color, y = 0) {
  for (let i = 0; i + 1 < path.length; i++) {
    const [x1, z1] = path[i], [x2, z2] = path[i + 1];
    B.box('plain', Math.hypot(x2 - x1, z2 - z1) + w * 0.6, 0.014, w, (x1 + x2) / 2, y, (z1 + z2) / 2, color, { rot: Math.atan2(-(z2 - z1), x2 - x1) });
  }
}
export function parkTree(B, x, z, r, s, pine) {
  if (pine) {
    B.cyl(0.02 * s, 0.025 * s, 0.12 * s, x, 0, z, '#6e4c2e', 5);
    B.pyramid(0.17 * s, 0.42 * s, x, 0.08 * s, z, r < 0.5 ? '#2f6b3a' : '#3b7a44', 7);
  } else {
    B.cyl(0.02 * s, 0.026 * s, 0.16 * s, x, 0, z, '#7a5634', 5);
    const c = ['#4f8f3e', '#5a9a44', '#447f37', '#679f45', '#3f7a3a'][(r * 5) | 0];
    B.sphere(0.17 * s, x, 0.26 * s, z, c);
  }
}
// A palm tree for models: a leaning trunk and a crown of fronds.
export function palmTree(B, x, z, h) {
  B.beam(x, 0, z, x + 0.05, h, z + 0.02, 0.025, '#8a6a48', 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.beam(x + 0.05, h, z + 0.02, x + 0.05 + Math.cos(a) * 0.22, h - 0.08, z + 0.02 + Math.sin(a) * 0.22, 0.02, '#4f9a3e', 3);
  }
}

export const mix = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; };
// A blocky pixel font for the ad boards: rows of '#' (ink) and ' ' (gap).
export const GLYPHS = {
  A: [' # ', '# #', '###', '# #', '# #'], L: ['#  ', '#  ', '#  ', '#  ', '###'], N: ['#  #', '## #', '# ##', '#  #', '#  #'],
  O: ['###', '# #', '# #', '# #', '###'], Z: ['###', '  #', ' # ', '#  ', '###'], M: ['#   #', '## ##', '# # #', '#   #', '#   #'],
  U: ['# #', '# #', '# #', '# #', '###'], '.': [' ', ' ', ' ', ' ', '#'], C: ['###', '#  ', '#  ', '#  ', '###'],
  B: ['## ', '# #', '## ', '# #', '## '], R: ['## ', '# #', '## ', '# #', '# #'],
  H: ['# #', '# #', '###', '# #', '# #'], T: ['###', ' # ', ' # ', ' # ', ' # '], E: ['###', '#  ', '## ', '#  ', '###'],
};
export const textWidth = (t) => [...t].reduce((n, ch) => n + GLYPHS[ch][0].length + 1, -1);
// Lines of text centred in a w x h box: put(dx, dy, w, h) draws one run of ink,
// dx from the centre, dy up from the bottom. Each row of a glyph is one box per run.
export function pixelText(lines, w, h, put) {
  const rows = lines.length * 6 - 1, px = Math.min((w * 0.9) / Math.max(...lines.map(textWidth)), (h * 0.8) / rows);
  lines.forEach((line, li) => {
    let cx = -textWidth(line) / 2;
    for (const ch of line) {
      const g = GLYPHS[ch];
      g.forEach((row, r) => {
        for (let i = 0; i < row.length;) {
          if (row[i] !== '#') { i++; continue; }
          let j = i; while (row[j] === '#') j++;
          put((cx + (i + j) / 2) * px, h / 2 + (rows / 2 - li * 6 - r - 1) * px, (j - i) * px, px);
          i = j;
        }
      });
      cx += g[0].length + 1;
    }
  });
}

export function perimeterFence(B, w, d, o) {
  const H = o.picket ? 0.1 : 0.13, ix = w / 2 - 0.04, iz = d / 2 - 0.04, gate = o.gate, wood = o.color || '#f6f1e6';
  const run = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    if (len < 0.05) return;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, bar = (y) => B.box('plain', along ? len : 0.01, 0.01, along ? 0.01 : len, mx, y, mz, o.picket ? wood : '#5d646b');
    if (o.picket) { bar(0.03); bar(0.075); }
    else { B.box('glass', along ? len : 0.006, H, along ? 0.006 : len, mx, 0, mz, '#8f99a3', { cell: 0.05, floorH: H }); bar(H); }
    const step = o.picket ? 0.1 : 0.5;
    for (let k = 0, n = Math.max(1, Math.round(len / step)); k <= n; k++) {
      const t = k / n;
      B.box('plain', 0.014, H + (o.picket ? 0 : 0.02), 0.014, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t, o.picket ? wood : '#5d646b');
    }
  };
  run(-ix, -iz, ix, -iz);
  for (const sx of [-ix, ix]) {
    if (o.rail) { run(sx, -iz, sx, -o.rail / 2); run(sx, o.rail / 2, sx, iz); } // open where the railway enters
    else run(sx, -iz, sx, iz);
  }
  run(-ix, iz, -gate / 2, iz);
  run(gate / 2, iz, ix, iz);
  if (!o.booth) return;
  B.box('wall', 0.16, 0.14, 0.14, gate / 2 + 0.12, 0, iz - 0.12, '#e4e0d6', { cell: 0.07, floorH: 0.14 }); // guard booth
  B.box('plain', 0.2, 0.02, 0.18, gate / 2 + 0.12, 0.14, iz - 0.12, '#5d646b');
  B.box('plain', 0.03, 0.05, 0.03, gate / 2 - 0.02, 0, iz, '#e8e6e1');             // barrier
  B.box('plain', gate * 0.9, 0.012, 0.012, 0, 0.045, iz, '#d9302a');
  for (let k = 0; k < 5; k++) B.box('plain', gate * 0.1, 0.0125, 0.0125, -gate * 0.4 + k * gate * 0.2, 0.045, iz, '#f2f2ee');
}
