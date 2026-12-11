// Voxel models and grouped/layered coloring strategies.
//
// A shape is { name, dims(s) -> [nx, ny, nz], region(p, S, H) -> -1 | regionId,
// strategies }. p is the cell centre relative to the grid centre (cell units),
// S = s / 2, H = half extents. Region ids are used by the "semantic" strategy.

// Strong, clearly distinct colors. `ink` is the text color on a cannon card.
export const PALETTE = [
  { name: 'red',     hex: 0xe8141e, css: '#e8141e', ink: '#fff' },
  { name: 'blue',    hex: 0x1450ff, css: '#1450ff', ink: '#fff' },
  { name: 'yellow',  hex: 0xffd400, css: '#ffd400', ink: '#222' },
  { name: 'green',   hex: 0x14b832, css: '#14b832', ink: '#fff' },
  { name: 'cyan',    hex: 0x00dcf5, css: '#00dcf5', ink: '#222' },
  { name: 'magenta', hex: 0xf014c8, css: '#f014c8', ink: '#fff' },
  { name: 'black',   hex: 0x18181c, css: '#18181c', ink: '#fff' },
  { name: 'white',   hex: 0xf6f6f6, css: '#f6f6f6', ink: '#222' },
];

const sq = (v) => v * v;

export const SHAPES = [
  {
    name: 'Orb',
    dims: (s) => [s, s, s],
    region: (p, S) => (sq(p.x) + sq(p.y) + sq(p.z) <= sq(S) ? 0 : -1),
    strategies: ['onion', 'onionBlobs', 'onion'],
  },
  {
    name: 'Block',
    dims: (s) => [s, s, s],
    region: (p, S) => {
      const k = S + 0.2;
      return (p.x / k) ** 4 + (p.y / k) ** 4 + (p.z / k) ** 4 <= 1 ? 0 : -1;
    },
    strategies: ['onion', 'onionBlobs'],
  },
  {
    name: 'Pyramid',
    dims: (s) => [s, Math.ceil(s * 0.8), s],
    region: (p, S, H) => {
      const t = (p.y + H.y) / (2 * H.y); // 0 bottom .. 1 top
      return Math.max(Math.abs(p.x), Math.abs(p.z)) <= S * (1 - t) + 0.35 ? 0 : -1;
    },
    strategies: ['onion', 'onionBlobs'],
  },
  {
    name: 'Tree',
    dims: (s) => [s, Math.round(s * 1.5), s],
    region: (p, S, H) => {
      const yb = p.y + H.y; // height from bottom
      const r2 = sq(p.x) + sq(p.z);
      if (yb < 1 && r2 <= sq(S)) return 3; // grass base
      const cy = H.y - S;
      const d2 = r2 + sq(p.y - cy);
      if (d2 <= sq(S)) return d2 <= sq(S * 0.55) ? 2 : 1; // canopy outer / inner
      if (r2 <= sq(Math.max(1, S * 0.32))) return 0; // trunk
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    name: 'Mushroom',
    dims: (s) => [s, Math.round(s * 1.15), s],
    region: (p, S, H, noise) => {
      const r2 = sq(p.x) + sq(p.z);
      const capBase = H.y - S * 1.05;
      if (p.y >= capBase) {
        const d2 = r2 + sq(p.y - capBase);
        if (d2 > sq(S)) return -1;
        if (p.y < capBase + 1) return 3; // underside
        if (d2 > sq(S - 1.6) && noise(p.x * 0.45, p.y * 0.45, p.z * 0.45) > 0.25) return 2; // spots
        return 1; // cap
      }
      return r2 <= sq(Math.max(1, S * 0.4)) ? 0 : -1; // stem
    },
    strategies: ['regionOnion', 'onionBlobs'],
  },
  {
    name: 'Planet',
    dims: (s) => [Math.round(s * 1.6), s, Math.round(s * 1.6)],
    region: (p, S, H) => {
      const R = S * 0.85;
      const d2 = sq(p.x) + sq(p.y) + sq(p.z);
      if (d2 <= sq(R)) return d2 <= sq(R * 0.55) ? 2 : 1;
      const r2 = sq(p.x) + sq(p.z);
      if (Math.abs(p.y) <= 0.6 && r2 >= sq(R + 1.2) && r2 <= sq(H.x)) return 0; // ring
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    name: 'Gem',
    dims: (s) => [s, Math.round(s * 1.25), s],
    region: (p, S, H) => {
      const k = S + 0.3;
      const v = Math.abs(p.x) / k + Math.abs(p.z) / k + Math.abs(p.y) / (H.y + 0.3);
      if (v > 1) return -1;
      if (v < 0.45) return 2; // core
      return p.y >= 0 ? 0 : 1;
    },
    strategies: ['onion', 'regionOnion'],
  },
  {
    name: 'Tower',
    dims: (s) => [s, Math.round(s * 1.35), s],
    region: (p, S, H) => {
      const yb = p.y + H.y;
      const r2 = sq(p.x) + sq(p.z);
      if (r2 > sq(S)) return -1;
      if (yb >= 2 * H.y - 2) {
        // battlements: outer ring only, alternating segments
        if (r2 < sq(S - 1.6)) return -1;
        const seg = Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI)) * 8);
        return seg % 2 === 0 ? 2 : -1;
      }
      if (yb < 2) return 0; // foundation
      return 1;
    },
    strategies: ['onion', 'regionOnion', 'onionBlobs'],
  },
  {
    // A friendly generic face: head, hair, eyes, nose, smile, ears.
    name: 'Face',
    dims: (s) => [Math.round(s * 1.15), Math.round(s * 1.2), Math.round(s * 0.95)],
    region: (p, S, H) => {
      const hx = S * 0.95, hy = H.y - 0.5, hz = H.z - 0.5;
      const e = sq(p.x / hx) + sq(p.y / hy) + sq(p.z / hz);
      // ears
      const earX = hx * 0.98, earY = hy * 0.02;
      for (const sx of [-1, 1]) {
        if (sq((p.x - sx * earX) / (S * 0.16)) + sq((p.y - earY) / (hy * 0.2)) + sq(p.z / (hz * 0.18)) <= 1) return 0;
      }
      // nose sticks out of the front
      if (Math.abs(p.x) <= S * 0.09 && p.y > -hy * 0.2 && p.y < hy * 0.12 && p.z > 0 &&
        p.z <= hz + (p.y < -hy * 0.1 ? 1 : 0) && e > 0.8) return 4;
      if (e > 1) return -1;
      const front = p.z > hz * 0.55;
      // hair: top and back
      if (p.y > hy * 0.42 - (p.z < 0 ? hy * 0.5 : 0) && !(front && p.y < hy * 0.55)) return 1;
      if (front) {
        for (const sx of [-1, 1]) { // eyes
          if (sq((p.x - sx * hx * 0.36) / (S * 0.15)) + sq((p.y - hy * 0.16) / (hy * 0.11)) <= 1) return 2;
        }
        const mouthY = -hy * 0.48 + sq(p.x / hx) * hy * 0.9; // smile curve
        if (Math.abs(p.x) <= hx * 0.42 && Math.abs(p.y - mouthY) <= Math.max(1, hy * 0.07)) return 3;
      }
      return 0;
    },
    strategies: ['regionOnion'],
  },
  {
    // A heroic statue on a pedestal, holding up a torch.
    name: 'Statue',
    dims: (s) => [s, Math.round(s * 2), Math.round(s * 0.8)],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y, w = S;
      if (yb < h * 0.2) return Math.abs(p.x) <= w * 0.92 && Math.abs(p.z) <= H.z * 0.92 ? 0 : -1; // pedestal
      if (yb < h * 0.23) return Math.abs(p.x) <= w * 0.75 && Math.abs(p.z) <= H.z * 0.75 ? 0 : -1;
      const cyl = (cx, cz, r) => sq(p.x - cx) + sq(p.z - cz) <= sq(r);
      if (yb < h * 0.5) { // legs
        return cyl(-w * 0.28, 0, w * 0.2) || cyl(w * 0.28, 0, w * 0.2) ? 1 : -1;
      }
      if (yb < h * 0.75) { // torso (robe) + lowered arm
        if (sq(p.x / (w * 0.55)) + sq(p.z / (H.z * 0.6)) <= 1) return 2;
        if (yb > h * 0.55 && cyl(-w * 0.68, 0, w * 0.13)) return 2;
      }
      // raised arm + torch on the right
      if (yb >= h * 0.62 && yb < h * 0.92 && cyl(w * 0.68, 0, w * 0.12)) return 2;
      if (yb >= h * 0.92 && sq(p.x - w * 0.68) + sq(yb - h * 0.95) + sq(p.z) <= sq(w * 0.2)) return 4;
      // neck + head
      if (yb >= h * 0.75 && yb < h * 0.79 && cyl(0, 0, w * 0.16)) return 3;
      if (sq(p.x) + sq(yb - h * 0.87) + sq(p.z) <= sq(w * 0.3)) return 3;
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    // House with a gable roof, door, windows and a chimney.
    name: 'House',
    dims: (s) => [Math.round(s * 1.2), s, s],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y;
      const wx = H.x * 0.82, wz = H.z * 0.78, wall = h * 0.55;
      // chimney
      if (Math.abs(p.x - wx * 0.5) <= Math.max(1, H.x * 0.1) && Math.abs(p.z + wz * 0.3) <= Math.max(1, H.z * 0.1) &&
        yb < h * 0.95 && yb > wall) return 4;
      if (yb >= wall) { // roof (gable along z)
        const t = (yb - wall) / (h - wall);
        return Math.abs(p.x) <= H.x * 0.95 * (1 - t) + 0.5 && Math.abs(p.z) <= H.z * 0.92 ? 1 : -1;
      }
      if (Math.abs(p.x) > wx || Math.abs(p.z) > wz) return -1;
      const frontBack = Math.abs(p.z) > wz - 1.2;
      const sides = Math.abs(p.x) > wx - 1.2;
      if (p.z > 0 && frontBack && Math.abs(p.x) <= Math.max(1, H.x * 0.13) && yb < wall * 0.6) return 2; // door
      const wy = yb > wall * 0.45 && yb < wall * 0.8;
      if (wy && frontBack && Math.abs(Math.abs(p.x) - wx * 0.58) <= Math.max(1, H.x * 0.14)) return 3; // windows
      if (wy && sides && Math.abs(p.z) <= Math.max(1, H.z * 0.2)) return 3;
      return 0;
    },
    strategies: ['regionOnion'],
  },
  {
    // Stone arch bridge with a road deck, railings and two towers.
    name: 'Bridge',
    dims: (s) => [Math.round(s * 2.6), Math.round(s * 0.9), Math.round(s * 0.5)],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y;
      const deck = h * 0.55;
      if (Math.abs(p.z) > H.z * 0.95) return -1;
      for (const sx of [-1, 1]) { // towers
        if (Math.abs(p.x - sx * H.x * 0.34) <= Math.max(1, H.x * 0.05)) return 3;
      }
      if (yb < deck - 1) { // stone body with three arch openings
        const rA = H.x * 0.2, aH = deck * 0.8;
        for (const xc of [-H.x * 0.62, 0, H.x * 0.62]) {
          if (sq((p.x - xc) / rA) + sq(yb / aH) <= 1) return -1;
        }
        return Math.abs(p.x) <= H.x * 0.98 ? 1 : -1;
      }
      if (yb < deck + 1) return 0; // road deck
      const railTop = deck + Math.max(2, h * 0.12);
      if (Math.abs(p.z) > H.z * 0.95 - 1.2 && yb < railTop) { // railings
        return yb >= railTop - 1 || Math.round(p.x) % 3 === 0 ? 2 : -1;
      }
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    // Stepped skyscraper with window bands and an antenna.
    name: 'Building',
    dims: (s) => [s, Math.round(s * 2.4), s],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y;
      if (Math.abs(p.x) <= 0.6 && Math.abs(p.z) <= 0.6) return 4; // antenna through the middle
      let half, tier;
      if (yb < h * 0.5) { half = S * 0.95; tier = 0; }
      else if (yb < h * 0.75) { half = S * 0.72; tier = 1; }
      else if (yb < h * 0.9) { half = S * 0.45; tier = 2; }
      else return -1;
      const m = Math.max(Math.abs(p.x), Math.abs(p.z));
      if (m > half) return -1;
      if (m > half - 1.2 && Math.floor(yb) % 3 === 1) return 3; // window bands
      return tier;
    },
    strategies: ['regionOnion', 'onionBlobs'],
  },
  {
    // Curved banana: peel, flesh, dark tips.
    name: 'Banana',
    dims: (s) => [Math.round(s * 2.2), Math.round(s * 1.0), Math.round(s * 0.62)],
    region: (p, S, H) => {
      const rMax = H.z - 0.3;
      const R = H.x * 1.15;
      const cy = -H.y + 0.6 + rMax + R;
      const dy = p.y - cy;
      const dist = Math.sqrt(sq(p.x) + sq(dy));
      const th = Math.atan2(p.x, -dy);
      const thMax = Math.asin(Math.min(0.95, (H.x - rMax * 0.4) / R));
      if (Math.abs(th) > thMax) return -1;
      const u = th / thMax;
      const r = rMax * (1 - 0.75 * u * u);
      const d2 = sq(dist - R) + sq(p.z);
      if (d2 > sq(r)) return -1;
      if (Math.abs(u) > 0.9) return 2; // tips
      if (d2 < sq(r * 0.55)) return 1; // flesh
      return 0; // peel
    },
    strategies: ['regionOnion'],
  },
  {
    // Three-tier birthday cake on a plate, with candles and flames.
    name: 'Cake',
    dims: (s) => [s, Math.round(s * 1.1), s],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y;
      const r2 = sq(p.x) + sq(p.z);
      if (yb < 1) return r2 <= sq(S) ? 4 : -1; // plate
      const th = (h * 0.72 - 1) / 3;
      const radii = [S * 0.9, S * 0.66, S * 0.42];
      for (let i = 0; i < 3; i++) {
        const y0 = 1 + i * th, y1 = y0 + th;
        if (yb >= y0 && yb < y1) {
          if (r2 > sq(radii[i])) return -1;
          if (yb >= y1 - 1) return 1; // icing on top of each tier
          if (r2 > sq(radii[i] - 1.1)) return Math.floor(yb) % 2 ? 1 : 0; // striped sides
          return 0;
        }
      }
      const top = 1 + 3 * th;
      const candleR = S * 0.24;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        if (sq(p.x - Math.cos(a) * candleR) + sq(p.z - Math.sin(a) * candleR) <= 0.6) {
          if (yb < top + h * 0.17) return 2; // candle
          if (yb < top + h * 0.24) return 3; // flame
        }
      }
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    // Wheel: tire, rim, spokes and hub (axle along z).
    name: 'Wheel',
    dims: (s) => [s, s, Math.max(3, Math.round(s * 0.32))],
    region: (p, S, H) => {
      const r = Math.sqrt(sq(p.x) + sq(p.y));
      const az = Math.abs(p.z);
      if (r > S) return -1;
      if (r > S * 0.76) return az <= H.z ? 0 : -1; // tire
      if (r > S * 0.64) return az <= H.z * 0.7 ? 1 : -1; // rim
      if (r < S * 0.18) return 3; // hub
      if (az > H.z * 0.45) return -1;
      const a = Math.atan2(p.y, p.x);
      for (let k = 0; k < 6; k++) { // spokes
        const sa = (k / 6) * Math.PI * 2;
        const dist = Math.abs(-Math.sin(sa) * p.x + Math.cos(sa) * p.y);
        if (dist <= Math.max(0.7, S * 0.06) && Math.cos(a - sa) > 0) return 2;
      }
      return -1;
    },
    strategies: ['regionOnion'],
  },
  {
    // Jar of jam: glass, contents, label band and lid.
    name: 'Jar',
    dims: (s) => [s, Math.round(s * 1.3), s],
    region: (p, S, H) => {
      const yb = p.y + H.y, h = 2 * H.y;
      const r = Math.sqrt(sq(p.x) + sq(p.z));
      let R;
      if (yb < h * 0.7) R = S * 0.92 - (yb < 1.5 ? 1 : 0);
      else if (yb < h * 0.78) R = S * (0.92 - ((yb - h * 0.7) / (h * 0.08)) * 0.32);
      else if (yb < h * 0.84) R = S * 0.6;
      else return r <= S * 0.68 ? 3 : -1; // lid
      if (r > R) return -1;
      const glass = r > R - 1.1 || yb < 1;
      if (glass && yb > h * 0.25 && yb < h * 0.55) return 2; // label
      if (glass) return 0;
      return yb < h * 0.72 ? 1 : -1; // contents (air gap under the lid)
    },
    strategies: ['regionOnion'],
  },
  {
    // Five-pointed star with bevelled thickness.
    name: 'Star',
    dims: (s) => [Math.round(s * 1.3), Math.round(s * 1.3), Math.max(3, Math.round(s * 0.38))],
    region: (p, S, H) => {
      const Ro = H.x - 0.3, Ri = Ro * 0.42;
      const rho = Math.sqrt(sq(p.x) + sq(p.y));
      let inside = false; // point-in-polygon on the 10-vertex outline
      for (let k = 0, j = 9; k < 10; j = k++) {
        const ak = Math.PI / 2 + (k * Math.PI) / 5, aj = Math.PI / 2 + (j * Math.PI) / 5;
        const rk = k % 2 ? Ri : Ro, rj = j % 2 ? Ri : Ro;
        const xk = Math.cos(ak) * rk, yk = Math.sin(ak) * rk;
        const xj = Math.cos(aj) * rj, yj = Math.sin(aj) * rj;
        if ((yk > p.y) !== (yj > p.y) && p.x < ((xj - xk) * (p.y - yk)) / (yj - yk) + xk) inside = !inside;
      }
      if (!inside) return -1;
      const thick = H.z * (1 - 0.65 * (rho / Ro));
      if (Math.abs(p.z) > Math.max(0.6, thick)) return -1;
      return rho < Ri * 0.85 ? 0 : 1;
    },
    strategies: ['regionOnion', 'onion'],
  },
];

// Depth of each filled cell from the outside (0 = surface), BFS through filled cells.
function computeDepth(grid) {
  const depth = new Int16Array(grid.size).fill(-1);
  let frontier = [];
  for (let i = 0; i < grid.size; i++) {
    if (grid.exposed[i]) { depth[i] = 0; frontier.push(i); }
  }
  while (frontier.length) {
    const next = [];
    for (const i of frontier) {
      grid.forNeighbors(i, (n) => {
        if (grid.cells[n] >= 0 && depth[n] < 0) { depth[n] = depth[i] + 1; next.push(n); }
      });
    }
    frontier = next;
  }
  return depth;
}

// Splits a set of cells between several colors with Voronoi blobs (large patches).
function blobSplit(grid, cellList, colors, rng, noise, perColor = 2) {
  const out = new Map();
  if (colors.length === 1 || cellList.length === 0) {
    for (const i of cellList) out.set(i, colors[0]);
    return out;
  }
  const seeds = [];
  const seedColors = rng.shuffle(colors.flatMap((c) => Array(perColor).fill(c)));
  for (const c of seedColors) {
    const i = rng.pick(cellList);
    seeds.push({ p: grid.coords(i), c });
  }
  for (const i of cellList) {
    const [x, y, z] = grid.coords(i);
    let best = null, bd = Infinity;
    for (const s of seeds) {
      const d = Math.sqrt(sq(x - s.p[0]) + sq(y - s.p[1]) + sq(z - s.p[2])) +
        noise(x * 0.3, y * 0.3, z * 0.3) * 1.2;
      if (d < bd) { bd = d; best = s.c; }
    }
    out.set(i, best);
  }
  return out;
}

// Assigns final colors in place on a grid whose cells hold region ids (>= 0).
export function colorize(grid, shape, strategy, cols, rng, noise) {
  const filled = [];
  for (let i = 0; i < grid.size; i++) if (grid.cells[i] >= 0) filled.push(i);
  const result = new Map();

  const layered = (layerOf) => {
    const seq = rng.shuffle(cols);
    for (const i of filled) {
      const L = Math.max(0, layerOf(i));
      result.set(i, seq[L % seq.length]);
    }
  };

  // Thin depth layers (onion). Layer k of a sequence gets a random color that
  // differs from layer k-1, so colors repeat deeper inside in an unpredictable
  // order and the player has to plan several layers ahead.
  const depth = strategy.startsWith('onion') || strategy === 'regionOnion' ? computeDepth(grid) : null;
  const thickness = rng.pick([1, 1, 2]);
  const layerAt = (i) => {
    if (thickness === 1) return depth[i];
    const [x, y, z] = grid.coords(i);
    return Math.max(0, Math.floor((depth[i] + noise(x * 0.35, y * 0.35, z * 0.35) * 0.5) / thickness));
  };
  const randomSeq = (n) => {
    const seq = [];
    for (let k = 0; k < n; k++) {
      const options = cols.filter((c) => c !== seq[k - 1]);
      seq.push(rng.pick(options.length ? options : cols));
    }
    return seq;
  };
  let maxLayer = 0;
  if (depth) for (const i of filled) maxLayer = Math.max(maxLayer, layerAt(i));

  if (strategy === 'onion') {
    const seq = randomSeq(maxLayer + 1);
    for (const i of filled) result.set(i, seq[layerAt(i)]);
  } else if (strategy === 'onionBlobs') {
    // Each layer is split into two colors (big patches), so more than one
    // color is visible at a time but the onion order still matters.
    const layers = new Map();
    for (const i of filled) {
      const L = layerAt(i);
      if (!layers.has(L)) layers.set(L, []);
      layers.get(L).push(i);
    }
    const seq = randomSeq(maxLayer + 1);
    for (const [L, list] of layers) {
      const pair = [seq[L]];
      const other = rng.pick(cols.filter((c) => c !== seq[L] && c !== seq[L - 1]));
      if (other !== undefined && list.length > 30) pair.push(other);
      for (const [i, c] of blobSplit(grid, list, pair, rng, noise, 3)) result.set(i, c);
    }
  } else if (strategy === 'regionOnion') {
    // Keep the shape's parts (trunk, canopy, ring...) but give each part its
    // own onion layering.
    const seqs = new Map();
    const usedOuter = new Set();
    for (const i of filled) {
      const r = grid.cells[i];
      if (!seqs.has(r)) {
        const seq = randomSeq(maxLayer + 1);
        // distinct outer color per part when possible, so parts stay recognisable
        const fresh = cols.filter((c) => !usedOuter.has(c) && c !== seq[1]);
        if (fresh.length) seq[0] = rng.pick(fresh);
        usedOuter.add(seq[0]);
        seqs.set(r, seq);
      }
      result.set(i, seqs.get(r)[layerAt(i)]);
    }
  } else if (strategy === 'shells') {
    const depth = computeDepth(grid);
    const t = rng.range(1.4, 2.2);
    layered((i) => {
      const [x, y, z] = grid.coords(i);
      return Math.floor((depth[i] + noise(x * 0.4, y * 0.4, z * 0.4) * 0.6) / t);
    });
  } else if (strategy === 'bands') {
    const t = rng.int(2, 3);
    layered((i) => {
      const [x, y, z] = grid.coords(i);
      return Math.floor((y + noise(x * 0.3, 7.7, z * 0.3) * 0.7) / t);
    });
  } else if (strategy === 'blobs') {
    for (const [i, c] of blobSplit(grid, filled, cols, rng, noise)) result.set(i, c);
  } else {
    // 'semantic' (regions from the shape) and 'shellBlobs' (depth layers), each
    // region gets one or more colors; multi-color regions are split into blobs.
    let regionOf;
    if (strategy === 'shellBlobs') {
      const depth = computeDepth(grid);
      regionOf = (i) => Math.floor(depth[i] / 2);
    } else {
      regionOf = (i) => grid.cells[i];
    }
    const regions = new Map();
    for (const i of filled) {
      const r = regionOf(i);
      if (!regions.has(r)) regions.set(r, []);
      regions.get(r).push(i);
    }
    const ids = [...regions.keys()].sort((a, b) => a - b);
    const assign = new Map(ids.map((r) => [r, []]));
    const shuffled = rng.shuffle(cols);
    // one color per region (cycling), neighbouring ids get different colors
    ids.forEach((r, k) => assign.get(r).push(shuffled[k % shuffled.length]));
    // leftover colors go to the biggest regions as extra patches
    const bySize = ids.slice().sort((a, b) => regions.get(b).length - regions.get(a).length);
    let k = 0;
    for (let c = ids.length; c < shuffled.length; c++) {
      assign.get(bySize[k % bySize.length]).push(shuffled[c]);
      k++;
    }
    // shellBlobs: give every big-enough layer a second color for variety
    if (strategy === 'shellBlobs') {
      for (const r of ids) {
        const list = assign.get(r);
        if (list.length === 1 && regions.get(r).length > 40) {
          const other = rng.pick(cols.filter((c) => c !== list[0]));
          if (other !== undefined) list.push(other);
        }
      }
    }
    for (const r of ids) {
      for (const [i, c] of blobSplit(grid, regions.get(r), assign.get(r), rng, noise)) {
        result.set(i, c);
      }
    }
  }

  for (const [i, c] of result) grid.set(i, c);
}
