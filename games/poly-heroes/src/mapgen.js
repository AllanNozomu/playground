// Seeded map layout: decides WHERE things go (no Three.js here).
// world.js reads the layout and builds the meshes, buildings and creatures.
//
// Steps: lakes from noise -> village near the center -> monster zones at
// distance bands from the village (farther = harder) -> roads (weighted A*).
import { mulberry32, clamp, randInt } from './utils.js';
import { createNoise } from './noise.js';
import { MinHeap } from './grid.js';

// Terrain types (one per tile).
export const T = {
  GRASS: 0, PATH: 1, WATER: 2, FLOOR: 3, FIELD: 4, FENCE: 5, OPEN: 6 /* grass, no scatter */,
  DIRT: 7, GRAVE: 8, STONE: 9,
};

/**
 * The hand-made village, in its own template coordinates. It is stamped onto
 * the map with an offset (village.dx, village.dz). Exits are the tiles just
 * outside the footprint where the main streets end; roads connect to them.
 */
export const VILLAGE_TEMPLATE = {
  x0: 7, z0: 12, x1: 46, z1: 39,
  spawn: { x: 24, z: 26 },
  exits: [
    { x: 6, z: 24, dir: 'w' },
    { x: 47, z: 24, dir: 'e' },
    { x: 24, z: 11, dir: 'n' },
    { x: 24, z: 40, dir: 's' },
  ],
};

/** Monster zones: footprint size and distance band (tiles from the village center). */
export const ZONE_DEFS = {
  ruins: { label: 'Ruins', w: 9, h: 13, band: [40, 66] },
  orcCamp: { label: 'Orc camp', w: 13, h: 11, band: [30, 52] },
  graveyard: { label: 'Graveyard', w: 13, h: 11, band: [30, 48] },
  ratMeadow: { label: 'Rat meadow', w: 5, h: 7, band: [24, 40] },
};

// Placement order: biggest / farthest first. `false` = optional extra copy.
const ZONE_ORDER = [
  ['ruins', true], ['orcCamp', true], ['graveyard', true], ['ratMeadow', true],
  ['orcCamp', false], ['ratMeadow', false],
];

const NORMAL = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

export function generateLayout(seed, W, H) {
  const rng = mulberry32(seed);
  const { fbm } = createNoise(rng);
  const types = new Uint8Array(W * H);
  const reserved = new Uint8Array(W * H); // footprints roads must not cross
  const inB = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
  const idx = (x, z) => z * W + x;
  const getT = (x, z) => (inB(x, z) ? types[idx(x, z)] : -1);
  const setT = (x, z, t) => { if (inB(x, z)) types[idx(x, z)] = t; };
  const forEachIn = (r, margin, fn) => {
    for (let z = r.z0 - margin; z <= r.z1 + margin; z++) {
      for (let x = r.x0 - margin; x <= r.x1 + margin; x++) if (inB(x, z)) fn(x, z);
    }
  };

  // ------------------------------------------------------------------ lakes
  const ox = rng() * 200, oz = rng() * 200;
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      if (fbm((x + ox) / 14, (z + oz) / 14, 4) < 0.34) setT(x, z, T.WATER);
    }
  }
  // Remove tiny specks of water.
  for (let pass = 0; pass < 2; pass++) {
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        if (getT(x, z) !== T.WATER) continue;
        let n = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && getT(x + dx, z + dz) === T.WATER) n++;
        if (n < 3) setT(x, z, T.GRASS);
      }
    }
  }

  const forest = (x, z) => fbm((x + ox + 97) / 9, (z + oz + 61) / 9, 3);

  const reserve = (r) => forEachIn(r, 0, (x, z) => { reserved[idx(x, z)] = 1; });
  const clearWater = (r, margin) => forEachIn(r, margin, (x, z) => { if (getT(x, z) === T.WATER) setT(x, z, T.GRASS); });
  const overlaps = (r, margin) => {
    let hit = false;
    forEachIn(r, margin, (x, z) => { if (reserved[idx(x, z)]) hit = true; });
    return hit;
  };
  const waterFraction = (r) => {
    let w = 0, n = 0;
    forEachIn(r, 0, (x, z) => { n++; if (getT(x, z) === T.WATER) w++; });
    return w / n;
  };

  // ---------------------------------------------------------------- village
  const vt = VILLAGE_TEMPLATE;
  const vw = vt.x1 - vt.x0 + 1, vh = vt.z1 - vt.z0 + 1;
  const vx0 = clamp(Math.round(W / 2 - vw / 2 + (rng() - 0.5) * 12), 5, W - 5 - vw);
  const vz0 = clamp(Math.round(H / 2 - vh / 2 + (rng() - 0.5) * 12), 5, H - 5 - vh);
  const dx = vx0 - vt.x0, dz = vz0 - vt.z0;
  const village = {
    x0: vx0, z0: vz0, x1: vx0 + vw - 1, z1: vz0 + vh - 1,
    dx, dz,
    cx: vx0 + vw / 2, cz: vz0 + vh / 2,
    spawn: { x: vt.spawn.x + dx, z: vt.spawn.z + dz },
    exits: vt.exits.map((e) => ({ x: e.x + dx, z: e.z + dz, dir: e.dir })),
  };
  reserve(village);
  clearWater(village, 2);

  // ------------------------------------------------------------------ zones
  const zones = [];
  const placeZone = (kind, required) => {
    const def = ZONE_DEFS[kind];
    const maxTries = required ? 900 : 250;
    for (let tries = 0; tries < maxTries; tries++) {
      const widen = Math.floor(tries / 150) * 5; // relax the band if it's hard to fit
      const x0 = randInt(rng, 4, W - 5 - def.w);
      const z0 = randInt(rng, 4, H - 5 - def.h);
      const r = { x0, z0, x1: x0 + def.w - 1, z1: z0 + def.h - 1 };
      const cx = x0 + def.w / 2, cz = z0 + def.h / 2;
      const dist = Math.hypot(cx - village.cx, cz - village.cz);
      if (dist < def.band[0] - widen || dist > def.band[1] + widen) continue;
      if (overlaps(r, 4)) continue;
      if (waterFraction(r) > 0.35) continue;

      // Open the zone toward the village.
      const ddx = village.cx - cx, ddz = village.cz - cz;
      const side = Math.abs(ddx) > Math.abs(ddz) ? (ddx > 0 ? 'e' : 'w') : (ddz > 0 ? 's' : 'n');
      const midX = x0 + Math.floor(def.w / 2), midZ = z0 + Math.floor(def.h / 2);
      const gate = { n: { x: midX, z: r.z0 }, s: { x: midX, z: r.z1 }, w: { x: r.x0, z: midZ }, e: { x: r.x1, z: midZ } }[side];
      const [nx, nz] = NORMAL[side];

      reserve(r);
      clearWater(r, 2);
      return { kind, label: def.label, ...r, side, gate, entrance: { x: gate.x + nx, z: gate.z + nz } };
    }
    if (required) console.warn(`[mapgen] could not place ${kind} (seed ${seed})`);
    return null;
  };
  for (const [kind, required] of ZONE_ORDER) {
    const z = placeZone(kind, required);
    if (z) zones.push(z);
  }

  // ------------------------------------------------------------------ roads
  const cost = (x, z) => {
    if (reserved[idx(x, z)]) return Infinity;
    const t = types[idx(x, z)];
    if (t === T.PATH) return 0.4; // reuse existing roads
    if (t === T.WATER) return 6; // crossing water makes a ford
    return 1 + forest(x, z) * 3; // go around forests when it's cheap
  };
  const paint = (path) => {
    for (const p of path) {
      for (const [ax, az] of [[0, 0], [1, 0], [0, 1]]) {
        const x = p.x + ax, z = p.z + az;
        if (inB(x, z) && !reserved[idx(x, z)]) setT(x, z, T.PATH);
      }
    }
  };

  for (const zone of zones) {
    const exit = village.exits.reduce((best, e) =>
      Math.hypot(e.x - zone.entrance.x, e.z - zone.entrance.z) < Math.hypot(best.x - zone.entrance.x, best.z - zone.entrance.z) ? e : best);
    const path = roadPath(W, H, cost, zone.entrance, exit);
    if (path) paint(path);
    else console.warn(`[mapgen] no road to ${zone.kind} (seed ${seed})`);
  }

  // Two roads leading off the map, for a sense of a bigger world.
  const exits = [...village.exits].sort(() => rng() - 0.5).slice(0, 2);
  for (const e of exits) {
    const target = { w: { x: 0, z: e.z }, e: { x: W - 1, z: e.z }, n: { x: e.x, z: 0 }, s: { x: e.x, z: H - 1 } }[e.dir];
    if (reserved[idx(target.x, target.z)]) continue;
    const path = roadPath(W, H, cost, e, target);
    if (path) paint(path);
  }

  // ------------------------------------------------------------- vegetation
  const inVillage = (x, z) => x >= village.x0 && x <= village.x1 && z >= village.z0 && z <= village.z1;
  const treeChance = (x, z) => {
    if (x < 3 || z < 3 || x >= W - 3 || z >= H - 3) return 0.55; // border forest
    if (inVillage(x, z)) return 0.03;
    return clamp((forest(x, z) - 0.5) * 3, 0, 0.6) + 0.015;
  };

  return { seed, W, H, types, village, zones, treeChance };
}

/** 4-directional weighted A* for roads. Returns tiles from start to goal, or null. */
function roadPath(W, H, cost, s, g) {
  const N = W * H;
  const gs = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const start = s.z * W + s.x, goal = g.z * W + g.x;
  const heap = new MinHeap();
  gs[start] = 0;
  heap.push(start, 0);

  while (heap.size) {
    const cur = heap.pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % W, cz = (cur / W) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const ni = nz * W + nx;
      if (closed[ni]) continue;
      const c = ni === goal ? 1 : cost(nx, nz);
      if (c === Infinity) continue;
      const ng = gs[cur] + c;
      if (ng < gs[ni]) {
        gs[ni] = ng;
        came[ni] = cur;
        heap.push(ni, ng + 0.4 * (Math.abs(nx - g.x) + Math.abs(nz - g.z)));
      }
    }
  }
  if (start !== goal && came[goal] === -1) return null;
  const path = [];
  for (let i = goal; i !== -1; i = came[i]) path.push({ x: i % W, z: (i / W) | 0 });
  return path.reverse();
}
