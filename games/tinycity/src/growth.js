// Deterministic, incremental city growth.
//
// The city for (seed, population P) is defined as the first state, in a fixed
// sequence of growth steps, whose housing capacity reaches P. Every step makes
// one small change (a road, a new building, one more floor, a landmark), so
// nudging the population only adds or removes the last few steps.

import { Rng, hash01, hashString, valueNoise } from './rng.js';
import {
  tierIndex, tierMaxFloors, coreRadius, reach, UPGRADE_CHANCE, SPECIALS, capacity,
} from './tiers.js';
import { kindsWith } from './kinds/index.js';

// One more than a multiple of the street spacing, so the outermost streets run
// along both edges of the map and the last row of blocks can be built on too.
export const N = 129;         // grid size in tiles
export const S = 4;           // road lattice spacing (blocks are 3x3 tiles)
const NI = (N - 1) / S + 1;   // lattice nodes per side (0 and N - 1 are both streets)
const C = (N - 1) / 2;        // centre tile (a lattice node)
const CI = C / S;             // centre node index

export const G_GRASS = 0, G_FIELD = 1, G_PARK = 2, G_PLAZA = 3;
export const R_DIRT = 1, R_PAVED = 2, R_AVENUE = 3, R_BOULEVARD = 4;
const RAIL_AT = 1500;          // population at which the railway starts being built
const RESERVED_RAIL = 1, RESERVED_PARK = 2, RESERVED_POWER = 3, RESERVED_HIGHWAY = 4, RESERVED_AIRPORT = 5, RESERVED_DOCK = 6;
const RESERVED_SEA = 7, RESERVED_BEACH = 8, RESERVED_LAKE = 9;
export const BIOMES = ['plains', 'desert', 'snow', 'beach'];
const SEA_DEPTH = 17;          // beach maps: tiles of sea along one edge
const HIGHWAY_AT = 100000;     // population at which the highway starts being built
const POWER_AT = 45000;        // population at which the power line starts being built
const POWER_OFF = 30;          // the power corridor runs this far from the centre, through the suburbs
export const HW_ACROSS = [-1, 0, 1];  // highway tiles across its line: carriageway, median, carriageway

const SNAP_EVERY = 400;
const MAX_SNAPS = 24;
// Rewind states: a copy every REWIND_EVERY steps (at most MAX_REWIND, the ones
// farthest from the current step dropped first), so shrinking replays only a
// few steps. They are the same states growth went through, so a building that
// went up at some population comes down at exactly that population.
const REWIND_EVERY = 128, MAX_REWIND = 16;          // past this, every other snapshot is dropped and the spacing doubles
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // rot 0..3: building front faces +y, +x, -y, -x

const idx = (x, y) => x + y * N;
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const distC = (x, y) => Math.hypot(x - C, y - C);
const onLattice = (x, y) => x % S === 0 || y % S === 0; // reserved for future roads

// ---------------------------------------------------------------- world setup

function createWorld(seedText, biome = 'plains') {
  const seed = hashString(String(seedText));
  const st = {
    biome, seed, step: 0, pop: 0, prevPop: -1, rng: (seed ^ 0x9e3779b9) >>> 0,
    water: new Uint8Array(N * N),
    sea: new Uint8Array(N * N),     // beach maps: the sea (part of water); never changes after setup
    lake: new Uint8Array(N * N),    // natural lakes (part of water), reserved: roads go round them
    beach: new Uint8Array(N * N),   // beach maps: the sand along the sea
    road: new Uint8Array(N * N),
    ground: new Uint8Array(N * N),
    crop: new Uint8Array(N * N),
    trees: new Uint8Array(N * N),
    owner: new Int32Array(N * N).fill(-1),
    inLots: new Uint8Array(N * N),
    hEdge: new Uint8Array(NI * NI), // (i,j)->(i+1,j)
    vEdge: new Uint8Array(NI * NI), // (i,j)->(i,j+1)
    buildings: [],
    lots: [],
    specialDone: new Uint8Array(SPECIALS.length),
    specialRetry: new Int32Array(SPECIALS.length), // step before which a landmark that didn't fit is not retried
    specialFails: new Uint8Array(SPECIALS.length),
    farmCount: 0,
    roadRetry: 0,     // same, for road extension once the grid is full
    farRetry: 0,      // same, for opening streets near the edge of town
    reserved: new Uint8Array(N * N), // land kept free: the rail corridor and the central park
    rail: new Uint8Array(N * N),
    power: new Uint8Array(N * N), // transmission line tiles (pylons and wires)
    highway: new Uint8Array(N * N), // highway tiles (two lanes wide)
    industryAngle: hash01(seed, 7) * Math.PI * 2,
  };

  // River: a meandering band three tiles wide, vertical or horizontal, off to one
  // side of the centre. water is 1 for open water, 2 for a diagonal shore tile.
  const vertical = hash01(seed, 1) < 0.5;
  const side = hash01(seed, 2) < 0.5 ? -1 : 1;
  const off = side * (16 + Math.floor(hash01(seed, 3) * 12));
  const amp = 2 + hash01(seed, 4) * 3;
  const freq = 0.08 + hash01(seed, 5) * 0.08;
  const phase = hash01(seed, 6) * 10;
  for (let a = 0; a < N; a++) {
    const c = Math.round(C + off + amp * Math.sin(a * freq + phase));
    for (let w = -1; w <= 1; w++) {
      const b = c + w;
      if (b < 0 || b >= N) continue;
      const [x, y] = vertical ? [b, a] : [a, b];
      st.water[idx(x, y)] = 1;
    }
  }
  // Beach maps: the sea along the edge the river runs out to, with a wavy coast.
  if (biome === 'beach') {
    st.seaSide = hash01(seed, 12) < 0.5 ? -1 : 1;
    const ph = hash01(seed, 13) * 10;
    st.harbours = pickHarbours(st, seed, vertical, (a) => Math.round(C + off + amp * Math.sin(a * freq + phase)));
    const flat = (a) => Object.values(st.harbours).some((h) => a >= h.a - 1 && a <= h.a + h.len);
    for (let a = 0; a < N; a++) {
      const depth = flat(a) ? SEA_DEPTH                 // a straight quay for the seaport and the marina
        : SEA_DEPTH + Math.round(1.6 * Math.sin(a * 0.07 + ph) + Math.sin(a * 0.19 + ph * 2));
      for (let k = 0; k < depth; k++) {
        const b = st.seaSide > 0 ? N - 1 - k : k;
        const [x, y] = vertical ? [a, b] : [b, a];
        st.water[idx(x, y)] = 1;
        st.sea[idx(x, y)] = 1;
      }
    }
    st.seaVertical = vertical;                                  // the coast runs along x when the river is vertical
  }
  // Smooth the banks: where the river steps sideways, the land tile in the inner
  // corner (water on two adjacent sides only) becomes half water, cut diagonally,
  // so the steps join up into a slanting bank. Nothing is built there.
  smoothShore(st);

  if (biome === 'beach') markBeach(st);
  // Woods from value noise, kept away from the founding crossroads.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    if (st.water[t] || distC(x, y) < 5) continue;
    const n = valueNoise(seed, x / 7, y / 7) * 0.7 + valueNoise(seed + 99, x / 3, y / 3) * 0.3;
    if (n > 0.6) st.trees[t] = n > 0.7 ? 3 : 2;
    else if (hash01(x, y, seed + 5) < 0.05) st.trees[t] = 1;
  }

  // The railway corridor crosses the river at right angles, through the middle of a
  // row of blocks just off the centre, so it never needs to demolish anything.
  st.railAxis = vertical ? 'h' : 'v';
  st.railLine = C - 6;
  st.railLo = st.railHi = C;
  for (let a = 0; a < N; a++) {
    const [x, y] = st.railAxis === 'h' ? [a, st.railLine] : [st.railLine, a];
    if (!onLattice(x, y)) st.reserved[idx(x, y)] = RESERVED_RAIL;
  }
  // The power corridor runs parallel to the railway, through the middle of a row of
  // blocks out in what become the suburbs.
  st.powerLine = C + POWER_OFF;
  st.powerLo = st.powerHi = C;
  for (let a = 0; a < N; a++) {
    const [x, y] = st.railAxis === 'h' ? [a, st.powerLine] : [st.powerLine, a];
    if (!onLattice(x, y) && !st.reserved[idx(x, y)]) st.reserved[idx(x, y)] = RESERVED_POWER;
  }
  // The highway corridor: across the railway (never parallel to it), out in the
  // suburbs, over a pair of blocks: a carriageway on each side of a street line
  // (hwLine), that line itself never built and left as the median.
  //   S G G H X H G G S     (S street, G lots, H carriageway, X median)
  // Only every third cross street (and the ring road) may cross it, so it bounds the city.
  const hwSide = hash01(seed, 9) < 0.5 ? -1 : 1;
  st.hwLine = hwSide > 0 ? C + 36 : C - 36;           // a road line; the highway is tiles hwLine - 1 .. hwLine + 1
  st.hwLo = st.hwHi = C;
  for (let a = 0; a < N; a++) {
    for (const o of HW_ACROSS) {
      const [x, y] = st.railAxis === 'h' ? [st.hwLine + o, a] : [a, st.hwLine + o];
      const t = idx(x, y);
      if (onLattice(x, y) && a % S === 0 && hwCrossing(st, a)) continue; // a cross street passes under here
      if (!st.reserved[t]) st.reserved[t] = RESERVED_HIGHWAY;
      else if (st.reserved[t] === RESERVED_BEACH) st.reserved[t] = RESERVED_HIGHWAY;
    }
  }
  // The interchange: a roundabout round the cross street nearest the middle of the
  // highway, with slip roads on the two lots beside each carriageway; kept free.
  st.hwJunction = -1;
  for (let a = 0; a < N; a += S) if (hwCrossing(st, a) && (st.hwJunction < 0 || Math.abs(a - C) < Math.abs(st.hwJunction - C))) st.hwJunction = a;
  if (st.hwJunction >= 0) for (let da = -6; da <= 6; da++) for (const o of [-3, -2, 2, 3]) {
    const a = st.hwJunction + da, [x, y] = st.railAxis === 'h' ? [st.hwLine + o, a] : [a, st.hwLine + o];
    if (inside(x, y) && !onLattice(x, y) && !st.reserved[idx(x, y)]) st.reserved[idx(x, y)] = RESERVED_HIGHWAY;
  }
  // The airport site: 7 x 11 tiles (two blocks by three) kept free out beyond the
  // edge of town, on the city side of the power line and the highway. The airport
  // grows inside it in three stages (7x3, 7x7, 7x11) and never moves.
  st.airport = pickAirportSite(st);
  if (st.airport) {
    const { x0, y0 } = st.airport;
    for (let dy = 0; dy < st.airport.h; dy++) for (let dx = 0; dx < st.airport.w; dx++) st.reserved[idx(x0 + dx, y0 + dy)] = RESERVED_AIRPORT;
  }
  // The central park: two by two blocks on the main street, a village green at first.
  st.park = { x: C + 1, y: C + 1, w: 7, h: 7 };
  for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) {
    const t = idx(C + 1 + dx, C + 1 + dy);
    st.reserved[t] = RESERVED_PARK;
    st.trees[t] = hash01(t, seed, 3) < 0.15 ? 1 : 0;
  }

  // Natural lakes, there from the start: one big one on plains and snow maps, three
  // small ones in the desert, none on the beach (it has the sea).
  const lakes = { plains: [[8.5, 5.5]], snow: [[8.5, 5.5]], desert: [[4, 3], [3.5, 3], [4, 2.5]] }[biome] || [];
  lakes.forEach(([rx, ry], k) => makeLake(st, seed, k, rx, ry));
  smoothShore(st);
  for (let t = 0; t < N * N; t++) if (st.water[t] === 2 && !st.reserved[t] && lakeSide(st, t)) { st.lake[t] = 1; st.reserved[t] = RESERVED_LAKE; }

  // The founding road: a dirt track through the centre.
  buildEdge(st, 'h', CI - 1, CI, R_DIRT);
  buildEdge(st, 'h', CI, CI, R_DIRT);
  planLandmarks(st);                                        // every landmark's site, kept from the start
  return st;
}

function clone(st) {
  return {
    ...st,
    water: st.water, // never changes
    road: st.road.slice(), ground: st.ground.slice(), crop: st.crop.slice(),
    trees: st.trees.slice(), owner: st.owner.slice(), inLots: st.inLots.slice(),
    hEdge: st.hEdge.slice(), vEdge: st.vEdge.slice(),
    buildings: st.buildings.map((b) => ({ ...b })),
    specialDone: st.specialDone.slice(), specialRetry: st.specialRetry.slice(), specialFails: st.specialFails.slice(),
    reserved: st.reserved.slice(), rail: st.rail.slice(), power: st.power.slice(), highway: st.highway.slice(),
    lots: st.lots.slice(),
  };
}

// ---------------------------------------------------------------- roads

function edgeTiles(dir, i, j) {
  const out = [];
  for (let k = 0; k <= S; k++) {
    const x = dir === 'h' ? i * S + k : i * S;
    const y = dir === 'h' ? j * S : j * S + k;
    if (inside(x, y)) out.push([x, y]);
  }
  return out;
}

function setRoadTile(st, x, y, level) {
  const t = idx(x, y);
  if (st.road[t] >= level) return;
  const fresh = st.road[t] === 0;
  st.road[t] = level;
  if (!fresh) return;
  st.ground[t] = G_GRASS;
  st.trees[t] = 0;
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (!inside(nx, ny)) continue;
    const n = idx(nx, ny);
    if (!st.inLots[n] && !st.water[n] && !st.road[n] && st.owner[n] < 0 && !st.reserved[n] && !onLattice(nx, ny)) {
      st.inLots[n] = 1;
      st.lots.push(n);
    }
  }
}

function buildEdge(st, dir, i, j, level) {
  (dir === 'h' ? st.hEdge : st.vEdge)[i + j * NI] = level;
  for (const [x, y] of edgeTiles(dir, i, j)) setRoadTile(st, x, y, level);
}

const edgeLevel = (st, dir, i, j) =>
  i < 0 || j < 0 || i >= NI || j >= NI ? 0 : (dir === 'h' ? st.hEdge : st.vEdge)[i + j * NI];

function nodeDegree(st, i, j) {
  return (edgeLevel(st, 'h', i - 1, j) > 0) + (edgeLevel(st, 'h', i, j) > 0) +
         (edgeLevel(st, 'v', i, j - 1) > 0) + (edgeLevel(st, 'v', i, j) > 0);
}

function desiredRoadLevel(tier, dir, i, j, pop) {
  const mx = dir === 'h' ? (i + 0.5) * S : i * S;
  const my = dir === 'h' ? j * S : (j + 0.5) * S;
  const d = distC(mx, my);
  const line = dir === 'h' ? j : i;
  if (tier >= 5 && line === CI && d <= coreRadius(pop) + 14) return R_BOULEVARD;
  if (tier === 0) return R_DIRT;
  if (tier < 4 && d > reach(pop) + 3) return R_DIRT; // country lanes stay unpaved
  if (tier === 1) return d <= 13 ? R_PAVED : R_DIRT;
  if (tier < 4) return R_PAVED;
  const avenue = (line - CI) % 3 === 0 && d <= coreRadius(pop) + 10;
  return avenue ? R_AVENUE : R_PAVED;
}

function forEachEdge(fn) {
  for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) {
    if (i < NI - 1) fn('h', i, j);
    if (j < NI - 1) fn('v', i, j);
  }
}

// Tiles of a lattice edge, ends included: blocked by a lot or reserved land, and how wet.
function edgeScan(st, o, i, j) {
  let wet = 0;
  for (let k = 0; k <= S; k++) {
    const x = o ? i * S : i * S + k, y = o ? j * S + k : j * S;
    if (!inside(x, y)) continue;
    const t = idx(x, y);
    if (st.owner[t] >= 0 || st.reserved[t]) return { blocked: true, wet };
    wet += st.water[t];
  }
  return { blocked: false, wet };
}

// A wet edge touching a planned site: its bridge would end inside the site, where
// the landmark could never clear the street.
const planWet = (st, o, i, j) => !!st.planned && edgeTiles(o ? 'v' : 'h', i, j).some(([x, y]) => st.planned[idx(x, y)]);
const nodeWet = (st, i, j) => inside(i * S, j * S) && st.water[idx(i * S, j * S)] > 0;

function extendRoad(st, rng, tier, maxD = Infinity, minD = 0) {
  let best = null, bestScore = -Infinity;
  const noise = tier === 0 ? 14 : tier === 1 ? 7 : 4;
  for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) for (let o = 0; o < 2; o++) {
    const dir = o ? 'v' : 'h';
    if (o ? j >= NI - 1 : i >= NI - 1) continue;
    if ((o ? st.vEdge : st.hEdge)[i + j * NI]) continue;
    const mx = o ? i * S : (i + 0.5) * S;
    const my = o ? (j + 0.5) * S : j * S;
    const d = distC(mx, my);
    if (d > maxD || d < minD) continue;
    if (!nodeDegree(st, i, j) && !nodeDegree(st, o ? i : i + 1, o ? j + 1 : j)) continue;
    let { wet, blocked } = edgeScan(st, o, i, j);
    if (blocked || wet > 3 || (wet && planWet(st, o, i, j))) continue;
    // A new end in the water would leave a bridge going nowhere: carry the road on
    // one more edge to dry land (or a road) in the same go, or not at all.
    let extra = null;
    for (let k = 0; k < 2; k++) {
      const ni = o ? i : i + k, nj = o ? j + k : j;
      if (nodeDegree(st, ni, nj) || !nodeWet(st, ni, nj)) continue;
      const ci = o ? i : (k ? i + 1 : i - 1), cj = o ? (k ? j + 1 : j - 1) : j;
      if (ci < 0 || cj < 0 || (o ? cj >= NI - 1 : ci >= NI - 1)) { blocked = true; break; }
      const fi = o ? ci : (k ? ci + 1 : ci), fj = o ? (k ? cj + 1 : cj) : cj;
      const c = edgeScan(st, o, ci, cj);
      if (c.blocked || c.wet > 3 || (c.wet && planWet(st, o, ci, cj)) || (nodeWet(st, fi, fj) && !nodeDegree(st, fi, fj))) { blocked = true; break; }
      extra = [dir, ci, cj];
      wet += c.wet;
    }
    if (blocked) continue;
    let score = (minD ? -Math.abs(d - minD - 4) : -d) + rng.next() * noise - wet * 1.5;
    // Prefer carrying a street on in a straight line.
    if (!o && (edgeLevel(st, 'h', i - 1, j) || edgeLevel(st, 'h', i + 1, j))) score += 2;
    if (o && (edgeLevel(st, 'v', i, j - 1) || edgeLevel(st, 'v', i, j + 1))) score += 2;
    if (score > bestScore) { bestScore = score; best = [dir, i, j, extra]; }
  }
  if (!best) return false;
  for (const [d, i, j] of best[3] ? [best, best[3]] : [best]) buildEdge(st, d, i, j, desiredRoadLevel(tier, d, i, j, st.pop));
  return true;
}

function paveRoad(st, tier) {
  let best = null, bestD = Infinity;
  forEachEdge((dir, i, j) => {
    const lv = edgeLevel(st, dir, i, j);
    if (!lv || lv >= desiredRoadLevel(tier, dir, i, j, st.pop)) return;
    const mx = dir === 'h' ? (i + 0.5) * S : i * S;
    const my = dir === 'h' ? j * S : (j + 0.5) * S;
    const d = distC(mx, my);
    if (d < bestD) { bestD = d; best = [dir, i, j]; }
  });
  if (!best) return false;
  buildEdge(st, best[0], best[1], best[2], desiredRoadLevel(tier, best[0], best[1], best[2], st.pop));
  return true;
}

// ---------------------------------------------------------------- buildings

function lotValid(st, t) {
  return !st.water[t] && !st.road[t] && st.owner[t] < 0 && !st.reserved[t];
}

function crowding(st, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && inside(x + dx, y + dy) && st.owner[idx(x + dx, y + dy)] >= 0) n++;
  }
  return n;
}

// The best road level along one side r of a footprint (0 if none).
function sideRoad(st, x, y, w, h, r) {
  const [dx, dy] = DIRS[r];
  let lv = 0;
  for (let k = 0; k < (dx ? h : w); k++) {
    const sx = dx > 0 ? x + w : dx < 0 ? x - 1 : x + k;
    const sy = dy > 0 ? y + h : dy < 0 ? y - 1 : y + k;
    if (inside(sx, sy)) lv = Math.max(lv, st.road[idx(sx, sy)]);
  }
  return lv;
}

function facing(st, x, y, w = 1, h = 1, sides = [0, 1, 2, 3]) {
  // Face the best adjacent road (highest level), checking each side of the footprint.
  let rot = sides[0], bestLv = -1;
  for (const r of sides) {
    const [dx, dy] = DIRS[r];
    let lv = 0;
    for (let k = 0; k < (dx ? h : w); k++) {
      const sx = dx > 0 ? x + w : dx < 0 ? x - 1 : x + k;
      const sy = dy > 0 ? y + h : dy < 0 ? y - 1 : y + k;
      if (inside(sx, sy)) lv = Math.max(lv, st.road[idx(sx, sy)]);
    }
    if (lv > bestLv) { bestLv = lv; rot = r; }
  }
  return rot;
}

function localMaxFloors(st, b) {
  const maxF = tierMaxFloors(st.pop);
  const floor = Math.min(maxF, 2);
  const R = coreRadius(st.pop) * 1.6;
  const k = Math.pow(Math.max(0.08, 1 - b.d / R), 1.4);
  return Math.max(floor, Math.round(maxF * k * (0.45 + 0.55 * b.amb) + 0.3));
}

function addBuilding(st, b) {
  b.id = st.buildings.length;
  b.builtAt = st.pop; // population when it was placed, shown in the landmarks list
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
    const t = idx(b.x + dx, b.y + dy);
    st.owner[t] = b.id;
    st.trees[t] = 0;
    if (st.ground[t] === G_FIELD) st.ground[t] = G_GRASS;
  }
  st.buildings.push(b);
  st.pop += capacity(b);
  if (b.kind === 'farm') st.farmCount++;
}

// Crops: 0 wheat, 1 greens, 2 corn, 3 lavender, 4 orchard, 5 cow pasture.
function plantFields(st, rng, farm, want) {
  const crop = farm.crop;
  const seen = new Set([idx(farm.x, farm.y)]);
  const queue = [[farm.x, farm.y]];
  let planted = 0;
  while (queue.length && planted < want) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny) || Math.abs(nx - farm.x) > 4 || Math.abs(ny - farm.y) > 4) continue;
      const n = idx(nx, ny);
      if (seen.has(n)) continue;
      seen.add(n);
      if (st.water[n] || st.road[n] || st.owner[n] >= 0 || st.reserved[n] || st.ground[n] !== G_GRASS) continue;
      queue.push([nx, ny]);
      if (planted < want) {
        st.ground[n] = G_FIELD;
        st.crop[n] = crop;
        st.trees[n] = 0;
        planted++;
      }
    }
  }
  farm.fields = (farm.fields || 0) + planted;
  return planted > 0;
}

// The countryside keeps pace with the town: new farms open just beyond its edge.
// Farms: lots of them while the town is small (up to 10,000 people), then the count holds.
const targetFarms = (pop) => 12 + Math.sqrt(Math.min(pop, 10000)) * 0.88;

function newFarm(st, rng, tier) {
  const r = reach(st.pop);
  let best = -1, bestScore = -Infinity;
  for (let k = 0; k < 40 && st.lots.length; k++) {
    const t = st.lots[rng.int(st.lots.length)];
    if (!lotValid(st, t)) continue;
    const x = t % N, y = (t / N) | 0;
    const d = distC(x, y);
    if (d < r + 1 || d > r + 18 || crowding(st, x, y) > 0) continue;
    const score = rng.next() - st.trees[t] * 0.2 - d * 0.02;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (best < 0) return extendRoad(st, rng, tier, r + 18, r + 1); // open a country lane
  const x = best % N, y = (best / N) | 0;
  const b = {
    id: 0, kind: 'farm', x, y, w: 1, h: 1, floors: 1, d: distC(x, y), rot: facing(st, x, y),
    v: rng.int(1 << 30), amb: 1, comm: false, crop: rng.int(6), fields: 0,
  };
  addBuilding(st, b);
  plantFields(st, rng, b, 3 + rng.int(4));
  return true;
}

// An existing farm ploughs another field or two.
function growFarm(st, rng) {
  const B = st.buildings;
  for (let k = 0; k < 20; k++) {
    const b = B[rng.int(B.length)];
    if (b.kind === 'farm' && (b.fields || 0) < 14) return plantFields(st, rng, b, 1 + rng.int(2));
  }
  return false;
}

// Is this spot in the industrial quarter (a wedge out from the centre)?
function inIndustrialZone(st, x, y, pop = st.pop) {
  let a = Math.atan2(y - C, x - C) - st.industryAngle;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < 0.55 && distC(x, y) > coreRadius(pop) * 0.8;
}

// Returns true (built), false (no lot), or 'far' (only far-flung lots left).
function tryNewBuilding(st, rng, tier, allowFar) {
  const attempts = tier === 0 ? 40 : 20;
  const R = coreRadius(st.pop);
  let best = -1, bestScore = -Infinity;
  for (let a = 0, tries = 0; a < attempts && st.lots.length && tries < attempts * 3; tries++) {
    const li = rng.int(st.lots.length);
    const t = st.lots[li];
    if (!lotValid(st, t)) {
      st.inLots[t] = 0;
      st.lots[li] = st.lots[st.lots.length - 1];
      st.lots.pop();
      continue;
    }
    a++;
    const x = t % N, y = (t / N) | 0;
    const crowd = crowding(st, x, y);
    if (tier === 0 && crowd > 0) continue; // farms keep their distance
    const d = distC(x, y);
    let score = -d * (tier === 0 ? 0.25 : 1) + rng.next() * [8, 4, 3, 2.5, 2.5, 2.5][tier];
    if (st.ground[t] === G_FIELD) score -= [6, 6, 2, 0.5, 0, 0][tier];
    if (tier === 1) score -= crowd * 0.4;
    score -= st.trees[t] * 0.3;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (best < 0) return false;
  const x = best % N, y = (best / N) | 0;
  const d = distC(x, y);
  if (!allowFar && tier >= 1 && d > reach(st.pop)) return 'far';

  let kind = 'house';
  if (tier === 0) kind = rng.next() < 0.55 ? 'farm' : 'house';
  else if (tier === 1 && d > 9 && rng.next() < 0.35) kind = 'farm';
  else if (tier >= 3 && inIndustrialZone(st, x, y) && rng.next() < 0.6) kind = 'industry';

  const b = {
    id: 0, kind, x, y, w: 1, h: 1, floors: 1, d,
    rot: facing(st, x, y),
    v: rng.int(1 << 30),
    amb: rng.range(0.55, 1),
    comm: (tier >= 2 && d < R * 0.7 && rng.next() < 0.7) || (tier >= 1 && rng.next() < 0.08),
    crop: rng.int(6), fields: 0,
  };
  if (kind === 'house' && tier >= 3) {
    b.floors = Math.max(1, Math.round(localMaxFloors(st, b) * rng.range(0.15, 0.45)));
  }
  addBuilding(st, b);
  if (kind === 'farm') plantFields(st, rng, b, 3 + rng.int(4));
  return true;
}

function tryUpgrade(st, rng, tier, force) {
  const B = st.buildings;
  if (!B.length) return false;
  const R = coreRadius(st.pop);
  let best = null, bestScore = -Infinity, bestMax = 0;
  for (let k = 0; k < 14; k++) {
    const b = B[rng.int(B.length)];
    // Farms are swallowed only once the town has reached them.
    if (b.kind !== 'house' && b.kind !== 'big' && !(b.kind === 'farm' && (force || (tier >= 2 && b.d < reach(st.pop))))) continue;
    const lm = Math.round(localMaxFloors(st, b) * (b.kind === 'big' ? 1.3 : 1));
    if (!force && b.floors >= lm) continue;
    const score = -b.d / R + rng.next() * 0.6 + (b.comm ? 0.15 : 0);
    if (score > bestScore) { bestScore = score; best = b; bestMax = lm; }
  }
  if (!best) return false;
  st.pop -= capacity(best);
  if (best.kind === 'farm') {
    best.kind = 'house'; // the farmhouse is swallowed by town
    st.farmCount--;
    best.floors = 2;     // (never lose capacity: population must only go up)
  } else {
    const inc = best.floors < 3 ? 1 : Math.max(1, Math.round(best.floors * 0.1));
    best.floors = force ? best.floors + inc : Math.min(bestMax, best.floors + inc);
  }
  st.pop += capacity(best);
  return true;
}

const REC_GAP = 5;            // clear tiles between neighbourhood parks and fields
const REC = new Set(kindsWith('rec'));      // neighbourhood recreation (src/kinds/: `rec`)
const DIST_PREF = {
  center: () => 0,
  mid: (pop) => coreRadius(pop) * 0.8 + 3,
  edge: (pop) => reach(pop) + 3,
};

// Some buildings are swapped for a local kind on other map types.
const SWAP = { snow: { tennis: 'icerink' } };

function placeSpecial(st, spec, n) {
  const sw = SWAP[st.biome]?.[spec.kind];
  if (sw) spec = { ...spec, kind: sw };
  if (spec.offshore) return placeOffshore(st, spec, n);
  if (spec.stationGrow) return growStation(st, spec);
  if (spec.rail) return placeStation(st, spec, n);
  if (spec.airport) return placeAirport(st, spec);
  if (spec.dockGrow) return growDock(st, spec);
  if (spec.terminal) return placeTerminal(st, spec, n);
  if (spec.retire) return retireKind(st, spec.kind);
  if (spec.bridge) return placeBridge(st, spec);
  if (SPECIALS.some((r) => r.retire && r.kind === spec.kind && st.pop >= r.at)) return true; // outgrown before it found a place
  if (spec.reserved) {
    const { x, y, w, h } = st.park;
    // Placed first: addBuilding clears the trees on its footprint.
    addBuilding(st, {
      id: 0, kind: spec.kind, x, y, w, h, floors: 1, rot: 0, d: distC(x + 3, y + 3), v: n, amb: 1, comm: false,
    });
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const t = idx(x + dx, y + dy);
      st.reserved[t] = 0;
      st.ground[t] = G_PARK;
      // Trees everywhere but the paths, the fountain lawn and the four corners:
      // pond (back right, 3x3), bandstand (front left), playground (front right), café (back left).
      const path = dx === 3 || dy === 3, lawn = Math.abs(dx - 3) <= 1 && Math.abs(dy - 3) <= 1;
      const pond = dx >= 4 && dy <= 2, stand = dx <= 1 && dy >= 5, play = dx >= 5 && dy >= 5, cafe = dx <= 1 && dy <= 1;
      st.trees[t] = path || lawn || pond || stand || play || cafe ? 0 : 2 + (hash01(n, t) < 0.5);
    }
    return true;
  }
  // A later, bigger version may already stand (this one kept failing): skip it.
  if (spec.replaces && st.buildings.some((b) => b.kind === spec.replaces && b.w * b.h > spec.w * spec.h)) return true;
  const pi = st.planOf ? st.planOf[n] : -1;
  const plan = pi >= 0 ? st.plans[pi] : null;           // its site, planned when the world was made
  if (plan) ensureAccess(st, plan, spec);
  const best = searchLots(st, plan?.off ? { ...spec, offGrid: true } : spec, n, { pop: st.pop, plan });
  if (!best && plan) return false;                      // its site always fits: only a missing road can hold it up
  const hb = spec.sea && !spec.anyHarbour ? st.harbours?.[spec.kind] : null;
  if (!best && hb) return st.pop >= spec.at * 4 && placeSpecial(st, { ...spec, anyHarbour: true }, n); // its lot waits (reserved sand) for a street to reach it; elsewhere only as a last resort
  if (!best && (spec.grows || spec.growsIn) && !spec.anywhere) return placeSpecial(st, { ...spec, anywhere: true }, n);
  if (!best && spec.grows && !spec.loose) return placeSpecial(st, { ...spec, anywhere: true, loose: true }, n);
  if (!best && spec.water && !spec.offGrid) return placeSpecial(st, { ...spec, offGrid: true }, n);
  if (!best) return false;
  if (spec.dock) return openDock(st, spec, best, n, !!plan);
  const { x, y, w, h, rot } = best;
  const popBefore = st.pop;
  // On its planned site everything goes (houses, towers, shops, parks), all rehoused.
  const rehoused = plan || spec.replaces || best.houses ? demolishFor(st, spec.replaces || '-', x, y, w, h, !!plan) : 0;
  if (plan || best.houses) clearStreets(st, x, y, w, h);
  const b = {
    id: 0, kind: spec.kind, x, y, w, h, floors: 1, rot,
    d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5),
    v: hash01(x, y, st.seed + n) * (1 << 30) | 0, amb: 1, comm: false,
  };
  if (rehoused) b.rehoused = rehoused;
  if (best.off) b.offGrid = best.off;                   // covers the road line on its shore edge
  addBuilding(st, b);
  b.builtAt = popBefore;
  const bs = st.busSite;
  if (spec.grows && !(bs && x >= bs.x && y >= bs.y && x + w <= bs.x + bs.w && y + h <= bs.y + bs.h)) st.busSite = pickBusSite(st, b);
  const g = spec.ground;
  if (g) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const t = idx(x + dx, y + dy);
      st.ground[t] = g === 'plaza' ? G_PLAZA : G_PARK;
      if (g !== 'park') continue;
      if (spec.trees === 'none') st.trees[t] = 0;          // the model plants its own woods
      else if (spec.trees === 'corners') st.trees[t] = dx !== 1 && dy !== 1 ? 1 : 0; // one tree per corner keeps the features clear
      else st.trees[t] = (dx + dy + n) % 3 === 0 ? 0 : 1 + (hash01(t, n) < 0.4);
    }
  }
  return true;
}

// Placement terms: the named rules a lot is judged by once its footprint can be
// cleared (searchLots). A spec's flags pick its terms (`on`). In this order, a term
// may turn the lot down (`test`, false; `why` is the reason tools/why.mjs counts) or
// give the lot its score so far (`score`). A new rule is written once here, and any
// spec uses it through its flag. L: the lot (x, y, w, h, centre cx/cy, distance d,
// houses and trees it clears, road and water around it, score). q: the search
// (spec, st, pop, R, want, plan, planning, the lists to keep apart from, gapTo).
const PLACE_TERMS = [
  // Access and water
  { name: 'road', on: (s, q) => !q.planning && s.needsRoad !== false, test: (L) => L.nearRoad, why: 'no road beside it' },  // a lighthouse can stand on a bare riverbank
  { name: 'faceRoad', on: (s, q) => !q.planning && s.faceRoad, test: (L) => L.nearLong, why: 'no road along a long side' }, // its front (a long side) must be on the street
  { name: 'offGrid', on: (s) => s.offGrid, test: (L) => DIRS[L.wetSide][0] === L.gx && DIRS[L.wetSide][1] === L.gy, why: 'its shifted edge is not the shore' },
  { name: 'water', on: (s) => s.water, test: (L) => L.wet[L.wetSide] >= Math.min(2, L.w, L.h), why: 'too little water along its sides' }, // a 1x1 lighthouse needs only one river tile
  { name: 'water in front', on: (s) => s.water, test: (L) => L.w === L.h || L.wetSide % 2 === (L.w >= L.h ? 0 : 1), why: 'water only along a short side' }, // the model's front is a long side
  { name: 'sea', on: (s) => s.sea, test: (L) => L.wet[L.wetSide] >= (DIRS[L.wetSide][0] ? L.h : L.w), why: 'sea along only part of its front' },
  { name: 'dock', on: (s) => s.dock, test: (L) => L.wet[L.wetSide] >= 3 && L.wetSide % 2 === (L.w >= L.h ? 0 : 1), why: 'no water along a long side' },
  { name: 'reachable', on: (s, q) => !!q.planning,                    // planning: a street must be able to reach it later (ensureAccess)
    test: (L, q) => (L.side = accessSide(q.st, L.x, L.y, L.w, L.h, q.spec)) >= 0 || q.spec.needsRoad === false, why: 'no street can reach it' },
  // Where it wants to be: one aim per spec (`place`)
  { name: 'ring', on: (s) => s.place !== 'industry' && s.place !== 'park', score: (L, q) => -Math.abs(L.d - q.want) },   // center, mid, edge (DIST_PREF), power
  { name: 'industry', on: (s) => s.place === 'industry', score: (L, q) => -Math.hypot(L.cx - q.target[0], L.cy - q.target[1]) },
  { name: 'park', on: (s) => s.place === 'park', score: (L, q) => {   // next to the central park
    const pk = q.st.park, gx = Math.max(pk.x - (L.x + L.w), L.x - (pk.x + pk.w), 0), gy = Math.max(pk.y - (L.y + L.h), L.y - (pk.y + pk.h), 0);
    return -(gx + gy) * 6 - Math.hypot(L.cx - (pk.x + pk.w / 2 - 0.5), L.cy - (pk.y + pk.h / 2 - 0.5)) * 0.3 - L.houses * 0.1;
  } },
  { name: 'power', on: (s) => s.place === 'power', score: (L, q) => {  // next to the power line
    const st = q.st, lo = st.railAxis === 'h' ? L.y : L.x, hi = lo + (st.railAxis === 'h' ? L.h : L.w) - 1;
    return L.score - Math.max(st.powerLine - hi - 1, lo - st.powerLine - 1, 0) * 10;
  } },
  // Rather open land than knocking houses down (replaces, clearsCore: cheaper)
  { name: 'clearing', on: (s) => s.place !== 'park', score: (L, q) => (L.houses ? L.score - L.houses * (q.spec.replaces ? 0.5 : q.spec.clearsCore ? 0.15 : 1) : L.score) },
  // Neighbourhood parks and fields (`rec` kinds): never in the industrial quarter,
  // never close to one another (on a planned site that was checked when planning)
  { name: 'rec zone', on: (s, q) => REC.has(s.kind) && !q.plan, test: (L, q) => !inIndustrialZone(q.st, L.cx, L.cy, q.pop), why: 'in the industrial quarter' },
  { name: 'rec gap', on: (s, q) => REC.has(s.kind) && !q.plan, test: (L, q) => (L.recGap = q.gapTo(L, q.recs, 20)) >= REC_GAP, why: 'too close to other parks and fields' },
  // Keeping apart: one of these per spec
  { name: 'spread rec', on: (s) => s.spread === 'rec', score: (L, q) =>  // among the homes, where nothing but houses is near
    q.gapTo(L, q.amen, 30) * 1.2 + L.recGap * 0.5 - Math.max(0, L.d - reach(q.pop) + 2) * 3 - L.houses * 0.6 - (L.d < q.R * 0.5 ? 4 : 0) },
  { name: 'away from landmarks', on: (s, q) => q.isMark, score: (L, q) => L.score + q.gapTo(L, q.marks, 14) * 0.8 },
  { name: 'spread', on: (s) => s.spread && s.spread !== 'rec', score: (L, q) => {   // as far as it can get from the others, within town
    let near = 40;
    for (const o of q.same) near = Math.min(near, Math.hypot(o.x - L.x, o.y - L.y));
    return near - Math.max(0, L.d - reach(q.pop)) * 3 - L.houses;
  } },
  // Seeded noise, and trees: a lumber camp (`woods`) wants them, others don't
  { name: 'noise', on: () => true, score: (L, q) => L.score + (hash01(L.x, L.y, q.st.seed + q.n + (q.planning ? q.planning.salt : 0)) * 3 - L.trees * (q.spec.woods ? -0.6 : 0.2)) },
];

// The best lot for a landmark at population ctx.pop: its candidate lots, what each
// would clear, and its score (see ARCHITECTURE.md, Placing landmarks). ctx.plan: only
// lots inside that planned site, where anything may be cleared. ctx.planning: used by
// planLandmarks on the empty world (no roads needed yet; other plans and
// planning.block kept clear).
function searchLots(st, spec, n, ctx) {
  const { pop, plan, planning } = ctx;
  const R = coreRadius(pop);
  const target = spec.place === 'industry'
    ? [C + Math.cos(st.industryAngle + (spec.angle || 0)) * (R + 6), C + Math.sin(st.industryAngle + (spec.angle || 0)) * (R + 6)]
    : null;
  const byPark = spec.place === 'park';                 // grows next to the central park
  const byPower = spec.place === 'power';               // on the power line, just outside town
  const clearsSuburbs = !NOT_LANDMARK.has(spec.kind) || spec.clears; // landmarks may clear houses outside downtown
  const want = target || byPark ? 0 : byPower ? reach(pop) + 4 : DIST_PREF[spec.place](pop);
  const pk = st.park;
  // What already stands that is not plain housing or industry, to keep new ones
  // apart from: neighbourhood parks and fields, and landmarks.
  // Planning: the sites planned so far stand in for what will stand.
  const amen = planning ? planning.sites : st.buildings.filter((o) => !PLAIN_KINDS.has(o.kind));
  const recs = planning ? [pk, ...amen.filter((o) => REC.has(o.kind))] : amen.filter((o) => REC.has(o.kind));
  const marks = planning ? amen : amen.filter((o) => !NOT_LANDMARK.has(o.kind));
  const isMark = clearsSuburbs && !REC.has(spec.kind) && !target && !byPark && !byPower && !spec.spread;
  const shapes = spec.rotatable ? [[spec.w, spec.h], [spec.h, spec.w]] : [[spec.w, spec.h]];
  // A growing building (the bus station) grows in place: the new lot takes in the
  // old one; only if that cannot be done anywhere does it move.
  const prev = !planning && (spec.grows || spec.growsIn) && !spec.anywhere ? st.buildings.find((o) => o.kind === spec.kind) : null;
  let best = null, bestScore = -Infinity;
  const hb = !plan && spec.sea && !spec.anyHarbour ? st.harbours?.[spec.kind] : null;   // its stretch of the coast, kept since the start
  const avoidPlans = !planning && !plan && !spec.spread && st.planned;   // other landmarks keep off planned sites
  const fields = new Map();                                 // gap fields of amen, recs, marks: built when first needed
  const same = spec.spread ? st.buildings.filter((o) => o.kind === spec.kind) : [];
  const gapTo = (L, list, cap) => lotGap(fields.get(list) || fields.set(list, gapField(list)).get(list), L.x, L.y, L.w, L.h, cap);
  const q = { st, spec, n, pop, R, want, target, plan, planning, amen, recs, marks, isMark, same, gapTo };
  const terms = PLACE_TERMS.filter((t) => t.on(spec, q));
  for (const [w, h] of shapes) {
    for (let y = 0; y + h <= N; y++) for (let x = 0; x + w <= N; x++) {
      if (plan && (x < plan.x || y < plan.y || x + w > plan.x + plan.w || y + h > plan.y + plan.h)) continue;
      if (hb && (x !== hb.x || y !== hb.y || w !== hb.w || h !== hb.h)) continue;
      // Lots as long as a block start where a block starts: a 3-tile side fills one
      // block, a 7-tile side spans two blocks and the one road between them (so a
      // 7x3 covers at most 3 road tiles, a 7x7 a cross), never parts of two roads.
      // Water landmarks whose coast doesn't meet a block (spec.offGrid, a second pass):
      // one tile off the grid towards the water, taking the unbuilt road line on that edge.
      const gx = w < 3 || x % S === 1 ? 0 : spec.offGrid && x % S === 2 ? 1 : spec.offGrid && x % S === 0 ? -1 : null;
      const gy = h < 3 || y % S === 1 ? 0 : spec.offGrid && y % S === 2 ? 1 : spec.offGrid && y % S === 0 ? -1 : null;
      if (gx === null || gy === null || (spec.offGrid && !gx === !gy)) continue;   // off the grid along one axis only
      if (prev && (prev.x < x || prev.y < y || prev.x + prev.w > x + w || prev.y + prev.h > y + h)) continue;
      if (spec.grows && spec.big && (x % S !== 1 || y % S !== 1)) continue;   // whole blocks
      // A small stage opens only where its final 7x3 lot will fit.
      if (spec.grows && (!st.busSite || spec.anywhere) && w * h < 21 && !spec.loose &&
        !pickBusSite(st, { x, y, w, h, kind: spec.kind })) continue;
      const bs = st.busSite;                                // the bus station's future lot: kept for it
      if (bs && spec.grows && !spec.anywhere && (x < bs.x || y < bs.y || x + w > bs.x + bs.w || y + h > bs.y + bs.h)) continue;
      let ok = true, trees = 0, houses = 0;
      for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w; dx++) {
        const t = idx(x + dx, y + dy);
        if ((planning && (planning.block[t] || planning.taken[t])) || (avoidPlans && st.planned[t])) { ok = false; break; }
        // A landmark bigger than a block, outside downtown, may take over the road
        // between the blocks it joins: a road line running through its inside (not
        // along its edge). Never the railway, the highway, the power line or bridges;
        // smaller lots never remove roads. Such tiles count like houses.
        const X = x + dx, Y = y + dy;
        const between = (w > 3 && X % S === 0 && X > x && X < x + w - 1) || (h > 3 && Y % S === 0 && Y > y && Y < y + h - 1);
        if (planning && between && !spec.sea && (X === C || Y === C)) { ok = false; break; }   // never across the main streets (they end at the coast)
        // On its planned site any street the lot spans may go (between blocks, or the shore line off the grid).
        const shore = (gx > 0 && dx === w - 1) || (gx < 0 && dx === 0) || (gy > 0 && dy === h - 1) || (gy < 0 && dy === 0);
        const street = st.road[t] && !st.rail[t] && !st.highway[t] && !st.power[t] && ((!!plan && (between || shore)) ||
          (spec.big && (clearsSuburbs || spec.grows) && between && (distC(X, Y) > R || prev || spec.clearsCore)));
        const bridgeEnd = street && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ex, ey]) => inside(X + ex, Y + ey) && st.road[idx(X + ex, Y + ey)] && st.water[idx(X + ex, Y + ey)]);
        if (street && !bridgeEnd && !st.water[t] && !st.reserved[t]) { houses += 0.5; continue; } // never cut a bridge off
        const sand = spec.sea && st.reserved[t] === RESERVED_BEACH;              // a seaside building may use the beach
        if (st.water[t] || st.road[t] || (st.reserved[t] && !sand) || (onLattice(X, Y) && !between && !shore)) { ok = false; break; }
        if (st.owner[t] >= 0) {
          // A replacement may clear small houses and the building it replaces; any
          // landmark may clear small houses and farms outside downtown.
          const o = st.buildings[st.owner[t]];
          const within = o.x >= x && o.y >= y && o.x + o.w <= x + w && o.y + o.h <= y + h;
          const suburb = clearsSuburbs && (spec.clearsCore || distC(x + dx, y + dy) > R); // clearsCore: may take small houses downtown too
          const small = (o.w === 1 && o.h === 1 && (o.kind === 'house' || (o.kind === 'farm' && suburb))) || HOMES.has(o.kind);
          const plant = (suburb && spec.place === 'industry' || spec.grows) && o.kind === 'industry' && within; // in the industrial quarter
          const clearable = !!plan || plant || (spec.replaces || suburb) && ((small && (!spec.spread || o.floors <= 3)) ||
            (spec.replaces && (o.kind === spec.replaces || (o.kind === 'big' && !spec.spread)) && within));
          if (!clearable) { ok = false; break; }
          houses += o.kind === 'big' ? 3 : 1;
        }
        trees += st.trees[t];
      }
      if (!ok) continue;
      // Look around the footprint: it needs a road, and a port needs the river.
      let nearRoad = false, nearLong = false;
      const wet = [0, 0, 0, 0];
      for (let r = 0; r < 4; r++) {
        const [ddx, ddy] = DIRS[r];
        for (let k = 0; k < (ddx ? h : w); k++) {
          const sx = ddx > 0 ? x + w : ddx < 0 ? x - 1 : x + k;
          const sy = ddy > 0 ? y + h : ddy < 0 ? y - 1 : y + k;
          if (!inside(sx, sy)) continue;
          const t = idx(sx, sy);
          if (st.road[t] && !st.water[t]) { nearRoad = true; if (r % 2 === (w >= h ? 0 : 1)) nearLong = true; }
          if (st.water[t] && (!st.road[t] || plan) && !st.lake[t] && (!spec.sea || st.sea[t])) wet[r]++;
        }
      }
      const wetSide = wet.indexOf(Math.max(...wet)), cx = x + w / 2 - 0.5, cy = y + h / 2 - 0.5;
      const L = { x, y, w, h, gx, gy, cx, cy, d: distC(cx, cy), houses, trees, nearRoad, nearLong, wet, wetSide, side: -1, recGap: 20, score: 0 };
      let turnedDown = false;
      for (const t of terms) {                              // PLACE_TERMS, in order
        if (t.test && !t.test(L, q)) { turnedDown = true; break; }
        if (t.score) L.score = t.score(L, q);
      }
      if (turnedDown) continue;
      const score = L.score;
      if (score > bestScore) {
        bestScore = score;
        const rot = spec.water ? wetSide
          : spec.faceRoad ? facing(st, x, y, w, h, w >= h ? [0, 2] : [1, 3]) // front on a long side, towards the street
          : spec.rotatable ? (w >= h ? 0 : 1) : facing(st, x, y, w, h);
        best = { x, y, w, h, rot, houses, side: L.side, off: gx ? 'x' : gy ? 'y' : '' };
      }
    }
  }
  return best;
}

// Per tile, the Chebyshev distance to the nearest tile of any rectangle in list
// (0 on them): two chamfer passes. lotGap reads from it the clear tiles between a
// lot and the nearest of them, capped: what looping over the list would give, at a
// cost that doesn't grow with the list (placements in a big city looped over thousands).
function gapField(list) {
  const f = new Int16Array(N * N).fill(N);
  for (const o of list) for (let ty = Math.max(0, o.y); ty < Math.min(N, o.y + o.h); ty++) for (let tx = Math.max(0, o.x); tx < Math.min(N, o.x + o.w); tx++) f[idx(tx, ty)] = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    let v = f[t];
    if (x > 0) v = Math.min(v, f[t - 1] + 1);
    if (y > 0) {
      v = Math.min(v, f[t - N] + 1);
      if (x > 0) v = Math.min(v, f[t - N - 1] + 1);
      if (x < N - 1) v = Math.min(v, f[t - N + 1] + 1);
    }
    f[t] = v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const t = idx(x, y);
    let v = f[t];
    if (x < N - 1) v = Math.min(v, f[t + 1] + 1);
    if (y < N - 1) {
      v = Math.min(v, f[t + N] + 1);
      if (x < N - 1) v = Math.min(v, f[t + N + 1] + 1);
      if (x > 0) v = Math.min(v, f[t + N - 1] + 1);
    }
    f[t] = v;
  }
  return f;
}
function lotGap(f, x, y, w, h, cap) {
  let m = Infinity;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) m = Math.min(m, f[idx(x + dx, y + dy)]);
  return Math.min(cap, Math.max(0, m - 1));
}

// ---------------------------------------------------------------- planned sites

// Every landmark's site is planned when the world is made (planLandmarks), so it
// opens on time, always in the same place. Until then the site is ordinary land:
// houses, towers, shops and parks may go up there, and make way (rehoused) when
// the landmark comes. Entries that grow in place (grows, growsIn) share the site of
// the first, sized for the biggest; the others each have their own. Not planned:
// spread kinds, and the ones with a placer of their own (stations, the airport,
// the rail terminal, offshore, bridges, the central park, retirements, the dock's growth).
const UNPLANNED = (s) => s.spread || s.retire || s.bridge || s.offshore || s.rail || s.stationGrow ||
  s.airport || s.terminal || s.reserved || s.dockGrow;
const PLAN_HEAD = (() => {                                  // SPECIALS index -> the entry whose site it uses
  const head = new Int16Array(SPECIALS.length).fill(-1), last = {};
  const order = SPECIALS.map((_, i) => i).sort((a, b) => SPECIALS[a].at - SPECIALS[b].at || a - b);
  for (const i of order) {
    const s = SPECIALS[i];
    if (UNPLANNED(s)) continue;
    head[i] = (s.grows || s.growsIn) && last[s.kind] !== undefined ? head[last[s.kind]] : i;
    last[s.kind] = i;
  }
  return head;
})();

// What the planner looks for: the first entry's place and population, the biggest
// entry's size.
function planSpec(head) {
  const s = SPECIALS[head];
  let big = s;
  SPECIALS.forEach((o, i) => { if (PLAN_HEAD[i] === head && o.w * o.h > big.w * big.h) big = o; });
  return {
    kind: s.kind, at: s.at, place: s.place, angle: s.angle, water: s.water, sea: s.sea, dock: s.dock, woods: s.woods,
    clearsCore: s.clearsCore, clears: s.clears, needsRoad: s.needsRoad, faceRoad: s.faceRoad || big.faceRoad,
    big: s.big || big.big, rotatable: s.rotatable || big.rotatable, w: big.w, h: big.h,
  };
}

// Land no site may take: the block row the railway runs through (where the main
// station grows) and the two places the rail terminal may go, at the ends of the line.
function planBlock(st) {
  const block = new Uint8Array(N * N), alongH = st.railAxis === 'h';
  const row0 = st.railLine - ((st.railLine - 1) % S + S) % S;          // the block holding the line
  const first = st.railLine - 3 - (((st.railLine - 4) % S) + S) % S;    // as in placeTerminal
  for (let a = 0; a < N; a++) for (let p = 0; p < N; p++) {
    const rail = p >= row0 && p < row0 + 3;
    const term = (a < 8 || a >= N - 8) && p >= first && p <= first + S + 6;
    if (rail || term) block[alongH ? idx(a, p) : idx(p, a)] = 1;
  }
  return block;
}

// The lattice edges along side r of a lot, and their end nodes; null if that side
// is not on a street line.
function sideEdges(x, y, w, h, r) {
  const [dx, dy] = DIRS[r], edges = [], nodes = [];
  const line = dy > 0 ? y + h : dy < 0 ? y - 1 : dx > 0 ? x + w : x - 1;
  if (line < 0 || line >= N || line % S !== 0) return null;
  const j = line / S;
  if (dy) for (let i = Math.floor(x / S); i <= Math.floor((x + w - 1) / S); i++) { edges.push(['h', i, j]); nodes.push([i, j], [i + 1, j]); }
  else for (let i = Math.floor(y / S); i <= Math.floor((y + h - 1) / S); i++) { edges.push(['v', j, i]); nodes.push([j, i], [j, i + 1]); }
  return { edges, nodes };
}
const edgeFree = (st, [d, i, j]) => { const c = edgeScan(st, d === 'v' ? 1 : 0, i, j); return !c.blocked && !c.wet; };
const sideOk = (spec, w, h, r) => !(spec.faceRoad && r % 2 !== (w >= h ? 0 : 1)); // the front: a long side (±y if square, as in searchLots)

// The side (rot 0..3) a street will reach the lot from: on a street line whose
// edges are dry and not reserved, a long side if it must face the street; the one
// nearest the centre. -1 if none.
function accessSide(st, x, y, w, h, spec) {
  let best = -1, bestD = Infinity;
  for (let r = 0; r < 4; r++) {
    const se = sideOk(spec, w, h, r) && sideEdges(x, y, w, h, r);
    if (!se || !se.edges.every((e) => edgeFree(st, e))) continue;
    const [dx, dy] = DIRS[r];
    const d = distC(dx > 0 ? x + w : dx < 0 ? x - 1 : x + w / 2, dy > 0 ? y + h : dy < 0 ? y - 1 : y + h / 2);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function planLandmarks(st) {
  const here = (s) => !(s.only && !s.only.includes(st.biome)) && !s.not?.includes(st.biome);
  const heads = [];
  for (let i = 0; i < SPECIALS.length; i++) if (PLAN_HEAD[i] === i && here(SPECIALS[i])) heads.push(i);
  const specs = new Map(heads.map((i) => [i, planSpec(i)]));
  heads.sort((a, b) => !!specs.get(b).sea - !!specs.get(a).sea || !!specs.get(b).water - !!specs.get(a).water || specs.get(a).at - specs.get(b).at || a - b); // the coast, then the shore, are scarce: first
  const block = planBlock(st);
  const find = (spec, i, planning) => {
    const ctx = { pop: spec.at, planning };
    const tries = spec.water ? [spec, { ...spec, anyHarbour: true }, { ...spec, anyHarbour: true, offGrid: true }] : [spec];
    for (const t of tries) { const b = searchLots(st, t, i, ctx); if (b) return b; }
    return null;
  };
  // A site that doesn't fit: plan again with other noise, unless it fits nowhere even alone.
  let run = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const taken = new Int16Array(N * N), sites = [], miss = [];
    const planning = { salt: attempt * 7919, taken, block, sites };
    for (const i of heads) {
      const spec = specs.get(i), b = find(spec, i, planning);
      if (!b) { miss.push(i); continue; }
      sites.push({ x: b.x, y: b.y, w: b.w, h: b.h, off: b.off, side: b.side, kind: spec.kind, head: i });
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) taken[idx(b.x + dx, b.y + dy)] = sites.length;
    }
    if (!run || miss.length < run.miss.length) run = { taken, sites, miss };
    const empty = { salt: 0, taken: new Int16Array(N * N), block, sites: [] };
    if (!run.miss.some((i) => find(specs.get(i), i, empty))) break;
  }
  st.plans = run.sites;
  st.planned = run.taken;                                   // plan index + 1 on its tiles
  st.planMiss = run.miss.map((i) => SPECIALS[i].kind);      // left to find a lot when they come
  st.planOf = new Int16Array(SPECIALS.length).fill(-1);
  const at = new Map(run.sites.map((p, k) => [p.head, k]));
  for (let i = 0; i < SPECIALS.length; i++) if (at.has(PLAN_HEAD[i])) st.planOf[i] = at.get(PLAN_HEAD[i]);
  const bus = run.sites.find((p) => p.kind === 'busstation');
  if (bus) st.busSite = { x: bus.x, y: bus.y, w: bus.w, h: bus.h };
}

// Before a landmark opens on its site: a street along its access side, joined to
// the town's streets by the shortest way over unbuilt lattice lines (no bridges).
function ensureAccess(st, plan, spec) {
  const { x, y, w, h, side } = plan;
  if (side < 0) return;
  for (let r = 0; r < 4; r++) {                             // a whole side on a street already
    const se = sideOk(spec, w, h, r) && sideEdges(x, y, w, h, r);
    if (se && se.edges.every((e) => edgeLevel(st, ...e))) return;
  }
  // Its own side, else any other that can still take a street (something may stand on the first by now).
  for (const r of [side, 0, 1, 2, 3]) {
    const se = sideOk(spec, w, h, r) && sideEdges(x, y, w, h, r);
    const fresh = se ? se.edges.filter((e) => !edgeLevel(st, ...e) && edgeFree(st, e)) : [];
    if (!fresh.length) continue;
    const path = roadPath(st, se.nodes) || [];
    const tier = tierIndex(st.pop);
    for (const [d, i, j] of [...fresh, ...path]) buildEdge(st, d, i, j, desiredRoadLevel(tier, d, i, j, st.pop));
    return;
  }
}

// The lattice edges from one of the nodes to the nearest node on a street, at most
// maxLen long; [] if one of them is on a street already, null if none is in reach.
function roadPath(st, nodes, maxLen = 12) {
  const from = new Int32Array(NI * NI).fill(-2), len = new Int16Array(NI * NI), q = [];
  for (const [i, j] of nodes) if (i >= 0 && j >= 0 && i < NI && j < NI && from[i + j * NI] === -2) { from[i + j * NI] = -1; q.push(i + j * NI); }
  for (let k = 0; k < q.length; k++) {
    const c = q[k], i = c % NI, j = (c / NI) | 0;
    if (nodeDegree(st, i, j)) {
      const path = [];
      for (let e = c; from[e] >= 0; e = from[e]) {
        const a = from[e], ai = a % NI, aj = (a / NI) | 0, ei = e % NI, ej = (e / NI) | 0;
        path.push(ai === ei ? ['v', ai, Math.min(aj, ej)] : ['h', Math.min(ai, ei), aj]);
      }
      return path;
    }
    if (len[c] >= maxLen) continue;
    for (const [di, dj] of DIRS) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= NI || nj >= NI || from[ni + nj * NI] !== -2) continue;
      const o = di ? 0 : 1, ei = Math.min(i, ni), ej = Math.min(j, nj);
      const sc = edgeScan(st, o, ei, ej);
      if (sc.blocked || sc.wet || edgeTiles(o ? 'v' : 'h', ei, ej).some(([tx, ty]) => st.planned[idx(tx, ty)])) continue;
      from[ni + nj * NI] = c; len[ni + nj * NI] = len[c] + 1; q.push(ni + nj * NI);
    }
  }
  return null;
}

// Takes the streets off a landmark's lot: the road tiles inside it and every
// lattice edge that runs through it (so they are never paved over it again).
function clearStreets(st, x, y, w, h) {
  const inLot = ([tx, ty]) => tx >= x && ty >= y && tx < x + w && ty < y + h;
  for (let j = 0; j < NI; j++) for (let i = 0; i < NI; i++) for (const dir of ['h', 'v']) {
    const arr = dir === 'h' ? st.hEdge : st.vEdge;
    if (arr[i + j * NI] && edgeTiles(dir, i, j).some(inLot)) arr[i + j * NI] = 0;
  }
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) st.road[idx(x + dx, y + dy)] = 0;
}

// Clears the footprint (small houses, big buildings inside it) and takes down
// every building of kind `old`, the one being replaced. Land left outside the
// footprint is freed for new houses. Returns the homes lost, which the new
// building keeps (`rehoused`), so the population never drops. all: on a planned
// site, everything standing there goes (towers, shops, parks), whole.
function demolishFor(st, old, x, y, w, h, all = false) {
  const inside = (t) => { const tx = t % N, ty = (t / N) | 0; return tx >= x && ty >= y && tx < x + w && ty < y + h; };
  let lost = 0;
  const knock = (b) => { lost += capacity(b); st.pop -= capacity(b); b.kind = 'gone'; };
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    const o = st.owner[idx(x + dx, y + dy)];
    if (o < 0) continue;
    const ob = st.buildings[o];
    if (ob.kind === 'farm') st.farmCount--;
    if (all) {
      if (ob.kind === 'gone') continue;
      knock(ob);
      for (let ty = ob.y; ty < ob.y + ob.h; ty++) for (let tx = ob.x; tx < ob.x + ob.w; tx++) {
        const t = idx(tx, ty);
        if (st.owner[t] !== ob.id) continue;
        st.ground[t] = G_GRASS;
        if (inside(t)) continue;
        st.owner[t] = -1;
        if (!st.inLots[t]) { st.inLots[t] = 1; st.lots.push(t); }
      }
      continue;
    }
    if (ob.kind === 'house' || ob.kind === 'big' || ob.kind === 'farm' || ob.kind === 'industry') knock(ob);
    else if (HOMES.has(ob.kind)) {                      // a family house goes whole: free its tiles outside the site
      knock(ob);
      for (let ty = ob.y; ty < ob.y + ob.h; ty++) for (let tx = ob.x; tx < ob.x + ob.w; tx++) {
        const t = idx(tx, ty);
        if (inside(t) || st.owner[t] !== ob.id) continue;
        st.owner[t] = -1;
        if (!st.inLots[t]) { st.inLots[t] = 1; st.lots.push(t); }
      }
    }
  }
  for (const b of st.buildings) {
    if (b.kind !== old) continue;
    knock(b);
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
      const t = idx(b.x + dx, b.y + dy);
      if (inside(t)) continue;
      st.owner[t] = -1;
      st.ground[t] = G_GRASS;
      if (!st.inLots[t]) { st.inLots[t] = 1; st.lots.push(t); }
    }
  }
  return lost;
}

// ---------------------------------------------------------------- railway

function railTile(st, a) {
  return st.railAxis === 'h' ? idx(a, st.railLine) : idx(st.railLine, a);
}

// Lay the next stretch of track, working outward from the centre.
function buildRail(st) {
  if (st.railLo <= 0 && st.railHi >= N) return false;
  const west = st.railHi >= N || (st.railLo > 0 && C - st.railLo <= st.railHi - C);
  for (let k = 0; k < S; k++) {
    const a = west ? --st.railLo : st.railHi++;
    if (a < 0 || a >= N) continue;
    const t = railTile(st, a);
    st.rail[t] = 1;
    st.trees[t] = 0;
    if (st.ground[t] === G_FIELD) st.ground[t] = G_GRASS;
  }
  st.railLo = Math.max(0, st.railLo);
  st.railHi = Math.min(N, st.railHi);
  return true;
}

// Offshore: an oil platform out at sea, at least three tiles from any land, well
// apart from the others and from the airport.
function placeOffshore(st, spec, n) {
  // Ships lie along the coast, 3x1; platforms keep well apart, ships a little less.
  const [w, h] = spec.ship && !st.seaVertical ? [spec.h, spec.w] : [spec.w, spec.h];
  const others = st.buildings.filter((o) => o.kind === 'oilrig' || o.kind === 'ship' || o.kind === 'cruise');
  let best = null, bestScore = -Infinity;
  for (let y = 3; y + h + 3 <= N; y++) for (let x = 3; x + w + 3 <= N; x++) {
    let ok = true;
    for (let dy = -3; dy < h + 3 && ok; dy++) for (let dx = -3; dx < w + 3; dx++) {
      const t = idx(x + dx, y + dy);
      if (!inside(x + dx, y + dy)) continue;
      if (!st.sea[t] || st.owner[t] >= 0) { ok = false; break; }
    }
    if (!ok) continue;
    let near = 30;
    for (const o of others) near = Math.min(near, Math.hypot(o.x - x, o.y - y));
    if (near < (spec.ship ? 6 : 10)) continue;
    const along = st.seaVertical ? x : y;
    const score = near - Math.abs(along - C) * 0.15 + hash01(x, y, st.seed + n) * 4;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  if (!best) return false;
  const turn = hash01(best.x, best.y, n) < 0.5 ? 0 : 2;
  let v = hash01(best.x, best.y, st.seed + n) * (1 << 30) | 0;
  if (spec.ship) v = (v & ~1) | (spec.tanker ? 1 : 0);                // odd: an oil tanker, even: a container ship
  const b = {
    id: 0, kind: spec.kind, x: best.x, y: best.y, w, h, floors: 1,
    rot: spec.ship ? (w > h ? turn : turn + 1) : hash01(best.x, best.y, n) * 4 | 0,
    d: distC(best.x, best.y), v, amb: 1, comm: false,
  };
  const popBefore = st.pop;
  addBuilding(st, b);
  b.builtAt = popBefore;
  return true;
}

// Diagonal banks: a land tile with water on two adjacent sides only becomes half
// water, cut diagonally, so the steps of a bank join up into a slant.
function smoothShore(st) {
  const wet = (x, y) => inside(x, y) && st.water[idx(x, y)] === 1;
  const shore = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (st.water[idx(x, y)]) continue;
    const n = wet(x, y - 1), e = wet(x + 1, y), s = wet(x, y + 1), w = wet(x - 1, y);
    if (n + e + s + w === 2 && n !== s) shore.push(idx(x, y));
  }
  for (const t of shore) { st.water[t] = 2; if (st.reserved[t] === RESERVED_BEACH) st.reserved[t] = 0; }
}

// A natural lake: an irregular blob (noise on its edge) about 2rx x 2ry tiles, turned
// either way, out of town and clear of the river, every corridor and kept site. The
// first spot (of 400 seeded tries) where it fits whole wins; if none, no lake.
function makeLake(st, seed, k, rx, ry) {
  const across = (x, y) => (st.railAxis === 'h' ? y : x), along = (x, y) => (st.railAxis === 'h' ? x : y);
  const corridor = (x, y) => [st.railLine, st.powerLine].some((l) => Math.abs(across(x, y) - l) <= 1) ||
    Math.abs(along(x, y) - st.hwLine) <= 3;                           // the railway, the power line, the highway
  for (let tr = 0; tr < 400; tr++) {
    const turn = hash01(seed, k * 1000 + tr, 41) < 0.5, [ax, ay] = turn ? [ry, rx] : [rx, ry];
    const cx = 4 + ax + Math.floor(hash01(seed, k * 1000 + tr, 42) * (N - 8 - 2 * ax));
    const cy = 4 + ay + Math.floor(hash01(seed, k * 1000 + tr, 43) * (N - 8 - 2 * ay));
    if (distC(cx, cy) < 22 + Math.max(ax, ay)) continue;               // out of the old town
    const tiles = [], p1 = hash01(seed, k, 44) * 6.3, p2 = hash01(seed, k, 45) * 6.3;
    let ok = true, x0 = N, x1 = 0, y0 = N, y1 = 0;
    for (let y = Math.floor(cy - ay - 3); y <= cy + ay + 3 && ok; y++) for (let x = Math.floor(cx - ax - 3); x <= cx + ax + 3; x++) {
      const u = (x - cx) / ax, w = (y - cy) / ay, r = Math.hypot(u, w), a = Math.atan2(w, u);
      // Lobes and bays round the edge, and a ragged shore from noise.
      const edge = 1 + 0.2 * Math.sin(3 * a + p1) + 0.12 * Math.sin(5 * a + p2) + (valueNoise(seed + 300 + k, x / 3, y / 3) - 0.5) * 0.35;
      const inLake = r < edge;
      if (r > 1.6) continue;
      if (!inside(x, y)) { ok = false; break; }
      const t = idx(x, y);
      if (st.water[t] || st.reserved[t] || corridor(x, y)) { ok = false; break; } // the lake and two tiles round it
      if (inLake) { tiles.push(t); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    const [lw, lh] = [x1 - x0 + 1, y1 - y0 + 1].sort((p, q) => q - p);
    if (!ok || tiles.length < rx * ry * 2.4 || lw < rx * 1.75 || lh < ry * 1.8) continue; // at least 15x10 for the big lake
    for (const t of tiles) { st.water[t] = 1; st.lake[t] = 1; st.reserved[t] = RESERVED_LAKE; st.trees[t] = 0; }
    return true;
  }
  return false;
}
const lakeSide = (st, t) => {
  const x = t % N, y = (t / N) | 0;
  return [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => inside(x + dx, y + dy) && st.lake[idx(x + dx, y + dy)]);
};

// Beach maps: the sea is kept free (reserved), and so is the sand along it: land
// within two tiles of the sea, or four along wide stretches of beach (whole
// 12-tile sections of the coast), except road lines.
// Beach maps: two stretches of the coast kept for the seaport (7 wide: two blocks
// and the road between) and the marina (one block). There the sea is exactly
// SEA_DEPTH deep, so its first row is a road line and the block behind it meets
// the water along its whole length; the beach there is 4 deep, so the block stays
// free (reserved sand) until its landmark comes. Clear of the river mouth and the
// highway, as near the middle of the coast as can be. riverAt(a) is the river's
// centre line at a along the river. Fixed by the seed.
function pickHarbours(st, seed, vertical, riverAt) {
  const land = st.seaSide > 0 ? N - SEA_DEPTH - 3 : SEA_DEPTH;        // first row of the block behind the quay
  let lo = N, hi = -1;                                                  // the river near the coast
  for (let b = land - 4; b <= land + 6; b++) { const c = riverAt(b); lo = Math.min(lo, c - 1); hi = Math.max(hi, c + 1); }
  const hwLine = hash01(seed, 9) < 0.5 ? C - 36 : C + 36;               // the highway crosses the coast here (see below)
  const out = {}, taken = [];
  for (const [kind, len] of [['seaport', 7], ['marina', 3]]) {
    let best = null, bestScore = Infinity;
    for (let a = 1 + S; a + len < N - S; a += S) {
      const free = (l, h, gap) => a + len + gap <= l || a - gap > h;
      if (!free(lo, hi, 6) || !free(hwLine - 1, hwLine + 1, 4) || taken.some(([l, h]) => !free(l, h, S))) continue;
      const score = Math.abs(a + len / 2 - C) + hash01(a, len, seed + 61) * 6;
      if (score < bestScore) { bestScore = score; best = a; }
    }
    if (best === null) continue;
    taken.push([best, best + len - 1]);
    out[kind] = vertical ? { a: best, len, x: best, y: land, w: len, h: 3 } : { a: best, len, x: land, y: best, w: 3, h: len };
  }
  return out;
}

function markBeach(st) {
  const harbour = (x, y) => Object.values(st.harbours || {}).some((h) => {
    const a = st.seaVertical ? x : y;
    return a >= h.a - 1 && a <= h.a + h.len;
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    if (st.sea[t]) { st.reserved[t] = RESERVED_SEA; continue; }
    if (st.water[t] === 1) continue;
    const r = harbour(x, y) || hash01(Math.floor(x / 12), Math.floor(y / 12), st.seed + 31) < 0.45 ? 4 : 2;
    let near = false;
    for (let dy = -r; dy <= r && !near; dy++) for (let dx = -r; dx <= r; dx++) if (inside(x + dx, y + dy) && st.sea[idx(x + dx, y + dy)]) { near = true; break; }
    if (!near) continue;
    st.beach[t] = 1;
    if (!onLattice(x, y) && !st.water[t]) st.reserved[t] = RESERVED_BEACH;
  }
}

// The airport site: 7 tiles wide and AIRPORT_DEPTH deep (towards the centre),
// top-left tile (x0, y0), size w x h, and f, the direction (in lattice steps)
// from its front towards the centre.
const AIRPORT_DEPTH = 11;
function pickAirportSite(st) {
  const alongH = st.railAxis === 'h';
  let best = null, bestScore = -Infinity;
  for (const deepY of [true, false]) {
    const w = deepY ? 7 : AIRPORT_DEPTH, h = deepY ? AIRPORT_DEPTH : 7;
    for (let j0 = 1; j0 * S + h + 1 < N; j0++) for (let i0 = 1; i0 * S + w + 1 < N; i0++) {
      const x0 = i0 * S + 1, y0 = j0 * S + 1, cx = x0 + (w - 1) / 2, cy = y0 + (h - 1) / 2, d = distC(cx, cy);
      if (d < 40 || d > 52) continue;
      if ((Math.abs(cy - C) >= Math.abs(cx - C)) !== deepY) continue;         // deep side points at the centre
      const across = alongH ? [y0 - 1, y0 + h] : [x0 - 1, x0 + w];               // across the railway
      const along = alongH ? [x0 - 1, x0 + w] : [y0 - 1, y0 + h];
      if (across[1] >= st.powerLine - 1) continue;                               // beyond the power line
      if (across[0] <= st.railLine + 1 && across[1] >= st.railLine - 1) continue; // on the railway
      if (st.hwLine > C ? along[1] >= st.hwLine - 2 : along[0] <= st.hwLine + 2) continue; // beyond the highway
      let ok = true;
      for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
        const t = idx(x, y);
        if (st.water[t] || (st.reserved[t] && !onLattice(x, y))) { ok = false; break; }
      }
      if (!ok) continue;
      const score = -Math.abs(d - 46) + hash01(i0, j0, st.seed + 77) * 3;
      if (score > bestScore) { bestScore = score; best = { x0, y0, w, h }; }
    }
  }
  if (!best) return null;
  const dx = C - (best.x0 + (best.w - 1) / 2), dy = C - (best.y0 + (best.h - 1) / 2);
  best.f = best.h > best.w ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
  return best;
}

// Places an airport stage in the reserved site, its terminal on the front (the
// town side, where the access road runs); bigger stages reach further back.
function placeAirport(st, spec) {
  const A = st.airport;
  if (!A) return true;
  const hs = spec.h, [fx, fy] = A.f;
  let x = A.x0, y = A.y0 + AIRPORT_DEPTH - hs, w = 7, h = hs, rot = 0;
  if (fy < 0) { y = A.y0; rot = 2; }
  else if (fx > 0) { w = hs; h = 7; x = A.x0 + AIRPORT_DEPTH - hs; y = A.y0; rot = 1; }
  else if (fx < 0) { w = hs; h = 7; y = A.y0; rot = 3; }
  if (st.buildings.some((b) => b.kind === 'airport' && b.w * b.h >= w * h)) return true;
  const popBefore = st.pop, first = !st.buildings.some((o) => o.kind === 'airport');
  demolishFor(st, 'airport', x, y, w, h);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) st.reserved[idx(x + dx, y + dy)] = 0;
  const b = {
    id: 0, kind: 'airport', x, y, w, h, floors: 1, rot,
    d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5), v: hash01(x, y, st.seed) * (1 << 30) | 0, amb: 1, comm: false,
  };
  addBuilding(st, b);
  b.builtAt = popBefore;
  if (first) airportRoad(st);                          // st.airport is shared by snapshots: never write to it
  return true;
}

// The road to the airport: along the front of the site, then straight towards
// the centre until it meets a street (or something it may not cross).
function airportRoad(st) {
  const { x0, y0, f: [fx, fy] } = st.airport;
  const i0 = (x0 - 1) / S, j0 = (y0 - 1) / S;
  const free = (dir, i, j) => edgeTiles(dir, i, j).every(([x, y]) => {
    const t = idx(x, y);
    return inside(x, y) && st.owner[t] < 0 && st.reserved[t] !== RESERVED_HIGHWAY && st.reserved[t] !== RESERVED_AIRPORT;
  });
  let i, j;
  if (fx === 0) {
    j = fy > 0 ? j0 + (AIRPORT_DEPTH + 1) / S : j0;
    for (let k = 0; k < 2; k++) if (!edgeLevel(st, 'h', i0 + k, j) && free('h', i0 + k, j)) buildEdge(st, 'h', i0 + k, j, R_PAVED);
    i = i0 + 1;
  } else {
    i = fx > 0 ? i0 + (AIRPORT_DEPTH + 1) / S : i0;
    for (let k = 0; k < 2; k++) if (!edgeLevel(st, 'v', i, j0 + k) && free('v', i, j0 + k)) buildEdge(st, 'v', i, j0 + k, R_PAVED);
    j = j0 + 1;
  }
  for (let n = 0; n < 16; n++) {
    const dir = fx === 0 ? 'v' : 'h', ei = fx < 0 ? i - 1 : i, ej = fy < 0 ? j - 1 : j;
    const ni = i + fx, nj = j + fy;
    if (ni < 0 || nj < 0 || ni >= NI || nj >= NI) return;
    const reached = nodeDegree(st, ni, nj) > 0;
    if (!edgeLevel(st, dir, ei, ej)) {
      if (!free(dir, ei, ej)) return;
      buildEdge(st, dir, ei, ej, R_PAVED);
    }
    if (reached) return;
    i = ni; j = nj;
  }
}

// The bus station's final 7x3 lot, chosen when it first opens: its block and a
// neighbouring one with the road between, free of landmarks, railway, highway,
// power line and water. Other landmarks keep off it so the station can grow in place.
function pickBusSite(st, b) {
  if (b.w * b.h >= 21) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const bx = b.x - ((b.x - 1) % S), by = b.y - ((b.y - 1) % S);
  let best = null, bestCost = Infinity;
  for (const [x, y, w, h] of [[bx, by, 7, 3], [bx - S, by, 7, 3], [bx, by, 3, 7], [bx, by - S, 3, 7]]) {
    if (x < 0 || y < 0 || x + w > N || y + h > N) continue;
    let ok = true, cost = 0;
    for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w; dx++) {
      const t = idx(x + dx, y + dy), o = st.owner[t];
      if (st.water[t] || st.rail[t] || st.highway[t] || st.power[t] || st.reserved[t]) { ok = false; break; }
      if (o < 0) continue;
      const k = st.buildings[o].kind;
      if (k === 'big') cost += 2;
      else if (k === 'house' || k === 'industry') cost += 1;
      else if (k !== b.kind) { ok = false; break; }
    }
    if (ok && cost < bestCost) { bestCost = cost; best = { x, y, w, h }; }
  }
  return best;
}

// The rail terminal: 7x7 tiles astride the railway (3 rows either side of it),
// at one end of the line (by the edge of the map). It clears what stands there
// outside downtown (houses, farms, small industry, streets), keeping the homes.
function placeTerminal(st, spec, n) {
  if (st.railLo > 0 || st.railHi < N) return false;                       // wait for the line to be finished
  const alongH = st.railAxis === 'h';
  // A small spread building (a shop, a playground…) wholly inside the site may go
  // too, but only if no site is free without that (so cities where it fits keep it).
  const small = (o, x, y) => NOT_LANDMARK.has(o.kind) && !PLAIN_KINDS.has(o.kind) && o.w * o.h <= 4 &&
    o.x >= x && o.y >= y && o.x + o.w <= x + 7 && o.y + o.h <= y + 7;
  const find = (loose) => {
    let best = null;
    for (const a0 of [1, N - 8]) {
      // Astride the railway on whole blocks: the two blocks (and the road between)
      // that hold the line, so it takes a cross of roads like any 7x7.
      const first = st.railLine - 3 - (((st.railLine - 4) % S) + S) % S;  // the block start at or before railLine - 3
      for (const c0 of [first, first + S]) {
        if (st.railLine < c0 || st.railLine > c0 + 6) continue;          // the line must run through it
        const [x, y, w, h] = alongH ? [a0, c0, 7, 7] : [c0, a0, 7, 7];
        let ok = true, cost = 0;
        for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w; dx++) {
          const t = idx(x + dx, y + dy), o = st.owner[t];
          if (st.water[t] || st.highway[t] || st.power[t] || (st.reserved[t] && st.reserved[t] !== RESERVED_RAIL)) { ok = false; break; }
          if (o >= 0) {
            const k = st.buildings[o].kind;
            if (!['house', 'farm', 'industry', 'big', 'house2', 'lhouse'].includes(k) && !(loose && small(st.buildings[o], x, y))) { ok = false; break; }
            cost++;
          }
          if (st.road[t]) cost += 0.5;
        }
        if (ok && (!best || cost < best.cost)) best = { x, y, w, h, cost };
      }
    }
    return best;
  };
  const best = find(false) || find(true);
  if (!best) return false;
  const { x, y, w, h } = best;
  const popBefore = st.pop;
  let rehoused = demolishFor(st, '-', x, y, w, h);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {          // small spread buildings left on the site
    const t = idx(x + dx, y + dy), o = st.owner[t] >= 0 ? st.buildings[st.owner[t]] : null;
    if (o && o.kind !== 'gone' && small(o, x, y)) {
      rehoused += capacity(o); st.pop -= capacity(o); o.kind = 'gone';
      for (let ty = o.y; ty < o.y + o.h; ty++) for (let tx = o.x; tx < o.x + o.w; tx++) st.ground[idx(tx, ty)] = G_GRASS;
    }
  }
  clearStreets(st, x, y, w, h);
  const towardsCentre = st.railLine < C;
  const rot = alongH ? (towardsCentre ? 0 : 2) : (towardsCentre ? 1 : 3);
  const b = {
    id: 0, kind: 'railterminal', x, y, w, h, floors: 1, rot,
    d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5), v: hash01(x, y, st.seed + n) * (1 << 30) | 0, amb: 1, comm: false,
  };
  if (rehoused) b.rehoused = rehoused;
  addBuilding(st, b);
  b.builtAt = popBefore;
  return true;
}

// The dockyard: its first stage (spec.opens square, 2x2) takes part of the waterfront
// of its site along the river (found like any other lot, spec.w x spec.h) and keeps
// the rest free, so it can later grow to the whole site in place (growDock).
// st.dock is replaced, never changed.
function openDock(st, spec, site, n, planned = false) {
  const { x, y, w, h, rot } = site;
  const before = st.pop, rehoused = site.houses || planned ? demolishFor(st, '-', x, y, w, h, planned) : 0;  // the site may take houses and streets
  if (site.houses || planned) clearStreets(st, x, y, w, h);
  const o = spec.opens;
  const bx = rot === 1 ? x + w - o : rot === 3 ? x : x + 1;
  const by = rot === 0 ? y + h - o : rot === 2 ? y : y + 1;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    const tx = x + dx, ty = y + dy;
    if (tx >= bx && tx < bx + o && ty >= by && ty < by + o) continue;
    st.reserved[idx(tx, ty)] = RESERVED_DOCK;
    st.trees[idx(tx, ty)] = 0;
  }
  st.dock = { x, y, w, h, rot, off: site.off };
  return addDock(st, bx, by, o, o, rot, n, rehoused, before);
}

function growDock(st, spec) {
  const D = st.dock;
  if (!D) return false;                                 // the port hasn't opened yet: wait for it
  if (st.buildings.some((b) => b.kind === 'port' && b.w * b.h >= D.w * D.h)) return true;
  const before = st.pop, lost = demolishFor(st, 'port', D.x, D.y, D.w, D.h);
  for (let dy = 0; dy < D.h; dy++) for (let dx = 0; dx < D.w; dx++) st.reserved[idx(D.x + dx, D.y + dy)] = 0;
  clearStreets(st, D.x, D.y, D.w, D.h);                 // the road between the two blocks it now joins
  addDock(st, D.x, D.y, D.w, D.h, D.rot, 1, lost, before);
  if (D.off) st.buildings[st.buildings.length - 1].offGrid = D.off;   // covers the road line on its shore edge
  return true;
}

function addDock(st, x, y, w, h, rot, n, rehoused = 0, popBefore = st.pop) {
  const b = {
    id: 0, kind: 'port', x, y, w, h, floors: 1, rot,
    d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5), v: hash01(x, y, st.seed + n) * (1 << 30) | 0, amb: 1, comm: false,
  };
  if (rehoused) b.rehoused = rehoused;
  addBuilding(st, b);
  b.builtAt = popBefore;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) st.ground[idx(x + dx, y + dy)] = G_PLAZA;
  return true;
}

// Cross streets allowed over the highway: every third road line (12 tiles apart),
// away from the railway bridge.
export function hwCrossing(st, a) {
  if (a % S !== 0) return false;
  return ((a - C) / S) % 3 === 0 && Math.abs(a - st.railLine) > 6;
}

// Build the next stretch of the highway, working outward from the middle.
function buildHighway(st) {
  if (st.hwLo <= 0 && st.hwHi >= N) return false;
  const west = st.hwHi >= N || (st.hwLo > 0 && C - st.hwLo <= st.hwHi - C);
  for (let k = 0; k < S; k++) {
    const a = west ? --st.hwLo : st.hwHi++;
    if (a < 0 || a >= N) continue;
    for (const o of HW_ACROSS) {
      const t = st.railAxis === 'h' ? idx(st.hwLine + o, a) : idx(a, st.hwLine + o);
      if (st.sea[t]) continue;                          // it ends at the coast
      st.highway[t] = 1;
      st.trees[t] = 0;
      if (st.ground[t] === G_FIELD) st.ground[t] = G_GRASS;
    }
  }
  st.hwLo = Math.max(0, st.hwLo);
  st.hwHi = Math.min(N, st.hwHi);
  return true;
}

// String the next stretch of the power line, working outward from the middle.
function buildPower(st) {
  if (st.powerLo <= 0 && st.powerHi >= N) return false;
  const west = st.powerHi >= N || (st.powerLo > 0 && C - st.powerLo <= st.powerHi - C);
  for (let k = 0; k < S; k++) {
    const a = west ? --st.powerLo : st.powerHi++;
    if (a < 0 || a >= N) continue;
    const t = st.railAxis === 'h' ? idx(a, st.powerLine) : idx(st.powerLine, a);
    st.power[t] = 1;
    st.trees[t] = 0;
    if (st.ground[t] === G_FIELD) st.ground[t] = G_GRASS;
  }
  st.powerLo = Math.max(0, st.powerLo);
  st.powerHi = Math.min(N, st.powerHi);
  return true;
}

// Stations sit on the track between two cross streets (3 tiles), spaced along the line.
function placeStation(st, spec, n) {
  const stations = st.buildings.filter((b) => b.kind === 'station');
  const limit = reach(st.pop) + 6;
  let best = -1, bestScore = -Infinity;
  for (let a = 1; a + 3 <= N; a += S) {
    let ok = true;
    for (let k = 0; k < 3; k++) {
      const t = railTile(st, a + k);
      if (!st.rail[t] || st.water[t] || st.owner[t] >= 0) ok = false;
    }
    if (!ok) continue;
    const mid = a + 1;
    const d = Math.hypot(mid - C, st.railLine - C);
    if (stations.length && d > limit) continue;
    const gap = Math.min(Infinity, ...stations.map((b) => Math.abs((st.railAxis === 'h' ? b.x : b.y) + 1 - mid)));
    if (gap < 14) continue;
    const score = -d + hash01(a, n, st.seed) * 2;
    if (score > bestScore) { bestScore = score; best = a; }
  }
  if (best < 0) return false;
  const h = st.railAxis === 'h';
  const b = {
    id: 0, kind: 'station', x: h ? best : st.railLine, y: h ? st.railLine : best, w: h ? 3 : 1, h: h ? 1 : 3,
    floors: 1, rot: h ? 0 : 1, d: Math.hypot(best + 1 - C, st.railLine - C), v: hash01(best, n) * (1 << 30) | 0, amb: 1, comm: false,
  };
  if (!stations.length) b.main = 1;                    // the first one is the town's main station, which grows
  addBuilding(st, b);
  return true;
}

// The main station grows in place along the line: 3 -> 5 tiles of platforms (over
// the cross street next to it), then a 7x3 terminal on the whole block row the rail
// runs through. It may clear houses, industry and small shops on the way (rehoused,
// so the population never drops), and the street across the line inside it.
function growStation(st, spec) {
  const old = st.buildings.find((b) => b.kind === 'station' && b.main);
  if (!old) return false;                               // not opened yet: wait for it
  const hAx = st.railAxis === 'h', L = spec.stationGrow, len = hAx ? old.w : old.h, s0 = hAx ? old.x : old.y;
  if (len >= L) return true;
  const across = L >= 7 ? 3 : 1, c0 = st.railLine - (across - 1) / 2;
  const small = (o, x, y, w, h) => NOT_LANDMARK.has(o.kind) && !PLAIN_KINDS.has(o.kind) && o.w * o.h <= 4 &&
    o.x >= x && o.y >= y && o.x + o.w <= x + w && o.y + o.h <= y + h;
  let best = null;
  const moveOk = L >= 7 && st.pop >= spec.at;            // the terminal may move along the line if it can't grow in place
  for (let pass = 0; pass < (moveOk ? 2 : 1) && !best; pass++)
  for (let a = pass ? 1 : s0 + len - L; a <= (pass ? N - L : s0); a++) {
    if (L >= 7 && a % S !== 1) continue;                // whole blocks
    const [x, y, w, h] = hAx ? [a, c0, L, across] : [c0, a, across, L];
    if (x < 0 || y < 0 || x + w > N || y + h > N) continue;
    let ok = true, cost = 0;
    for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w; dx++) {
      const X = x + dx, Y = y + dy, t = idx(X, Y), onLine = (hAx ? Y : X) === st.railLine;
      const bridgeEnd = st.road[t] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ex, ey]) => inside(X + ex, Y + ey) && st.water[idx(X + ex, Y + ey)]);
      if (st.water[t] || st.highway[t] || st.power[t] || (st.reserved[t] && !(onLine && st.reserved[t] === RESERVED_RAIL)) || bridgeEnd || (onLine && !st.rail[t])) { ok = false; break; }
      if (st.road[t] && !onLattice(X, Y)) { ok = false; break; }
      const o = st.owner[t];
      if (o < 0 || o === old.id) continue;
      const ob = st.buildings[o];
      if (['house', 'big', 'farm', 'industry'].includes(ob.kind) || HOMES.has(ob.kind) || small(ob, x, y, w, h)) cost++;
      else { ok = false; break; }
    }
    if (!ok) continue;
    const score = -cost - (pass ? Math.abs(a + (L - 1) / 2 - C) * 0.5 : 0) + hash01(a, L, st.seed) * 0.5;
    if (!best || score > best.score) best = { x, y, w, h, score };
  }
  if (!best) return false;
  const { x, y, w, h } = best, popBefore = st.pop;
  let rehoused = demolishFor(st, '-', x, y, w, h);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {          // small shops left on the site
    const o = st.owner[idx(x + dx, y + dy)];
    if (o < 0 || o === old.id) continue;
    const ob = st.buildings[o];
    if (ob.kind === 'gone' || !small(ob, x, y, w, h)) continue;
    rehoused += capacity(ob); st.pop -= capacity(ob); ob.kind = 'gone';
  }
  rehoused += old.rehoused || 0;
  old.kind = 'gone';
  for (let dy = 0; dy < old.h; dy++) for (let dx = 0; dx < old.w; dx++) {   // moved: free what the old station left behind
    const X = old.x + dx, Y = old.y + dy, t = idx(X, Y);
    if (X >= x && Y >= y && X < x + w && Y < y + h) continue;
    st.owner[t] = -1;
    st.ground[t] = G_GRASS;
  }
  clearStreets(st, x, y, w, h);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) st.ground[idx(x + dx, y + dy)] = G_PLAZA;
  const b = {
    id: 0, kind: 'station', x, y, w, h, floors: 1, rot: hAx ? 0 : 1, main: 1,
    d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5), v: old.v, amb: 1, comm: false,
  };
  if (rehoused) b.rehoused = rehoused;
  addBuilding(st, b);
  b.builtAt = popBefore;
  return true;
}

// ---------------------------------------------------------------- big buildings

// Downtown redevelopment: a 2x2 corner of a block, or a whole 3x3 block, of ordinary
// buildings is replaced by one hotel, office tower or business centre housing more people.
function redevelop(st, rng, tier) {
  const size = tier >= 5 && rng.next() < 0.06 ? 3 : 2; // whole-block business centres stay rare
  const R = coreRadius(st.pop);
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 12; k++) {
    const spread = Math.max(1, R / S);
    const bi = CI + Math.round((rng.next() * 2 - 1) * spread) - (rng.next() < 0.5 ? 1 : 0);
    const bj = CI + Math.round((rng.next() * 2 - 1) * spread) - (rng.next() < 0.5 ? 1 : 0);
    if (bi < 0 || bj < 0 || bi >= NI || bj >= NI) continue;
    const x = bi * S + 1 + (size === 2 ? rng.int(2) : 0);
    const y = bj * S + 1 + (size === 2 ? rng.int(2) : 0);
    if (x + size > N || y + size > N) continue;
    const d = distC(x + size / 2, y + size / 2);
    if (d > R * 1.1) continue;
    let ok = true;
    const ids = new Set();
    for (let dy = 0; dy < size && ok; dy++) for (let dx = 0; dx < size; dx++) {
      const t = idx(x + dx, y + dy);
      const o = st.owner[t];
      if (o < 0) { // the block's inner courtyard (no road access) may be built over
        if (st.water[t] || st.road[t] || st.reserved[t]) { ok = false; break; }
        continue;
      }
      const b = st.buildings[o];
      if (b.kind !== 'house' || b.w !== 1) { ok = false; break; }
      ids.add(o);
    }
    if (!ok || ids.size < size * size - 1) continue;
    const score = -d + rng.next() * 4;
    if (score > bestScore) { bestScore = score; best = { x, y, ids }; }
  }
  if (!best) return false;
  let old = 0, tallest = 1, comm = 0;
  for (const id of best.ids) {
    const b = st.buildings[id];
    old += capacity(b);
    tallest = Math.max(tallest, b.floors);
    comm += b.comm ? 1 : 0;
    b.kind = 'gone'; // demolished; its id stays so the sequence never renumbers
  }
  const nb = {
    id: 0, kind: 'big', x: best.x, y: best.y, w: size, h: size, floors: 1, d: distC(best.x + size / 2, best.y + size / 2),
    rot: facing(st, best.x, best.y, size, size), v: rng.int(1 << 30), amb: rng.range(0.8, 1), comm: comm > 0,
  };
  // Never fewer homes than before: at least as tall as the tallest it replaces.
  nb.floors = tallest + 2;
  while (capacity(nb) < old * 1.1) nb.floors++;
  st.pop -= old;
  addBuilding(st, nb);
  return true;
}

// Industrial merger: a 2x2 corner of a block, or (in a bigger city) a whole 3x3
// block, of small industry becomes one big plant. Industry houses nobody, so the
// population does not change.
function mergeIndustry(st, rng, tier) {
  const small = [];
  for (let k = 0; k < 24 && small.length < 6; k++) {
    const b = st.buildings[rng.int(st.buildings.length)];
    if (b.kind === 'industry' && b.w <= 2) small.push(b);
  }
  if (!small.length) return false;
  const size = tier >= 4 && rng.next() < 0.4 ? 3 : 2;
  for (const s of small) {
    const bi = Math.floor(s.x / S), bj = Math.floor(s.y / S);
    const x = bi * S + 1 + (size === 2 ? (s.x - bi * S - 1 >= 1 ? 1 : 0) : 0);
    const y = bj * S + 1 + (size === 2 ? (s.y - bj * S - 1 >= 1 ? 1 : 0) : 0);
    if (x + size > N || y + size > N) continue;
    const ids = new Set();
    let ok = true;
    for (let dy = 0; dy < size && ok; dy++) for (let dx = 0; dx < size; dx++) {
      const t = idx(x + dx, y + dy), o = st.owner[t];
      if (o < 0) { if (st.water[t] || st.road[t] || st.reserved[t]) { ok = false; break; } continue; }
      const b = st.buildings[o];
      const within = b.x >= x && b.y >= y && b.x + b.w <= x + size && b.y + b.h <= y + size;
      if (b.kind !== 'industry' || b.w >= size || !within) { ok = false; break; }
      ids.add(o);
    }
    let tiles = 0;
    for (const id of ids) tiles += st.buildings[id].w * st.buildings[id].h;
    if (!ok || tiles < size * size - (size === 3 ? 2 : 1)) continue;
    for (const id of ids) st.buildings[id].kind = 'gone';
    addBuilding(st, {
      id: 0, kind: 'industry', x, y, w: size, h: size, floors: 1, d: distC(x + size / 2, y + size / 2),
      rot: facing(st, x, y, size, size), v: rng.int(1 << 30), amb: 1, comm: false,
    });
    return true;
  }
  return false;
}

// Family houses, out in the suburbs: two or three neighbouring small houses (or
// empty lots) in one block become one house with a yard. A 2x1 house, or an L
// house on a 2x2 corner of a block: three tiles of house, the fourth (`cut`) its
// garden. Nobody loses a home: it houses at least the people it replaced.
const HOMES = new Set(['house2', 'lhouse']);
function buildHome(st, rng) {
  let count = 0;
  for (const b of st.buildings) if (HOMES.has(b.kind)) count++;
  if (count >= Math.min(160, 6 + st.pop / 2500)) return false;
  const R = coreRadius(st.pop), far = reach(st.pop);
  for (let k = 0; k < 6; k++) {
    const a = rng.next() * Math.PI * 2, r = R * 1.2 + rng.next() * Math.max(1, far - R * 1.2);
    const bi = Math.floor((C + Math.cos(a) * r) / S), bj = Math.floor((C + Math.sin(a) * r) / S);
    const L = rng.next() < 0.4, wide = rng.next() < 0.5;
    const w = L || wide ? 2 : 1, h = L || !wide ? 2 : 1;
    const x = bi * S + 1 + rng.int(4 - w), y = bj * S + 1 + rng.int(4 - h);
    if (x < 1 || y < 1 || x + w >= N || y + h >= N) continue;
    const bs = st.busSite;
    if (bs && x < bs.x + bs.w && bs.x < x + w && y < bs.y + bs.h && bs.y < y + h) continue;
    const cut = L ? rng.int(4) : undefined;
    const ids = new Set();
    let ok = true, road = false;
    for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w; dx++) {   // an L house owns its garden corner too
      const tx = x + dx, ty = y + dy, t = idx(tx, ty), o = st.owner[t];
      if (st.water[t] || st.road[t] || st.reserved[t] || onLattice(tx, ty)) { ok = false; break; }
      for (const [nx, ny] of [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]) if (inside(nx, ny) && st.road[idx(nx, ny)]) road = true;
      if (o < 0) continue;
      const b = st.buildings[o];
      if (b.kind !== 'house' || b.w !== 1 || b.floors > 2 || b.comm) { ok = false; break; }
      ids.add(o);
    }
    if (!ok || !road || !ids.size) continue;
    let lost = 0;
    for (const id of ids) { const b = st.buildings[id]; lost += capacity(b); st.pop -= capacity(b); b.kind = 'gone'; }
    // A 2x1 house faces the street: with a long side if a street runs along one (the
    // wide model), else with a short end (the deep model, running back from the street).
    const long = w > h ? [0, 2] : [1, 3], short = w > h ? [1, 3] : [0, 2];
    // An L house turns its full row (the garage wing) to the street: the missing
    // corner at the back.
    const gapBehind = (r) => ((cut & 1) - 0.5) * DIRS[r][0] + ((cut >> 1) - 0.5) * DIRS[r][1] < 0;
    const lSides = L ? [0, 1, 2, 3].filter((r) => sideRoad(st, x, y, w, h, r) && gapBehind(r)) : [];
    const sides = L ? (lSides.length ? lSides : [0, 1, 2, 3]) : long.some((r) => sideRoad(st, x, y, w, h, r)) ? long : short;
    const home = {
      id: 0, kind: L ? 'lhouse' : 'house2', x, y, w, h, floors: 1 + rng.int(2), d: distC(x + w / 2 - 0.5, y + h / 2 - 0.5),
      rot: facing(st, x, y, w, h, sides), v: rng.int(1 << 30), amb: 1, comm: false,
    };
    if (L) home.cut = cut;
    if (lost) home.rehoused = lost;
    addBuilding(st, home);
    return true;
  }
  return false;
}

// The suspension bridge: towers and cables over an existing road bridge, the
// widest road across the river, nearest the centre (at least 3 tiles of water).
// It spans the bridge and one land tile at each end, and owns no tiles: the road
// stays a road. Placed along x (rot 0) or along y (rot 1, model turned).
function placeBridge(st, spec) {
  const wetRoad = (x, y) => inside(x, y) && st.water[idx(x, y)] && st.road[idx(x, y)] && !st.rail[idx(x, y)] && !st.highway[idx(x, y)];
  const landRoad = (x, y) => inside(x, y) && st.road[idx(x, y)] && !st.water[idx(x, y)];
  let best = null, bestScore = -Infinity;
  for (const alongX of [true, false]) for (let line = 0; line < N; line += S) for (let a = 1; a < N - 1; a++) {
    const at = (k) => (alongX ? [k, line] : [line, k]);
    if (!wetRoad(...at(a)) || wetRoad(...at(a - 1))) continue;          // the start of a run over water
    let e = a;
    while (e + 1 < N && wetRoad(...at(e + 1))) e++;
    if (e - a + 1 < 3 || !landRoad(...at(a - 1)) || !landRoad(...at(e + 1))) continue;
    let level = 9;
    for (let k = a; k <= e; k++) level = Math.min(level, st.road[idx(...at(k))]);
    const [mx, my] = at((a + e) / 2);
    const score = level * 20 - distC(mx, my);
    if (score > bestScore) { bestScore = score; best = { alongX, line, a: a - 1, e: e + 1 }; }
  }
  if (!best) return false;
  const L = best.e - best.a + 1;
  const [x, y] = best.alongX ? [best.a, best.line] : [best.line, best.a];
  const b = {
    id: st.buildings.length, kind: spec.kind, x, y, w: best.alongX ? L : 1, h: best.alongX ? 1 : L, floors: 1, rot: best.alongX ? 0 : 1,
    d: distC(x, y), v: hash01(x, y, st.seed + 51) * (1 << 30) | 0, amb: 1, comm: false, builtAt: st.pop,
  };
  st.buildings.push(b);                                    // no tiles owned, no homes: the population is unchanged
  return true;
}

// A building the town has outgrown (a lumber camp, a sawmill) goes; small houses
// take its tiles, built up until the town has at least as many homes as before.
function retireKind(st, kind) {
  const before = st.pop, homes = [];
  for (const b of st.buildings) {
    if (b.kind !== kind) continue;
    st.pop -= capacity(b);
    b.kind = 'gone';
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
      const x = b.x + dx, y = b.y + dy, h = { id: 0, kind: 'house', x, y, w: 1, h: 1, floors: 1, d: distC(x, y), rot: facing(st, x, y), v: hash01(x, y, st.seed + 77) * (1 << 30) | 0, amb: 1, comm: false };
      addBuilding(st, h);
      homes.push(h);
    }
  }
  for (let i = 0; st.pop < before && homes.length && i < 40; i++) {
    const h = homes[i % homes.length];
    st.pop -= capacity(h); h.floors++; st.pop += capacity(h);
  }
  return true;
}

// When downtown reaches a family house, it is split back into small houses (two
// floors each, at least as many homes), which the town can then build up.
function splitHome(st, rng) {
  const R = coreRadius(st.pop);
  const b = st.buildings.find((o) => HOMES.has(o.kind) && distC(o.x + o.w / 2 - 0.5, o.y + o.h / 2 - 0.5) < R);
  if (!b) return false;
  st.pop -= capacity(b);
  b.kind = 'gone';
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
    const x = b.x + dx, y = b.y + dy;
    addBuilding(st, { id: 0, kind: 'house', x, y, w: 1, h: 1, floors: 2, d: distC(x, y), rot: facing(st, x, y), v: rng.int(1 << 30), amb: 1, comm: false });
  }
  return true;
}

// A mansion: rare, out in the suburbs, on a 2x2 block corner that is empty or has
// at most two small houses (whose homes it keeps, so the population never drops).
function buildMansion(st, rng) {
  let count = 0;
  for (const b of st.buildings) if (b.kind === 'mansion') count++;
  if (count >= Math.min(15, 2 + st.pop / 60000)) return false;
  const R = coreRadius(st.pop), far = reach(st.pop);
  for (let k = 0; k < 10; k++) {
    const a = rng.next() * Math.PI * 2, r = R * 1.15 + rng.next() * Math.max(1, far - R * 1.15);
    const bi = Math.floor((C + Math.cos(a) * r) / S), bj = Math.floor((C + Math.sin(a) * r) / S);
    const x = bi * S + 1 + rng.int(2), y = bj * S + 1 + rng.int(2);
    if (x < 1 || y < 1 || x + 2 >= N || y + 2 >= N) continue;
    const bs = st.busSite;                                   // kept for the bus station
    if (bs && x < bs.x + bs.w && bs.x < x + 2 && y < bs.y + bs.h && bs.y < y + 2) continue;
    const ids = new Set();
    let ok = true;
    for (let dy = 0; dy < 2 && ok; dy++) for (let dx = 0; dx < 2; dx++) {
      const t = idx(x + dx, y + dy), o = st.owner[t];
      if (st.water[t] || st.road[t] || st.reserved[t]) { ok = false; break; }
      if (o < 0) continue;
      const b = st.buildings[o];
      if (b.kind !== 'house' || b.w !== 1 || b.floors > 2) { ok = false; break; }
      ids.add(o);
    }
    if (!ok || ids.size > 2) continue;
    let road = false;
    for (let i = -1; i <= 2 && !road; i++) for (const [tx, ty] of [[x + i, y - 1], [x + i, y + 2], [x - 1, y + i], [x + 2, y + i]])
      if (inside(tx, ty) && st.road[idx(tx, ty)]) { road = true; break; }
    if (!road) continue;
    let lost = 0;
    for (const id of ids) { const b = st.buildings[id]; lost += capacity(b); st.pop -= capacity(b); b.kind = 'gone'; }
    const m = {
      id: 0, kind: 'mansion', x, y, w: 2, h: 2, floors: 2, d: distC(x + 0.5, y + 0.5),
      rot: facing(st, x, y, 2, 2), v: rng.int(1 << 30), amb: 1, comm: false,
    };
    if (lost) m.rehoused = lost;
    addBuilding(st, m);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- one step

function step(st) {
  const rng = new Rng(st.rng);
  const tier = tierIndex(st.pop);
  const before = st.pop;
  let done = false;

  // Landmarks: at most one attempt per step; one that doesn't fit waits and retries.
  for (let i = 0; i < SPECIALS.length; i++) {
    const spec = SPECIALS[i];
    if (st.specialDone[i] || st.pop < spec.at || st.step < st.specialRetry[i]) continue;
    if ((spec.only && !spec.only.includes(st.biome)) || spec.not?.includes(st.biome)) { st.specialDone[i] = 1; continue; } // not on this map type
    if (placeSpecial(st, spec, i)) { st.specialDone[i] = 1; done = true; }
    else st.specialRetry[i] = st.step + (30 << Math.min(6, st.specialFails[i]++)); // back off
    break;
  }
  if (!done && st.pop >= RAIL_AT && rng.next() < 0.3) done = buildRail(st);
  if (!done && st.pop >= POWER_AT && rng.next() < 0.3) done = buildPower(st);
  if (!done && st.pop >= HIGHWAY_AT && rng.next() < 0.3) done = buildHighway(st);
  if (!done && tier >= 4 && rng.next() < 0.03) done = redevelop(st, rng, tier);
  if (!done && tier >= 3 && rng.next() < 0.03) done = mergeIndustry(st, rng, tier);
  if (!done && tier >= 3 && rng.next() < 0.01) done = buildMansion(st, rng);
  if (!done && tier >= 2 && rng.next() < 0.03) done = buildHome(st, rng);
  if (!done && tier >= 3 && rng.next() < 0.01) done = splitHome(st, rng);
  if (!done && tier >= 1 && rng.next() < 0.12) done = paveRoad(st, tier);
  if (!done && tier >= 1 && st.farmCount < targetFarms(st.pop) && rng.next() < (st.pop < 10000 ? 0.4 : 0.2)) done = newFarm(st, rng, tier);
  if (!done && tier >= 1 && st.farmCount > 0 && rng.next() < 0.06) done = growFarm(st, rng);
  if (!done && rng.next() < UPGRADE_CHANCE[tier]) done = tryUpgrade(st, rng, tier, false);
  if (!done) {
    const r = tryNewBuilding(st, rng, tier, false);
    if (r === true) done = true;
    // Only outlying lots left: open a street at the edge of town, else densify, else sprawl.
    else if (r === 'far') {
      if (st.step >= st.farRetry) {
        done = extendRoad(st, rng, tier, reach(st.pop));
        if (!done) st.farRetry = st.step + 20;
      }
      if (!done) done = tryUpgrade(st, rng, tier, false);
      if (!done) done = tryNewBuilding(st, rng, tier, true) === true;
    }
  }
  if (!done && st.step >= st.roadRetry) {
    done = extendRoad(st, rng, tier);
    if (!done) st.roadRetry = st.step + 60; // grid is full for now
  }
  if (!done) done = tryUpgrade(st, rng, tier, false);
  if (!done) done = tryUpgrade(st, rng, tier, true);

  st.rng = rng.s;
  st.step++;
  if (st.pop !== before) st.prevPop = before;
}

// ---------------------------------------------------------------- public API

export class City {
  constructor(seed, biome = 'plains') {
    this.seed = String(seed);
    this.biome = BIOMES.includes(biome) ? biome : 'plains';
    this.st = createWorld(this.seed, this.biome);
    this.snaps = [clone(this.st)];
    this.snapEvery = SNAP_EVERY;
    this.rewind = [];
  }

  // Bring the city to the first state whose capacity reaches `target`.
  growTo(target) {
    target = Math.max(0, Math.floor(target));
    let st = this.st;
    if (st.pop >= target && st.prevPop < target) return st; // already there

    // Start from the latest snapshot that is still below the target, unless
    // the current state is a later point on the way there.
    let snap = this.snaps[0];
    for (const s of this.snaps) if (s.pop < target) snap = s;
    for (const s of this.rewind) if (s.pop < target && s.step > snap.step) snap = s;
    if (!(st.pop < target && st.step >= snap.step)) st = clone(snap);

    let stall = 0;
    while (st.pop < target && stall < 2000) {
      const p = st.pop;
      step(st);
      stall = st.pop === p ? stall + 1 : 0;
      if (st.step % REWIND_EVERY === 0 && !this.rewind.some((s) => s.step === st.step)) this.saveRewind(st);
      if (st.step - this.snaps[this.snaps.length - 1].step >= this.snapEvery) {
        this.snaps.push(clone(st));
        if (this.snaps.length > MAX_SNAPS) {
          this.snaps = this.snaps.filter((_, i) => i % 2 === 0); // keeps snaps[0], the founding state
          this.snapEvery *= 2;
        }
      }
    }
    this.st = st;
    return st;
  }

  saveRewind(st) {
    this.rewind.push(clone(st));
    if (this.rewind.length > MAX_REWIND) {
      let far = 0;
      for (let i = 1; i < this.rewind.length; i++) if (Math.abs(this.rewind[i].step - st.step) > Math.abs(this.rewind[far].step - st.step)) far = i;
      this.rewind.splice(far, 1);
    }
  }
}

// Landmarks: every one-off building, i.e. not homes, farms, industry or demolished lots.
// Landmarks are the buildings that make a city unique; common ones (factories,
// small parks, playgrounds, parking lots, stores, plazas, sports fields) are left out of the list and the count.
// `gone` (a cleared lot) is no kind; the rest come from src/kinds/ (`plain`, `landmark: false`).
const PLAIN_KINDS = new Set(['gone', ...kindsWith('plain')]);
const NOT_LANDMARK = new Set(['gone', ...kindsWith('landmark', false)]);
export const isLandmark = (b) => !NOT_LANDMARK.has(b.kind);

export function cityStats(st) {
  let tallest = 0, homes = 0, farms = 0, landmarks = 0, industry = 0;
  for (const b of st.buildings) {
    if (isLandmark(b)) landmarks++;
    else if (b.kind === 'house' || b.kind === 'big' || HOMES.has(b.kind)) { homes++; tallest = Math.max(tallest, b.floors); }
    else if (b.kind === 'farm') farms++;
    else if (b.kind === 'industry') industry++;
  }
  let land = 0, fields = 0, woods = 0, built = 0;
  for (let t = 0; t < N * N; t++) {
    if (st.water[t]) continue;
    land++;
    if (st.ground[t] === G_FIELD) fields++;
    else if (st.trees[t] && st.ground[t] !== G_PARK) woods++;
    if (st.owner[t] >= 0 || st.road[t]) built++;
  }
  return {
    homes, farms, landmarks, industry, tallest,
    countryside: Math.round(((fields + woods) / land) * 100),
    builtUp: Math.round((built / land) * 100),
    tier: tierIndex(st.pop),
  };
}
