// Road and bridge types, and farm fields, for the catalogue. They're drawn by renderer.js as part of
// the ground, not as models, so each picture is a close-up of a real grown city,
// with its buildings hidden so the road is the subject:
// find() picks the best example tile of each type, and tools/previews.mjs takes the
// picture through the game page. The rules here mirror renderer.js → syncGround
// (ROAD_COL, nearField, OLD_TOWN_*, bridgeStage): keep them in step.
import { City, G_FIELD } from '../../src/growth.js';
import { hash01 } from '../../src/rng.js';

export const CITY = { seed: 'Woodwick', biome: 'plains' };   // has every type
const N = 129, HALF = N / 2;
const stage = (p) => (p < 4000 ? 0 : p < 15000 ? 1 : p < 60000 ? 2 : 3);

// name, the population to look at, zoom, and what it is.
export const ROADS = [
  { name: 'dirt', pop: 2000, zoom: 8, label: 'Dirt road', note: 'Level 1: the first streets of a hamlet, before they are paved.' },
  { name: 'farmLane', pop: 2000, zoom: 8, label: 'Farm lane', note: 'A dirt road next to fields: gravel with grass between the ruts.' },
  { name: 'cobble', pop: 8000, zoom: 8, label: 'Cobbled street', note: 'Paved streets in the old town (within 10 tiles of the centre) until 30,000 people.' },
  { name: 'street', pop: 30000, zoom: 7, label: 'Street', note: 'Level 2: asphalt, with lamps, trees and bus stops on the pavements.' },
  { name: 'avenue', pop: 1000000, zoom: 7, label: 'Avenue', note: 'Level 3: wider, darker; main roads of a city.' },
  { name: 'boulevard', pop: 1000000, zoom: 7, label: 'Boulevard', note: 'Level 4: the widest, with a planted median and trees.' },
  { name: 'woodBridge', pop: 8000, zoom: 6, label: 'Wooden bridge', note: 'Bridges until 4,000 people: planks on piles, hand rails.' },
  { name: 'stoneBridge', pop: 8000, zoom: 6, label: 'Stone bridge', note: 'From 4,000: parapets and a pier.' },
  { name: 'concreteBridge', pop: 30000, zoom: 6, label: 'Concrete bridge', note: 'From 15,000 (always on avenues): a pier and lamps.' },
  { name: 'steelBridge', pop: 1000000, zoom: 6, label: 'Steel truss bridge', note: 'From 60,000, mostly on avenues.' },
  { name: 'highwayJunction', pop: 1000000, zoom: 3.5, label: 'Highway junction', note: 'From 100,000: the hexagonal roundabout where slip roads leave the highway (renderer.js → drawHighway).' },
  { name: 'highwayUnderpass', pop: 1000000, zoom: 4.5, label: 'Highway underpass', note: 'Every third cross street passes under the highway.' },
];
// Farm fields by crop (growth.js → plantFields: st.crop on G_FIELD tiles), drawn in
// renderer.js → syncGround: rows of CROP_COL, orchard trees, pastures with animals.
const CROPS = ['wheat', 'greens', 'corn', 'lavender', 'orchard', 'pasture'];
export const FIELDS = [
  { name: 'wheat', pop: 2000, zoom: 8, label: 'Wheat', note: 'Golden rows; now and then a scarecrow or a tractor working them.' },
  { name: 'greens', pop: 2000, zoom: 8, label: 'Greens', note: 'Light green rows of vegetables.' },
  { name: 'corn', pop: 2000, zoom: 8, label: 'Corn', note: 'Dark green rows.' },
  { name: 'lavender', pop: 2000, zoom: 8, label: 'Lavender', note: 'Purple rows.' },
  { name: 'orchard', pop: 8000, zoom: 7, label: 'Orchard', note: 'Fruit trees in a grid, four to a tile, with red and orange fruit.' },
  { name: 'pasture', pop: 8000, zoom: 7, label: 'Pasture', note: 'Cows, or horses (some ridden), behind a fence.' },
];
// Everything pictured on the ground, and its folder under previews/.
export const GROUND = [...ROADS, ...FIELDS];
export const dirOf = (r) => (FIELDS.includes(r) ? 'fields' : 'roads');
// Each bridge is moved a stage ahead or behind by a hash; see syncGround.
const bridgeStyle = (st, x, y, rl, at) => {
  const nE = at(x + 1, y), nW = at(x - 1, y), nS = at(x, y + 1), nN = at(x, y - 1);
  const horiz = (nE || nW) && !nN && !nS, vert = (nN || nS) && !nE && !nW, al = horiz || (!vert && (nE || nW));
  const jit = hash01(al ? y : x, al ? 1 : 2, 451);
  let s = Math.max(0, stage(st.pop) - (jit < 0.35 ? 1 : 0));
  if (s === 3 && rl < 3 && jit < 0.7) s = 2;
  if (rl >= 3) s = Math.max(s, 2);
  return s;
};
const BRIDGE = { woodBridge: 0, stoneBridge: 1, concreteBridge: 2, steelBridge: 3 };

// The tile to look at for each entry: the one with the most tiles of the same type
// around it (radius 2), so the picture is mostly that type.
export function find() {
  const city = new City(CITY.seed, CITY.biome), out = {};
  for (const pop of [...new Set(GROUND.map((r) => r.pop))]) {
    const st = city.growTo(pop), at = (x, y) => st.road[x + y * N] > 0;
    const near = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (st.ground[x + dx + (y + dy) * N] === G_FIELD) return true; return false; };
    const susp = new Set();
    for (const b of st.buildings) if (b?.kind === 'suspensionbridge') for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) susp.add(b.x + dx + (b.y + dy) * N);
    const type = (x, y) => {
      const t = x + y * N, rl = st.road[t];
      if (!rl && st.ground[t] === G_FIELD && !st.water[t]) return CROPS[st.crop[t]];
      if (!rl || st.highway[t]) return null;
      if (st.water[t]) return susp.has(t) ? null : Object.keys(BRIDGE)[bridgeStyle(st, x, y, rl, at)];
      if (rl === 1) return near(x, y) ? 'farmLane' : 'dirt';
      if (rl === 2) return st.pop < 30000 && Math.hypot(x + 0.5 - HALF, y + 0.5 - HALF) <= 10 ? 'cobble' : 'street';
      return rl === 3 ? 'avenue' : 'boulevard';
    };
    const types = new Map();
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const k = type(x, y); if (k) types.set(x + y * N, k); }
    for (const r of GROUND.filter((r) => r.pop === pop)) {
      if (r.name.startsWith('highway')) {
        // Tiles along the highway: x = hwLine when railAxis is 'h', else y = hwLine.
        const xy = (a) => (st.railAxis === 'h' ? [st.hwLine, a] : [a, st.hwLine]);
        if (r.name === 'highwayJunction') out[r.name] = xy(st.hwJunction);
        else for (let a = st.hwJunction + 12; a < N - 4; a += 4) {
          const [x, y] = xy(a), [ox, oy] = st.railAxis === 'h' ? [x - 2, y] : [x, y - 2];
          if (st.road[ox + oy * N] && !st.water[ox + oy * N]) { out[r.name] = [x, y]; break; }
        }
        continue;
      }
      let best = null, bestScore = -1;
      for (const [t, k] of types) {
        if (k !== r.name) continue;
        const x = t % N, y = (t - x) / N;
        let score = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (types.get(t + dx + dy * N) === k) score++;
        if (score > bestScore) { bestScore = score; best = [x, y]; }
      }
      if (best) out[r.name] = best;
    }
  }
  return out;
}
