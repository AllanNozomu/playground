// Low-poly building models. Each model is returned as up to three geometries,
// one per material: `plain` (flat vertex colours), `wall` (windowed facade
// texture) and `glass` (curtain wall texture). Geometry is in tile units with
// the footprint centred on the origin, the ground at y=0 and the front facing +z.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as F from './figures.js';
import { SHIRTS, SKIN, hashN } from './figures.js';
import {
  FLOOR_H, pick, crowd, layout, carPark, meshFence, figD, fig, person, windTurbine, flowerBed,
  bench, lounger, parasol, shopFront, cafeTable, rnd01, bush, flowerPot, lowFence, zooTree,
  parkTree, palmTree, mix, pixelText, perimeterFence, kiosk, outdoorGym, tvAerial,
} from './parts.js';
import { KINDS } from './kinds/index.js';

function canvasTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function makeMaterials() {
  const wallTex = canvasTexture((g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 60, 64, 4);          // floor line
    g.fillStyle = '#f4f4f4'; g.fillRect(16, 12, 32, 36);        // frame
    g.fillStyle = '#4d6275'; g.fillRect(19, 15, 26, 30);        // pane
    g.fillStyle = '#7f98ad'; g.fillRect(19, 15, 12, 30);        // reflection
    g.fillStyle = '#f4f4f4'; g.fillRect(31, 15, 2, 30);         // mullion
    g.fillStyle = '#d8d8d8'; g.fillRect(14, 46, 36, 4);         // sill
  });
  const glassTex = canvasTexture((g) => {
    const gr = g.createLinearGradient(0, 0, 64, 64);
    gr.addColorStop(0, '#f2f8ff'); gr.addColorStop(1, '#a9bfd4');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#e6e9ee'; g.fillRect(0, 50, 64, 14);         // spandrel
    g.fillStyle = '#d0d6de'; g.fillRect(0, 0, 3, 64); g.fillRect(61, 0, 3, 64);
  });
  // Lambert: cheap to compile and to draw, and all a flat low-poly look needs.
  const base = { vertexColors: true, flatShading: true };
  return {
    plain: new THREE.MeshLambertMaterial(base),
    wall: new THREE.MeshLambertMaterial({ ...base, map: wallTex }),
    glass: new THREE.MeshLambertMaterial({ ...base, map: glassTex }),
  };
}

// ------------------------------------------------------------- geometry builder

const tmpColor = new THREE.Color();

function paint(geo, color) {
  tmpColor.set(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = tmpColor.r; arr[i * 3 + 1] = tmpColor.g; arr[i * 3 + 2] = tmpColor.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

class Builder {
  constructor() { this.parts = { plain: [], wall: [], glass: [] }; this.turn = 0; this.dz = 0; this.sc = 1; this.look = ''; } // turn: rotates every part added about the lot centre; dz shifts them
  get three() { return THREE; }                       // three.js for the few models that make their own shapes (src/kinds/ doesn't import it)

  add(mat, geo, color, x, y, z, rotY = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z + this.dz);
    if (this.sc !== 1) g.scale(this.sc, this.sc, this.sc);
    if (this.turn) g.rotateY(this.turn);
    paint(g, color);
    this.parts[mat].push(g);
    return this;
  }

  // Box sitting on y. For wall/glass, UVs repeat one window per cell and one per floor.
  box(mat, w, h, d, x, y, z, color, opt = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (mat !== 'plain') {
      const cell = opt.cell || 0.22, fh = opt.floorH || FLOOR_H;
      const uv = g.attributes.uv;
      const rows = Math.max(1, Math.round(h / fh));
      for (let f = 0; f < 6; f++) {
        for (let k = 0; k < 4; k++) {
          const i = f * 4 + k;
          if (f === 2 || f === 3) { uv.setXY(i, 0.02, 0.97); continue; } // roof/floor: plain wall colour
          const faceW = f < 2 ? d : w;
          const cols = Math.max(1, Math.round(faceW / cell));
          uv.setXY(i, uv.getX(i) * cols, uv.getY(i) * rows);
        }
      }
    }
    return this.add(mat, g, color, x, y + h / 2, z, opt.rot || 0);
  }

  // Gable roof: ridge along x, slopes to front/back.
  gable(w, h, d, x, y, z, color, rot = 0) {
    const hw = w / 2, hd = d / 2;
    const p = [
      [-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, h, 0], // front slope
      [hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, h, 0], // back slope
    ];
    const tris = [
      0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7,
      0, 3, 5, 1, 4, 2, // gable ends (-x and +x)
      0, 5, 4, 0, 4, 1, // underside
    ];
    const pos = new Float32Array(tris.length * 3);
    tris.forEach((v, i) => pos.set(p[v], i * 3));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.add('plain', g, color, x, y, z, rot);
  }

  cyl(rt, rb, h, x, y, z, color, seg = 10, mat = 'plain') {
    return this.add(mat, new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z);
  }

  // Round wall sitting on y, with windows like box(): one per cell around, one per floor.
  drum(mat, r, h, x, y, z, color, opt = {}) {
    const seg = Math.max(12, Math.round(r * 24));
    const g = new THREE.CylinderGeometry(r, r, h, seg, 1, true);
    if (mat !== 'plain') {
      const cols = Math.max(4, Math.round((2 * Math.PI * r) / (opt.cell || 0.22)));
      const rows = Math.max(1, Math.round(h / (opt.floorH || FLOOR_H)));
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * cols, uv.getY(i) * rows);
    }
    this.add(mat, g, color, x, y + h / 2, z);
    return this.add('plain', new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), color, x, y + h, z);
  }

  pyramid(r, h, x, y, z, color, sides = 4) {
    return this.add('plain', new THREE.ConeGeometry(r, h, sides), color, x, y + h / 2, z, sides === 4 ? Math.PI / 4 : 0);
  }

  // A thin square beam between two points (for lattice towers and legs).
  beam(x1, y1, z1, x2, y2, z2, r, color, sides = 4) {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r, r, len, sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const m = a.add(b).multiplyScalar(0.5);
    return this.add('plain', g, color, m.x, m.y, m.z);
  }

  sphere(r, x, y, z, color) {
    return this.add('plain', new THREE.IcosahedronGeometry(r, 1), color, x, y, z);
  }

  // Upward faces at the same height that overlap flicker (z-fighting): lift each
  // later one a little above the earlier, so what was drawn on top stays on top.
  liftCoplanar() {
    const levels = new Map(), LIFT = 0.002;
    for (const k of Object.keys(this.parts)) for (const g of this.parts[k]) {
      const p = g.attributes.position.array, c = g.attributes.color.array;
      let top = -Infinity, ti = 0;
      for (let i = 1; i < p.length; i += 3) if (p[i] > top) { top = p[i]; ti = i - 1; }
      if (top < 0.004) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - top) < 1e-6) {
        x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
      }
      if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) continue;                     // a ridge or a point, not a flat top
      const col = c[ti] * 1e6 + c[ti + 1] * 1e3 + c[ti + 2];
      for (let n = 0, y = top; n < 6; n++) {
        const l = levels.get(Math.round(y * 1e4));
        if (!l || !l.some((o) => o.col !== col && Math.min(x1, o.x1) - Math.max(x0, o.x0) > 1e-3 && Math.min(z1, o.z1) - Math.max(z0, o.z0) > 1e-3)) break;
        for (let i = 1; i < p.length; i += 3) if (Math.abs(p[i] - y) < 1e-6) p[i] += LIFT;
        y += LIFT; top = y;
      }
      const key = Math.round(top * 1e4);
      if (!levels.has(key)) levels.set(key, []);
      levels.get(key).push({ x0, x1, z0, z1, col });
    }
  }

  build() {
    const out = {};
    for (const k of Object.keys(this.parts)) {
      out[k] = this.parts[k].length ? mergeGeometries(this.parts[k]) : null;
      this.parts[k].forEach((g) => g.dispose());
    }
    return out;
  }
}

// Open floor in a finished model: the top surface at (x, z), with its height and
// colour, found from the model's own triangles (bucketed in a grid). People stand
// only where the top is low ground (grass, paths, plazas) and not water; swimmers
// only where the top is water.
function floorProbe(B) {
  const T = [], cells = new Map(), CS = 0.25;
  for (const k in B.parts) for (const g of B.parts[k]) {
    const p = g.attributes.position.array, c = g.attributes.color.array;
    for (let i = 0; i + 8 < p.length; i += 9) {
      const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-7) continue;                       // walls: seen edge-on from above
      const id = T.length;
      T.push([ax, az, p[i + 1], bx, bz, p[i + 4], cx, cz, p[i + 7], area, c[i], c[i + 1], c[i + 2]]);
      for (let gx = Math.floor(Math.min(ax, bx, cx) / CS); gx <= Math.floor(Math.max(ax, bx, cx) / CS); gx++)
        for (let gz = Math.floor(Math.min(az, bz, cz) / CS); gz <= Math.floor(Math.max(az, bz, cz) / CS); gz++) {
          const key = gx * 4096 + gz;
          let l = cells.get(key);
          if (!l) cells.set(key, (l = []));
          l.push(id);
        }
    }
  }
  return (x, z) => {
    const l = cells.get(Math.floor(x / CS) * 4096 + Math.floor(z / CS));
    if (!l) return null;
    let top = null;
    for (const id of l) {
      const [ax, az, ay, bx, bz, by, cx, cz, cy, area, r, g, b] = T[id];
      const w1 = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area, w2 = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area, w3 = 1 - w1 - w2;
      if (w1 < -1e-6 || w2 < -1e-6 || w3 < -1e-6) continue;
      const y = w1 * ay + w2 * by + w3 * cy;
      if (!top || y > top.y) top = { y, r, g, b };
    }
    return top;
  };
}
const isWater = (t) => t.b > 0.15 && t.b > 2 * t.r && t.g > 1.5 * t.r;  // (linear colours)
// n people standing on open floor inside the box [cx, cz, w, h], kept a step apart.
// keepOut(x, z): places no one may stand, such as under the rides.
const GROUND = { y: 0, r: 0.5, g: 0.5, b: 0.5 };
function visitors(B, probe, n, v, [cx, cz, w, h], keepOut) {
  const spots = [];
  for (let k = 0, tries = 0; k < n && tries < n * 14; tries++) {
    const x = cx + (rnd01(v, tries * 2 + 101) - 0.5) * w, z = cz + (rnd01(v, tries * 2 + 102) - 0.5) * h;
    if (keepOut?.(x, z)) continue;
    let top = null, ok = true;
    for (const [dx, dz] of [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]]) {
      const t = probe(x + dx, z + dz);
      if (!t || t.y > 0.04 || isWater(t)) { ok = false; break; }
      if (!dx && !dz) top = t;
    }
    if (!ok || spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.07)) continue;
    spots.push([x, z]);
    person(B, x, z, v + tries * 31, top.y);
    k++;
  }
}
// Kiosks and outdoor gyms where the floor is open, dry and flat under
// the whole footprint, apart from each other and inside the lot [cx, cz, w, h].
const AMENITY = {
  gym: [0.25, (B, x, z, r, n, y) => outdoorGym(B, x, z, r, n, y)],
  kiosk: [0.1, (B, x, z, r, n, y) => kiosk(B, x, z, r, n, y)],
};
const isGreen = (t) => t.g > 1.2 * t.r && t.g > 1.2 * t.b;
function amenities(B, probe, want, v, [cx, cz, w, h], keepOut) {
  const spots = [];
  let tries = 0;
  for (const name of ['gym', 'kiosk']) {
    const n = want[name], [R, draw] = AMENITY[name];
    for (let k = 0, t = 0; k < (n || 0) && t < n * 40; t++, tries++) {
      const x = cx + (rnd01(v, tries * 2 + 301) - 0.5) * (w - 2 * R - 0.1), z = cz + (rnd01(v, tries * 2 + 302) - 0.5) * (h - 2 * R - 0.1);
      if (keepOut?.(x, z)) continue;
      let y0 = null, ok = true;
      for (const [dx, dz] of [[0, 0], [R, R], [R, -R], [-R, R], [-R, -R], [R, 0], [-R, 0], [0, R], [0, -R]]) {
        const tp = probe(x + dx, z + dz) || GROUND;         // nothing drawn: the lot's own ground
        if (tp.y > 0.04 || isWater(tp) || (want.paved && isGreen(tp))) { ok = false; break; }
        if (y0 === null) y0 = tp.y;
        else if (Math.abs(tp.y - y0) > 0.004) { ok = false; break; }
      }
      if (!ok || spots.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + R + 0.06)) continue;
      spots.push([x, z, R]);
      draw(B, x, z, (hashN(v, tries) % 4) * Math.PI / 2, v + tries * 13, y0 + 0.001);
      k++;
    }
  }
}
// n swimmers: head and shoulders out of the water, where water is on top.
function swimmers(B, probe, n, v, [cx, cz, w, h]) {
  const spots = [];
  for (let k = 0, tries = 0; k < n && tries < n * 14; tries++) {
    const x = cx + (rnd01(v, tries * 2 + 201) - 0.5) * w, z = cz + (rnd01(v, tries * 2 + 202) - 0.5) * h;
    let top = null, ok = true;
    for (const [dx, dz] of [[0, 0], [0.025, 0], [-0.025, 0], [0, 0.025], [0, -0.025]]) {
      const t = probe(x + dx, z + dz);
      if (!t || !isWater(t)) { ok = false; break; }
      if (!dx && !dz) top = t;
    }
    if (!ok || spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.07)) continue;
    spots.push([x, z]);
    const n2 = (v + tries * 17) >>> 0;
    swimmer(B, x, z, n2, top.y);
    k++;
  }
}
function swimmer(B, x, z, n, y) {
  B.box('plain', 0.03, 0.008, 0.016, x, y - 0.002, z, SKIN[hashN(n, 2) % SKIN.length]);                  // shoulders
  B.box('plain', 0.017, 0.017, 0.017, x, y + 0.004, z, hashN(n, 3) % 3 ? SKIN[hashN(n, 2) % SKIN.length] : SHIRTS[hashN(n, 1) % SHIRTS.length]); // head, or a swim cap
}

// The model cache key: kind, variant and lot size, unless the kind's entry has its
// own `key` (houses by floors, big blocks, family and L houses by their shape).
export function modelKey(b) {
  const key = KINDS.get(b.kind)?.key;
  if (key) return key(b);
  return `${b.kind}|${b.v % 64}|${Math.max(b.w, b.h)}|${Math.min(b.w, b.h)}`;
}

const cache = new Map();
let biome = 'plains';

// The map type: on snow maps every model gets snow on its roofs and tops.
export function setBiome(name) {
  if (name === biome) return;
  biome = name;
  cache.clear();
}

// Advertising, kept rare: about one in ten taller buildings carries a billboard
// on its roof, facing the street, and one in twelve has an ad on a side wall.
// The roof height and the wall come from the finished model (floorProbe).
const ADS = [['#d9302a', '#f2f2ee', '#f2c43d'], ['#1f4fa8', '#f2f2ee', '#f08a3c'], ['#2e8b57', '#f2f2ee', '#2b3440'],
  ['#f2c43d', '#2b3440', '#d9302a'], ['#9b6fd1', '#f2f2ee', '#3fb7e8'], ['#2b3440', '#f2c43d', '#f2f2ee']];
export const SITE = ['ALLANNOZOMU', '.COM.BR'];
function adverts(B, v, floors) {
  const roof = floors >= 5 && mix(v + 1) % 5 === 0, wall = !roof && mix(v + 2) % 6 === 0, site = mix(v + 5) % 5 < 3;
  if (!roof && !wall) return;
  const probe = floorProbe(B), top = probe(0, 0);
  if (!top || top.y < 0.3) return;
  const flat = [[-0.1, 0], [0.1, 0], [0, -0.1], [0, 0.1]].every(([x, z]) => { const p = probe(x, z); return p && Math.abs(p.y - top.y) < 0.005; });
  const [bg, fg, accent] = ADS[mix(v + 3) % ADS.length];
  const panel = (w, h, x, y, z, rot) => {                                            // frame, board, a headline and a logo
    B.box('plain', w + 0.03, h + 0.03, 0.02, x, y - 0.015, z, '#e8e6e1', { rot });
    const f = (dx, dy, pw, ph, c, dz) => B.box('plain', pw, ph, 0.012, x + Math.cos(rot) * dx + Math.sin(rot) * dz, y + dy, z - Math.sin(rot) * dx + Math.cos(rot) * dz, c, { rot });
    f(0, 0, w, h, bg, 0.008);
    if (site) {                                                                    // the site's address, with an accent bar
      pixelText(SITE, w, h * 0.9, (dx, dy, pw, ph) => f(dx, h * 0.1 + dy, pw, ph, fg, 0.012));
      f(0, h * 0.03, w * 0.8, h * 0.05, accent, 0.012);
      return;
    }
    f(-w * 0.12, h * 0.55, w * 0.6, h * 0.16, fg, 0.012);
    f(-w * 0.17, h * 0.25, w * 0.5, h * 0.1, fg, 0.012);
    f(w * 0.3, h * 0.2, h * 0.55, h * 0.55, accent, 0.012);
  };
  if (roof) {
    if (!flat) return;
    let z = 0;                                                                    // towards the front edge of the roof
    while (z < 0.45) { const p = probe(0, z + 0.03); if (!p || Math.abs(p.y - top.y) > 0.005) break; z += 0.03; }
    const w = site ? 0.6 : 0.42, h = site ? 0.22 : 0.18, y = top.y + 0.08;
    for (const sx of [-1, 1]) B.box('plain', 0.02, 0.1, 0.02, sx * w * 0.35, top.y, z - 0.03, '#5d646b');
    panel(w, h, 0, y, z - 0.03, 0);
    return;
  }
  // A side wall: the first wall found going out from the middle, on the left or right.
  const sd = mix(v + 4) & 1 ? 1 : -1;
  let x = 0;
  while (x < 0.48) { const p = probe(sd * (x + 0.02), 0); if (!p || p.y < top.y - 0.05) break; x += 0.02; }
  if (x < 0.15) return;
  const h = Math.min(0.32, top.y * 0.45);
  panel(site ? 0.5 : 0.3, h, sd * (x + 0.012), top.y * 0.45, 0, sd * Math.PI / 2);
}

// Aerials on flat roofs: TV aerials, satellite dishes, flat internet dishes and, on
// taller buildings, a communications mast with panel antennas and a red light. Only
// some buildings, never on a helipad or beside a roof ad; spots are picked on the
// highest flat roof, nearest the edges, and kept apart.
function roofAerials(B, v, floors, w) {
  if (B.look === 'Office tower') return;                                         // its roof is a helipad
  if (floors >= 5 && mix(v + 1) % 5 === 0) return;                               // a roof ad stands there (adverts)
  if (mix(v + 30) % 10 >= 6) return;
  const probe = floorProbe(B), e = 0.05, half = w / 2 - 0.06, spots = [];
  let best = -Infinity;
  for (let x = -half; x <= half + 1e-9; x += 0.05) for (let z = -half; z <= half + 1e-9; z += 0.05) {
    const p = probe(x, z);
    if (!p || p.y < 0.5) continue;
    if (![[e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dz]) => { const q = probe(x + dx, z + dz); return q && Math.abs(q.y - p.y) < 0.004; })) continue;
    spots.push([x, z, p.y]);
    best = Math.max(best, p.y);
  }
  const top = spots.filter((s) => Math.abs(s[2] - best) < 0.004);
  if (!top.length) return;
  const cx = top.reduce((a, s) => a + s[0], 0) / top.length, cz = top.reduce((a, s) => a + s[1], 0) / top.length;
  top.sort((a, b) => Math.hypot(b[0] - cx, b[1] - cz) - Math.hypot(a[0] - cx, a[1] - cz) || a[0] - b[0] || a[1] - b[1]);
  const n = 1 + mix(v + 31) % (floors >= 6 ? 3 : 2), used = [];
  let mast = floors >= 9 && mix(v + 32) % 2 === 0;
  for (let k = 0, i = mix(v + 33) % 4; k < n && i < top.length; i++) {
    const [x, z, y] = top[i];
    if (used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 0.2)) continue;
    used.push([x, z]);
    const aim = Math.atan2(x - cx, z - cz) + ((mix(v + 40 + k) % 5) - 2) * 0.2;  // dishes face outwards
    if (mast) { commMast(B, x, y, z, v + k, 0.5 + Math.min(floors, 40) * 0.012); mast = false; }
    else [tvAerial, satDish, flatDish][mix(v + 50 + k) % 3](B, x, y, z, aim);
    k++;
  }
}
// A round satellite dish on a short stand, tilted up towards aim.
function satDish(B, x, y, z, aim) {
  B.box('plain', 0.04, 0.04, 0.04, x, y, z, '#8d9196');
  const g = new THREE.CylinderGeometry(0.055, 0.012, 0.02, 14).rotateX(1.0);
  B.add('plain', g, '#eceeef', x, y + 0.085, z, aim);
  const s = Math.sin(aim), c = Math.cos(aim);
  B.beam(x, y + 0.04, z, x + s * 0.045, y + 0.125, z + c * 0.045, 0.004, '#6b7177');
}
// A flat internet dish: a white panel tilted to the sky on a short pole.
function flatDish(B, x, y, z, aim) {
  B.cyl(0.006, 0.006, 0.07, x, y, z, '#6b7177', 5);
  const g = new THREE.BoxGeometry(0.075, 0.006, 0.11).rotateX(0.6);
  B.add('plain', g, '#f2f3f4', x, y + 0.085, z, aim);
}
// A communications mast: a pole of height h with three panel antennas, a microwave
// drum and a red light on top.
function commMast(B, x, y, z, v, h) {
  B.box('plain', 0.07, 0.03, 0.07, x, y, z, '#8d9196');
  B.cyl(0.008, 0.013, h, x, y + 0.03, z, '#c9ced4', 6);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + (v % 3) * 0.3;
    B.box('plain', 0.024, 0.11, 0.012, x + Math.sin(a) * 0.024, y + h - 0.15, z + Math.cos(a) * 0.024, '#eef0f2', { rot: a });
  }
  const a = (v % 7) * 0.9;
  const g = new THREE.CylinderGeometry(0.028, 0.028, 0.018, 12).rotateX(Math.PI / 2);
  B.add('plain', g, '#e4e6e8', x + Math.sin(a) * 0.03, y + h * 0.55, z + Math.cos(a) * 0.03, a);
  B.sphere(0.012, x, y + h + 0.04, z, '#e03a2e');
}

// Snow maps: parks get snowmen (how many: the kind's `snowmen`).
function snowmen(B, b, n) {
  for (let k = 0; k < n; k++) {
    const r = (s) => (((b.v >>> ((k * 7 + s) % 24)) & 255) / 255 - 0.5);
    const x = r(1) * (b.w - 0.6), z = r(4) * (b.h - 0.6), s = 0.8 + (k % 2) * 0.3;
    B.sphere(0.075 * s, x, 0.06 * s, z, '#f8fbff');
    B.sphere(0.055 * s, x, 0.17 * s, z, '#f8fbff');
    B.sphere(0.04 * s, x, 0.25 * s, z, '#f8fbff');
    B.box('plain', 0.05 * s, 0.012, 0.012, x + 0.04 * s, 0.25 * s, z, '#f07a28');          // carrot nose
    B.box('plain', 0.06 * s, 0.05 * s, 0.06 * s, x, 0.29 * s, z, '#26262a');               // hat
    B.box('plain', 0.09 * s, 0.008, 0.09 * s, x, 0.285 * s, z, '#26262a');
    B.box('plain', 0.1 * s, 0.02, 0.1 * s, x, 0.2 * s, z, pick(['#d9302a', '#2f6db5', '#2e8b57'], b.v, k)); // scarf
  }
}

// Whitens faces that look up (roofs, ledges, tree tops) above the ground.
function snowOn(m) {
  for (const k of ['plain', 'wall']) {
    const g = m[k];
    if (!g || !g.attributes.color) continue;
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      if (n.getY(i) < 0.55) continue;
      const green = c.getY(i) > c.getX(i) * 1.15 && c.getY(i) > c.getZ(i) * 1.15;   // lawns and leaves, at any height
      if (p.getY(i) < 0.08 && !green) continue;
      c.setXYZ(i, c.getX(i) * 0.12 + 0.86, c.getY(i) * 0.12 + 0.87, c.getZ(i) * 0.1 + 0.9);
    }
  }
}

// Desert homes: the lawns around them are gravel and sand.
function dryYards(m) {
  for (const k of ['plain', 'wall']) {
    const g = m[k];
    if (!g || !g.attributes.color) continue;
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      if (n.getY(i) < 0.55 || p.getY(i) > 0.06) continue;
      if (!(c.getY(i) > c.getX(i) * 1.15 && c.getY(i) > c.getZ(i) * 1.15)) continue;
      c.setXYZ(i, 0.62, 0.5, 0.32);
    }
  }
}

export function getModel(b) {
  const key = modelKey(b);
  let m = cache.get(key);
  if (m) return m;
  const B = new Builder();
  drawModel(B, b);
  B.liftCoplanar();
  m = B.build();
  if (biome === 'snow' && KINDS.get(b.kind)?.snow !== false) snowOn(m);
  if (biome === 'desert' && (b.kind === 'house' || b.kind === 'mansion' || b.kind === 'big')) dryYards(m);
  cache.set(key, m);
  return m;
}

// Draws building b into B, piece by piece (not merged, not cached). models.html
// reads B.look from it to group the variants into styles (see look).
export function drawModel(B, b) {
  const vb = { ...b, v: b.v % 64 * 2654435761 >>> 0 }; // variant drawn from the key, so cached models match
  const k = KINDS.get(b.kind) || {};
  B.biome = biome;
  k.model?.(B, vb);
  if ((b.kind === 'house' && b.floors >= 3) || b.kind === 'big') adverts(B, vb.v, b.kind === 'big' ? 8 : b.floors);
  if ((b.kind === 'house' && b.floors >= 3) || b.kind === 'big') roofAerials(B, vb.v, b.kind === 'big' ? 15 : b.floors, b.w);
  if (k.fence) {
    const depth = b.kind === 'airport' ? (b.w === 7 ? b.h : b.w) : layout(b).short;
    perimeterFence(B, b.kind === 'airport' ? 7 : layout(b).long, k.fence.depth || depth, k.fence);
  }
  const am = k.amenities;
  if (am) { const ko = k.keepOut; amenities(B, floorProbe(B), am, vb.v, [0, 0, b.w, b.h], am.off && ko ? (x, z) => am.off(x, z) || ko(x, z) : am.off || ko); }
  const nv = k.visitors, ns = k.swimmers;
  if (nv || ns) {                                      // people on open floor only, swimmers in the water
    const probe = floorProbe(B), big = layout(b).long;
    const inLot = (x, z) => Math.abs(x) < b.w / 2 - 0.03 && Math.abs(z) < b.h / 2 - 0.03;
    const onFloor = (x, z) => probe(x, z) || (inLot(x, z) ? GROUND : null);   // nothing drawn: the lot's own ground
    if (nv) visitors(B, onFloor, nv, vb.v, k.visitArea?.(b) || [0, 0, big, big], k.keepOut);
    if (ns) swimmers(B, probe, ns, vb.v + 7, [0, 0, big, big]);
  }
  if (biome === 'snow' && k.snowmen) snowmen(B, vb, k.snowmen);
  return B;
}

// Height of a building, for the grow-in animation.
export function modelHeight(b) {
  const height = KINDS.get(b.kind)?.height;
  if (height) return height(b);
  return b.kind === 'house' || b.kind === 'big' ? b.floors * FLOOR_H + 0.3 : 1;
}

// The builder and the reusable parts (CATALOG.md → Reusable parts), for models.html
// and tools/previews.mjs, which draw each part on its own.
export { GLYPHS } from './parts.js';
export { FLOOR_H, pixelText, Builder, figD, parkTree, palmTree, zooTree, bush, flowerBed, flowerPot, bench, cafeTable, parasol, lounger, crowd, carPark, windTurbine, lowFence, meshFence, perimeterFence, shopFront };
