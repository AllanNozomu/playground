// Farmland: the crop on one field tile. Growth keeps fields as tiles (st.ground is
// G_FIELD, st.crop the crop), not buildings; the renderer gives each field tile a
// pseudo-building (fieldLots) and merges their models per chunk like buildings.
// Everything a tile shows comes from its position (hash01(x, y, …)), as it did when
// the renderer drew fields itself, so cities look the same.
import { defineKind } from './registry.js';
import { look } from '../parts.js';
import * as F from '../figures.js';
import { HORSE_COATS } from '../figures.js';
import { hash01 } from '../rng.js';

export const CROPS = ['Wheat', 'Greens', 'Corn', 'Lavender', 'Orchard', 'Pasture'];   // st.crop
export const ORCHARD = 4, PASTURE = 5;
const CROP_COL = ['#e3c25a', '#78b443', '#4f8f3a', '#a58ad6'];
const pick3 = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];

// The field tiles of a state as pseudo-buildings (ids 'f' + tile). gField: growth.js →
// G_FIELD (passed in: the kind files can't import growth.js, which loads them).
export function fieldLots(st, gField) {
  const out = [], N = Math.round(Math.sqrt(st.ground.length));
  for (let t = 0; t < st.ground.length; t++) {
    if (st.ground[t] !== gField || st.water[t]) continue;
    out.push({ id: 'f' + t, kind: 'field', x: t % N, y: Math.floor(t / N), w: 1, h: 1, rot: 0, v: 0, floors: 1, crop: st.crop[t], bare: st.owner[t] < 0 });
  }
  return out;
}

// A pasture's animals: horses on some (all of them horses), else cows. The model
// draws them and the statistics count them, from this one rule.
export function pastureAnimals(x, y) {
  const horses = hash01(x, y, 98) < 0.3, n = hash01(x, y, 97) < 0.5 ? 1 : 2;
  return { horses, count: n + (horses ? 0 : 1) };
}

// The tile a field model draws: its own, or on models.html and in the checks (no
// position) one picked by the variant, with the crop from it too.
function tileOf(b) {
  if (b.x !== undefined && b.crop !== undefined) return { x: b.x, y: b.y, crop: b.crop, bare: b.bare !== false };
  const v = b.v >>> 0;
  return { x: v & 63, y: (v >>> 6) & 63, crop: (v >>> 12) % CROPS.length, bare: true };
}

// The model cache key: only what changes the drawing (snow comes with the terrain,
// which clears the cache).
function fieldKey(b) {
  if (b.x === undefined || b.crop === undefined) return `field|v${b.v % 64}`;
  const { x, y, crop, bare } = tileOf(b);
  if (crop === ORCHARD) return `field|${crop}|${(x + y) % 3}`;
  if (crop === PASTURE) return `field|${crop}|${x},${y}`;
  const alongX = hash01(crop, Math.floor(x / 3), Math.floor(y / 3)) < 0.5, f = hash01(x, y, 431);
  return `field|${crop}|${alongX ? 1 : 0}|${bare && f < 0.08 ? `${x},${y}` : ''}`;
}

// The figures drawn as the renderer's ground layers drew them: every part a box
// (renderer.js → drawer), so pastures and tractors look as before.
function boxDrawer(B) {
  let ox = 0, oz = 0, r = 0, c = 1, s = 0;
  const put = (x, y, z, sx, sy, sz, col, rotY = 0, rotZ = 0) => {
    const g = new B.three.BoxGeometry(sx, sy, sz);
    if (rotZ) g.rotateZ(rotZ);                           // as Writer.put: turn about y after the tilt
    B.add('plain', g, col, x, y, z, rotY);
  };
  const D = {
    box(wd, h, d, x, y, z, col, rot = 0) { put(ox + x * c + z * s, y + h / 2, oz - x * s + z * c, wd, h, d, col, r + rot); },
    cyl(rt, rb, h, x, y, z, col) { D.box(rt + rb, h, rt + rb, x, y, z, col); },
    sphere(rad, x, y, z, col) { D.box(rad * 1.6, rad * 1.6, rad * 1.6, x, y - rad * 0.8, z, col); },
    beam(x1, y1, z1, x2, y2, z2, rad, col) {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const ex = dx * c + dz * s, ez = -dx * s + dz * c;
      put(ox + mx * c + mz * s, (y1 + y2) / 2, oz - mx * s + mz * c, Math.hypot(dx, dy, dz), rad * 2, rad * 2, col, Math.atan2(-ez, ex), Math.atan2(dy, Math.hypot(dx, dz)));
    },
    at(x, z, rot, fn) {
      const saved = [ox, oz, r];
      [ox, oz] = [ox + x * c + z * s, oz - x * s + z * c];
      r += rot; c = Math.cos(r); s = Math.sin(r);
      try { fn(); } finally { [ox, oz, r] = saved; c = Math.cos(r); s = Math.sin(r); }
    },
  };
  return { D, put };
}

function field(B, b) {
  const { x, y, crop, bare } = tileOf(b), { D, put } = boxDrawer(B), snow = B.biome === 'snow';
  look(B, CROPS[crop]);
  if (crop === ORCHARD) {                                // four fruit trees
    for (let k = 0; k < 4; k++) {
      const px = k % 2 ? 0.22 : -0.22, pz = k < 2 ? 0.22 : -0.22;
      B.add('plain', new B.three.CylinderGeometry(0.03, 0.04, 0.2, 5).scale(0.6, 0.6, 0.6), '#7a5634', px, 0.06, pz);
      B.add('plain', new B.three.IcosahedronGeometry(0.2, 0).scale(0.6, 0.6, 0.6), (x + y + k) % 3 ? '#5f9a3a' : '#6aa43f', px, 0.2, pz, k);
      put(px + 0.05, 0.22, pz + 0.08, 0.04, 0.04, 0.04, '#e9a23b');            // fruit
    }
  } else if (crop === PASTURE) {
    // Cows (a bit shorter than a person), or horses on some pastures, some ridden.
    const { horses, count } = pastureAnimals(x, y);
    for (let k = 0; k < count; k++) {
      const px = (hash01(x, y, 41 + k) - 0.5) * 0.6, pz = (hash01(x, y, 43 + k) - 0.5) * 0.6;
      const r = hash01(x, y, 47 + k) * Math.PI * 2;
      if (horses) F.horse(D, px, pz, r, pick3(HORSE_COATS, x * 3 + y + k), hash01(x, y, 99 + k) < 0.5 ? x + y * 7 + k : undefined);
      else F.cow(D, px, pz, r, k ? '#f3efe6' : '#8a5a3a');
    }
    if ((x + y) % 2 === 0) put(0, 0.05, -0.48, 0.9, 0.05, 0.02, '#e8e0cf');     // fence
  } else {                                               // rows of a crop, turned per 3x3 patch
    const alongX = hash01(crop, Math.floor(x / 3), Math.floor(y / 3)) < 0.5;
    const cc = snow ? '#f2f5f8' : CROP_COL[crop % 4];
    for (let k = 0; k < 4; k++) {
      const o = -0.33 + k * 0.22;
      put(alongX ? 0 : o, 0.04, alongX ? o : 0, alongX ? 0.86 : 0.1, 0.08, alongX ? 0.1 : 0.86, cc);
    }
    if (!snow && bare) {                                 // now and then a scarecrow, or a tractor working the rows
      const f = hash01(x, y, 431);
      if (f < 0.05) F.scarecrow(D, alongX ? 0.2 : 0.11, alongX ? 0.11 : 0.2, f * 120, x + y);
      else if (f < 0.08) F.tractor(D, alongX ? (f - 0.065) * 20 : 0.11, alongX ? 0.11 : (f - 0.065) * 20, alongX ? Math.PI / 2 : 0, ['#c8372d', '#2f7a3a', '#2f5fa8'][(x + y) % 3]);
    }
  }
}
defineKind('field', { name: 'Field', landmark: false, snow: false, key: fieldKey, model: field });
