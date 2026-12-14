// Low-poly building models. Each model is returned as up to three geometries,
// one per material: `plain` (flat vertex colours), `wall` (windowed facade
// texture) and `glass` (curtain wall texture). Geometry is in tile units with
// the footprint centred on the origin, the ground at y=0 and the front facing +z.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as F from './figures.js';
import { SHIRTS, SKIN, LEGS, CAR_COLS, BUS_COLS, hashN } from './figures.js';

export const FLOOR_H = 0.3;

const HOUSE_WALLS = ['#f3e6cf', '#f6d7b0', '#e9eef2', '#f2c9a0', '#dfe8cf', '#f7efe3', '#ecd2bd', '#f4f0d8'];
const ROOFS = ['#c2553a', '#a8452f', '#6f4e37', '#46617d', '#8b3a3a', '#5c6b73', '#b5651d', '#7a5a8c'];
const BLOCK_WALLS = ['#e7dccb', '#d4c8b6', '#d9a88a', '#c58c6c', '#bcc6cc', '#e2d4b7', '#b6c5b4', '#e8c39e'];
const GLASS = ['#9cc7e6', '#8fb3c9', '#a8d4dc', '#7f9fb8', '#b9cbdb', '#8ec2b5', '#a9b9e0'];
const AWNINGS = ['#e2574c', '#3d8fd1', '#f0a430', '#4caf7a', '#8e5bb5', '#e86a92'];

const pick = (arr, v, shift = 0) => arr[(v >>> shift) % arr.length];

// ------------------------------------------------------------- textures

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

// People: one standard size everywhere (about 0.1 tall, a third of a floor):
// legs, body and head, standing on y. Seated people (in stands) show body and head.
// n people standing at hashed spots in a w x h box centred on (cx, cz).
function crowd(B, n, v, cx, cz, w, h, y = 0, shirt) {
  for (let k = 0; k < n; k++) {
    const hx = (hashN(v, k * 2 + 11) % 1000) / 1000 - 0.5, hz = (hashN(v, k * 2 + 12) % 1000) / 1000 - 0.5;
    person(B, cx + hx * w, cz + hz * h, v + k * 31, y, typeof shirt === 'function' ? shirt(k) : shirt);
  }
}

class Builder {
  constructor() { this.parts = { plain: [], wall: [], glass: [] }; this.turn = 0; this.dz = 0; this.sc = 1; this.look = ''; } // turn: rotates every part added about the lot centre; dz shifts them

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

// Names the design a variant draws, when a kind has several (the water tower's
// concrete or steel tower, the skyscraper shapes): models.html groups the variants
// by it. Not for colours, or for things that only move or turn.
const look = (B, name) => { B.look = name; };
// A gable roof on a footprint w (along x) by d (along z), its ridge along x or z.
// Sizes are always the footprint as seen in the model's frame: never swapped, no
// rotation to add (B.gable's ridge is always along x).
const gableRoof = (B, { w, d, h, ridge = 'x' }, x, y, z, color) =>
  ridge === 'z' ? B.gable(d, h, w, x, y, z, color, Math.PI / 2) : B.gable(w, h, d, x, y, z, color);
// The lot in the model's frame (front = +z, the street side for faceRoad kinds):
// size ('7x3', w along x first), area, long/short side, half sizes, the edges, every
// tile's centre, and slots(n, m): the centres of an even n (along x) by m grid.
const layout = (b) => {
  const w = b.w, d = b.h;
  return {
    w, d, hw: w / 2, hd: d / 2, size: `${w}x${d}`, area: w * d, long: Math.max(w, d), short: Math.min(w, d),
    left: -w / 2, right: w / 2, back: -d / 2, front: d / 2,
    tiles: Array.from({ length: w * d }, (_, i) => [(i % w) + 0.5 - w / 2, Math.floor(i / w) + 0.5 - d / 2]),
    slots: (n, m) => Array.from({ length: n * m }, (_, i) => [((i % n) + 0.5) * w / n - w / 2, (Math.floor(i / n) + 0.5) * d / m - d / 2]),
  };
};

// ------------------------------------------------------------- models

function house(B, b) {
  if (b.comm) return shopHouse(B, b);
  if ((b.v >>> 13) % 5 === 0) { look(B, 'L-shaped house'); return bigHouse(B, b); }
  look(B, 'Gabled house');
  const v = b.v, f = b.floors;
  const w = 0.56 + ((v >>> 3) % 4) * 0.04, d = 0.46 + ((v >>> 5) % 3) * 0.04;
  const jx = (((v >>> 7) % 5) - 2) * 0.02, jz = -0.06;
  const h = f * FLOOR_H + 0.05;
  B.box('wall', w, h, d, jx, 0, jz, pick(HOUSE_WALLS, v), { cell: 0.24 });
  B.gable(w + 0.08, 0.24, d + 0.1, jx, h, jz, pick(ROOFS, v, 4));
  B.box('plain', 0.1, 0.18, 0.02, jx + w * 0.22, 0, jz + d / 2 + 0.01, '#6b4a33');
  B.box('plain', 0.07, 0.2, 0.07, jx - w * 0.28, h + 0.05, jz - 0.08, '#8a6f62');
  if ((v >>> 9) % 3 === 0) B.box('plain', 0.24, 0.12, 0.2, jx - w / 2 - 0.1, 0, jz + 0.08, pick(HOUSE_WALLS, v, 2)); // shed
  if ((v >>> 11) % 2 === 0) B.box('plain', 0.9, 0.06, 0.02, 0, 0, 0.44, '#e9e1d0'); // picket fence
  if (f <= 2) yardLife(B, v, -0.4, 0.4, jz + d / 2 + 0.05, 0.4);                      // pets, plants, someone outside
}

// A small house with a shop on the ground floor (b.comm, 1–2 floors): a glass shop
// front with a sign and a striped awning, the home above under a gable roof, goods
// or a bench outside and a customer.
function shopHouse(B, b) {
  const v = b.v, f = b.floors, w = 0.68, d = 0.56, z = -0.1, wall = pick(HOUSE_WALLS, v);
  B.box('plain', 1, 0.004, 0.34, 0, 0, 0.33, '#cfc9bd');                             // paved front
  shopFront(B, 0, z, w, d, FLOOR_H, wall, pick(AWNINGS, v, 5), { awning: pick(AWNINGS, v, 2) });
  const h = f * FLOOR_H + 0.03;
  if (f > 1) B.box('wall', w, h - FLOOR_H - 0.03, d, 0, FLOOR_H + 0.03, z, wall, { cell: 0.24 });
  B.gable(w + 0.08, 0.22, d + 0.1, 0, h, z, pick(ROOFS, v, 4));
  B.box('plain', 0.07, 0.18, 0.07, -w * 0.28, h + 0.04, z - 0.08, '#8a6f62');           // chimney
  if (mix(v + 21) % 2) for (let k = 0; k < 3; k++)                                    // crates of goods
    B.box('plain', 0.07, 0.05, 0.06, -0.24 + k * 0.08, 0.004, 0.27, pick(['#e2574c', '#f2c43d', '#78b443', '#e9a23b'], v, k * 2 + 1));
  else bench(B, -0.2, 0.3, 0);
  person(B, 0.22, 0.3, v + 7, 0.004);
}

// A bigger house on one tile: an L-shaped house with a garden in the corner the
// wing leaves free. (Pools only come with the bigger family houses.)
function bigHouse(B, b) {
  const v = b.v, f = b.floors, h = f * FLOOR_H + 0.05;
  const wall = pick(HOUSE_WALLS, v), roof = pick(ROOFS, v, 4), flip = (v >>> 15) & 1 ? -1 : 1;
  B.box('wall', 0.7, h, 0.36, 0, 0, -0.22, wall, { cell: 0.24 });
  B.gable(0.78, 0.24, 0.44, 0, h, -0.22, roof);
  B.box('wall', 0.3, h, 0.36, flip * 0.2, 0, 0.1, wall, { cell: 0.24 });           // wing
  gableRoof(B, { w: 0.42, d: 0.36, h: 0.2, ridge: 'z' }, flip * 0.2, h, 0.1, roof);
  flowerBed(B, -flip * 0.24, 0.12, 0.12, v);                                        // garden in the free corner
  B.box('plain', 0.08, 0.01, 0.2, -flip * 0.02, 0, 0.36, '#c9c4b8');                 // path from the door to the gate
  bush(B, -flip * 0.4, 0.36); bush(B, -flip * 0.4, -0.0, 0.8);
  B.box('plain', 0.07, 0.07, 0.07, -0.2, h + 0.05, -0.3, '#8a6f62');
  B.sphere(0.08, flip * 0.3, 0.16, 0.37, '#4f8f3e');                                // tree, clear of the wing (z 0.28)
  B.cyl(0.015, 0.02, 0.1, flip * 0.3, 0, 0.37, '#7a5634', 5);
  yardLife(B, v, flip > 0 ? 0.02 : -0.2, flip > 0 ? 0.2 : -0.02, 0.25, 0.42);
  B.box('plain', 0.9, 0.06, 0.02, 0, 0, 0.47, '#e9e1d0');                          // fence
}

function farm(B, b) {
  const v = b.v;
  B.box('wall', 0.42, 0.32, 0.36, -0.2, 0, 0.12, pick(HOUSE_WALLS, v), { cell: 0.22 });
  B.gable(0.5, 0.2, 0.44, -0.2, 0.32, 0.12, pick(ROOFS, v, 4));
  B.box('plain', 0.36, 0.34, 0.42, 0.2, 0, -0.18, '#b8432f', { rot: Math.PI / 2 }); // barn
  gableRoof(B, { w: 0.44, d: 0.48, h: 0.24, ridge: 'z' }, 0.2, 0.34, -0.18, '#5c3b2e');
  B.box('plain', 0.12, 0.2, 0.02, 0.2, 0, 0.04, '#f1e6d0');
  const extra = (v >>> 6) % 3;
  if (extra === 1) {
    B.cyl(0.09, 0.09, 0.62, 0.38, 0, 0.26, '#cfd3d6', 10);
    B.sphere(0.09, 0.38, 0.62, 0.26, '#9aa3a8');
  } else if (extra === 2) { // greenhouse
    B.box('glass', 0.2, 0.14, 0.36, -0.32, 0, -0.26, '#e4f4ec', { cell: 0.1, floorH: 0.14 });
    B.gable(0.2, 0.08, 0.36, -0.32, 0.14, -0.26, '#cfe8dc');
  }
  const [tx, tz] = extra === 1 ? [0.13, 0.4] : [0.3, 0.3];                    // clear of the silo
  if (mix(v + 3) % 3 !== 2) F.tractor(figD(B), tx, tz, extra === 1 ? Math.PI / 2 : mix(v + 4) % 2 ? Math.PI / 2 : -0.5, pick(['#c8372d', '#2f7a3a', '#2f5fa8', '#e0a030'], v, 5), 0);
  if (mix(v + 6) % 2) F.scarecrow(figD(B), -0.4, 0.4, 0.4, v, 0);
}

function block(B, b) {
  const v = b.v, f = b.floors, w = 0.8, d = 0.78;
  const h = f * FLOOR_H;
  const wall = pick(BLOCK_WALLS, v);
  let y = 0;
  if (b.comm) {
    B.box('glass', w, FLOOR_H, d, 0, 0, 0, '#cfe3f0', { cell: 0.26 });
    B.box('plain', w + 0.02, 0.03, 0.14, 0, FLOOR_H - 0.06, d / 2 + 0.06, pick(AWNINGS, v, 3));
    y = FLOOR_H;
  }
  B.box('wall', w, h - y, d, 0, y, 0, wall, { cell: 0.2 });
  B.box('plain', w + 0.04, 0.05, d + 0.04, 0, h, 0, '#8d8a86');
  if (f <= 4 && (v >>> 8) % 2) look(B, 'Gable roof'), B.gable(w + 0.04, 0.2, d + 0.04, 0, h + 0.05, 0, pick(ROOFS, v, 4));
  else look(B, 'Flat roof'), B.box('plain', 0.24, 0.16, 0.2, 0.18, h + 0.05, -0.15, '#a7a39d');
}

function apartment(B, b) {
  const v = b.v, f = b.floors, h = f * FLOOR_H;
  const w = 0.82, d = 0.8;
  if (b.comm) {
    B.box('glass', w, h, d, 0, 0, 0, pick(GLASS, v), { cell: 0.2 });
  } else {
    B.box('wall', w, h, d, 0, 0, 0, pick(BLOCK_WALLS, v), { cell: 0.18 });
    B.box('plain', 0.12, h, 0.03, 0, 0, d / 2 + 0.01, pick(BLOCK_WALLS, v, 3)); // stair core strip
  }
  B.box('plain', w + 0.03, 0.06, d + 0.03, 0, h, 0, '#7d7a77');
  B.box('plain', 0.26, 0.2, 0.22, -0.16, h + 0.06, 0.12, '#a19d97');
  B.cyl(0.08, 0.08, 0.2, 0.2, h + 0.06, -0.18, '#8a6b52', 8);
  B.pyramid(0.11, 0.08, 0.2, h + 0.26, -0.18, '#6a5444', 8);
}

const STONE = ['#d9cbb0', '#cbb99a', '#e0d6c2', '#bfae92', '#d6c4a8'];
const spire = (B, x, y, z, len = 1.2) => B.cyl(0.015, 0.025, len, x, y, z, '#c9ced4', 6);

// Towers on one tile (15+ floors): nine shapes, picked by the variant.
function tower(B, b) {
  const v = b.v, f = b.floors, H = f * FLOOR_H;
  const mat = b.comm ? 'glass' : 'wall';
  const col = b.comm ? pick(GLASS, v) : pick(BLOCK_WALLS, v);
  const podium = 3 * FLOOR_H;
  const style = (v >>> 5) % 9;
  B.box('glass', 0.92, podium, 0.92, 0, 0, 0, '#d7e3ea', { cell: 0.3 });
  B.box('plain', 0.94, 0.05, 0.94, 0, podium, 0, '#7a7d82');
  const s1 = podium + 0.05;
  if (style <= 2) {                                                              // setback box
    look(B, 'Setback box');
    const s2 = s1 + (H - s1) * (style === 0 ? 0.7 : 0.82);
    const w1 = style === 2 ? 0.7 : 0.78;
    B.box(mat, w1, s2 - s1, w1, 0, s1, 0, col, { cell: 0.18 });
    const w2 = style === 1 ? w1 : w1 - 0.14;
    B.box(mat, w2, H - s2, w2, 0, s2, 0, col, { cell: 0.18 });
    B.box('plain', w2 + 0.03, 0.08, w2 + 0.03, 0, H, 0, '#6f7378');
    if (style === 0) B.pyramid(w2 * 0.6, 0.5 + f * 0.01, 0, H + 0.08, 0, '#5d6670');
    else B.box('plain', w2 * 0.5, 0.25, w2 * 0.5, 0, H + 0.08, 0, '#8d9196');
    if (f >= 35) spire(B, 0, H + 0.3, 0);
  } else if (style === 3) {                                                      // round tower
    look(B, 'Round tower');
    B.drum(mat, 0.4, H - s1, 0, s1, 0, col, { cell: 0.16 });
    B.cyl(0.42, 0.42, 0.06, 0, H, 0, '#6f7378', 18);
    B.drum(mat, 0.22, 0.3, 0, H + 0.06, 0, col, { cell: 0.16 });
    B.cyl(0.24, 0.24, 0.04, 0, H + 0.36, 0, '#6f7378', 14);
    if (f >= 25) spire(B, 0, H + 0.4, 0);
  } else if (style === 4) {                                                      // art deco: stone setbacks and a spire
    look(B, 'Art deco');
    const stone = pick(STONE, v, 2), top = H - 0.6;
    let y = s1;
    for (const [w, y2] of [[0.8, s1 + (top - s1) * 0.55], [0.62, top - (top - s1) * 0.2], [0.46, top]]) {
      B.box('wall', w, y2 - y, w, 0, y, 0, stone, { cell: 0.14 });
      B.box('plain', w + 0.04, 0.05, w + 0.04, 0, y2, 0, '#a89676');
      for (const s of [-1, 1]) B.box('plain', 0.03, y2 - y, w + 0.02, s * w * 0.18, y, 0, '#a89676'); // piers
      y = y2 + 0.05;
    }
    B.box('wall', 0.3, Math.max(0.1, H - y), 0.3, 0, y, 0, stone, { cell: 0.15 });
    B.pyramid(0.24, 0.45, 0, H, 0, '#b49a5c');
    spire(B, 0, H + 0.4, 0, 0.9);
  } else if (style === 5) {                                                      // twisting stack
    look(B, 'Twisting stack');
    const n = Math.max(3, Math.round((H - s1) / (3 * FLOOR_H))), sh = (H - s1) / n;
    for (let i = 0; i < n; i++) {
      B.box(mat, 0.66, sh - 0.02, 0.66, 0, s1 + i * sh, 0, col, { cell: 0.17, rot: i * 0.07 });
      B.box('plain', 0.68, 0.02, 0.68, 0, s1 + (i + 1) * sh - 0.02, 0, '#e8ecef', { rot: i * 0.07 });
    }
    B.box('plain', 0.3, 0.2, 0.3, 0, H, 0, '#8d9196', { rot: n * 0.07 });
  } else if (style === 6) {                                                      // tapering obelisk
    look(B, 'Tapering obelisk');
    const n = 5;
    let y = s1;
    for (let i = 0; i < n; i++) {
      const w = 0.82 - i * 0.08, y2 = s1 + ((H - s1) * (i + 1)) / n;
      B.box(mat, w, y2 - y, w, 0, y, 0, col, { cell: 0.17 });
      y = y2;
    }
    B.pyramid(0.36, 0.7, 0, H, 0, b.comm ? '#5d6670' : '#8a7e70');
    if (f >= 30) spire(B, 0, H + 0.65, 0, 0.8);
  } else if (style === 7) {                                                      // balconies on every floor
    look(B, 'Balconies on every floor');
    B.box('wall', 0.7, H - s1, 0.7, 0, s1, 0, pick(BLOCK_WALLS, v, 1), { cell: 0.17 });
    for (let y = s1 + FLOOR_H; y < H - 0.05; y += FLOOR_H) B.box('plain', 0.82, 0.025, 0.82, 0, y, 0, '#f1efe9');
    B.box('plain', 0.74, 0.06, 0.74, 0, H, 0, '#7d7a77');
    B.cyl(0.1, 0.1, 0.22, 0.18, H + 0.06, 0.18, '#8a6b52', 8);
    B.box('plain', 0.22, 0.16, 0.2, -0.18, H + 0.06, -0.15, '#a19d97');
  } else {                                                                       // slab with fins and a slanted top
    look(B, 'Slab with fins');
    B.box(mat, 0.86, H - s1, 0.52, 0, s1, 0, col, { cell: 0.18 });
    for (let k = 0; k < 5; k++) {
      for (const z of [-0.27, 0.27]) B.box('plain', 0.025, H - s1, 0.04, -0.36 + k * 0.18, s1, z, '#eef1f3');
    }
    B.gable(0.9, 0.45, 0.56, 0, H, 0, '#6a7178');
  }
}


function well(B) {
  B.cyl(0.18, 0.2, 0.14, 0, 0, 0, '#a7a29a', 12);
  B.cyl(0.14, 0.14, 0.02, 0, 0.12, 0, '#3f77a8', 12);
  B.box('plain', 0.03, 0.34, 0.03, -0.17, 0, 0, '#6b4a33');
  B.box('plain', 0.03, 0.34, 0.03, 0.17, 0, 0, '#6b4a33');
  B.gable(0.44, 0.14, 0.3, 0, 0.34, 0, '#a8452f');
}


function store(B, b) {
  B.box('glass', 0.74, FLOOR_H, 0.6, 0, 0, 0, '#d6ecf5', { cell: 0.25 });
  B.box('wall', 0.74, FLOOR_H, 0.6, 0, FLOOR_H, 0, '#f1d8a8', { cell: 0.25 });
  B.box('plain', 0.78, 0.04, 0.18, 0, FLOOR_H - 0.06, 0.37, '#e2574c');
  B.box('plain', 0.4, 0.1, 0.02, 0, FLOOR_H * 2 - 0.02, 0.31, '#2f5d8a');
  B.gable(0.82, 0.18, 0.68, 0, FLOOR_H * 2, 0, '#6f4e37');
}

function plaza(B) {
  B.cyl(0.36, 0.38, 0.08, 0, 0, 0, '#bdb5a6', 16);
  B.cyl(0.32, 0.32, 0.02, 0, 0.07, 0, '#5aa6d6', 16);
  B.cyl(0.04, 0.05, 0.26, 0, 0.08, 0, '#cfc8ba', 8);
  B.cyl(0.12, 0.05, 0.04, 0, 0.3, 0, '#cfc8ba', 10);
  for (const [x, z, r] of [[0.42, 0, 0], [-0.42, 0, 0], [0, 0.42, Math.PI / 2], [0, -0.42, Math.PI / 2]]) {
    B.box('plain', 0.04, 0.05, 0.16, x, 0, z, '#7a5a40', { rot: r });
  }
}

// Church on 2x1 tiles: a nave along the street, a bell tower with a spire at one end
// ("Single tower"), or a longer nave ending in a twin-tower front with a rose
// window ("Two towers"). The parish churches (spread) use the same model.
function twinChurch(B, b, wall, roof) {
  B.box('wall', 1.35, 0.5, 0.5, -0.17, 0, -0.06, wall, { cell: 0.22, floorH: 0.5 });     // the longer nave
  B.gable(1.43, 0.3, 0.58, -0.17, 0.5, -0.06, roof);
  B.drum('wall', 0.18, 0.4, -0.84, 0, -0.06, wall, { cell: 0.2, floorH: 0.4 });            // apse
  B.pyramid(0.22, 0.18, -0.84, 0.4, -0.06, roof, 10);
  // The front at the +x end: a gabled wall with the rose window, a tower each side.
  B.box('wall', 0.14, 0.62, 0.5, 0.57, 0, -0.06, wall, { cell: 0.2, floorH: 0.31 });
  B.gable(0.16, 0.2, 0.52, 0.57, 0.62, -0.06, wall);
  B.add('plain', new THREE.CircleGeometry(0.1, 14), '#6a8fc0', 0.642, 0.42, -0.06, Math.PI / 2); // rose window
  B.add('plain', new THREE.CircleGeometry(0.035, 10), '#e6c95a', 0.644, 0.42, -0.06, Math.PI / 2);
  B.box('plain', 0.012, 0.22, 0.12, 0.644, 0, -0.06, '#5a3e2b');                        // west door
  for (const s of [-1, 1]) {
    const z = -0.06 + s * 0.27;
    B.box('wall', 0.2, 0.9, 0.18, 0.57, 0, z, wall, { cell: 0.12, floorH: 0.3 });
    B.box('plain', 0.22, 0.03, 0.2, 0.57, 0.9, z, '#c9c2b4');
    B.pyramid(0.14, 0.5, 0.57, 0.93, z, roof);
    B.box('plain', 0.015, 0.1, 0.015, 0.57, 1.43, z, '#d8b74a');
  }
  B.box('plain', 0.12, 0.2, 0.012, -0.17, 0, 0.196, '#5a3e2b');                        // side door to the street
  B.box('plain', 0.4, 0.012, 0.22, -0.17, 0, 0.36, '#d9cdb0');                         // path
  for (const x of [-0.8, 0.85]) { B.cyl(0.015, 0.02, 0.06, x, 0, 0.36, '#5a3c2a', 5); B.pyramid(0.07, 0.3, x, 0.05, 0.36, '#2f5a3a', 6); }
}

function church(B, b) {
  const wall = '#f2eee6', roof = pick(['#5a4a45', '#6b4f3a', '#4f5a66'], b.v);
  if (mix(b.v + 5113) % 2) { look(B, 'Two towers'); return twinChurch(B, b, wall, roof); }
  look(B, 'Single tower');
  B.box('wall', 1.2, 0.5, 0.55, -0.2, 0, -0.05, wall, { cell: 0.22, floorH: 0.5 });
  B.gable(1.28, 0.3, 0.63, -0.2, 0.5, -0.05, roof);
  B.drum('wall', 0.2, 0.42, -0.8, 0, -0.05, wall, { cell: 0.2, floorH: 0.42 });   // apse
  B.pyramid(0.24, 0.2, -0.8, 0.42, -0.05, roof, 10);
  B.box('wall', 0.3, 1.0, 0.3, 0.55, 0, 0.0, wall, { cell: 0.15, floorH: 0.33 });  // tower
  B.box('plain', 0.33, 0.04, 0.33, 0.55, 1.0, 0.0, '#c9c2b4');
  B.pyramid(0.24, 0.62, 0.55, 1.04, 0.0, roof);
  B.box('plain', 0.02, 0.14, 0.02, 0.55, 1.66, 0.0, '#d8b74a');
  B.box('plain', 0.09, 0.02, 0.02, 0.55, 1.74, 0.0, '#d8b74a');
  B.box('plain', 0.12, 0.22, 0.012, 0.55, 0, 0.156, '#5a3e2b');                    // door
  B.add('plain', new THREE.CircleGeometry(0.06, 12), '#6a8fc0', 0.55, 0.72, 0.152); // round window
  B.box('plain', 0.5, 0.012, 0.2, -0.2, 0, 0.36, '#d9cdb0');                       // path
  for (const x of [-0.75, 0.9]) { B.cyl(0.015, 0.02, 0.06, x, 0, 0.3, '#5a3c2a', 5); B.pyramid(0.07, 0.36, x, 0.05, 0.3, '#2f5a3a', 6); }
}

// Town hall on 2x1 tiles: a columned front, a clock cupola and a flag.
function townhallSmall(B, b) {
  const stone = '#efe6d2', trim = '#c9bfa8';
  B.box('wall', 1.6, 0.66, 0.56, 0, 0, -0.12, stone, { cell: 0.2, floorH: 0.33 });
  B.box('plain', 1.64, 0.05, 0.6, 0, 0.66, -0.12, trim);
  portico(B, 0, 0.16, 0.56, 0.42, 4, stone, trim);
  B.box('plain', 0.3, 0.2, 0.3, 0, 0.71, -0.12, stone);                            // cupola base
  B.add('plain', new THREE.CircleGeometry(0.06, 12), '#f4f1ea', 0, 0.81, 0.032);  // clock
  B.cyl(0.13, 0.15, 0.14, 0, 0.91, -0.12, stone, 12);
  B.sphere(0.13, 0, 1.05, -0.12, '#5f8f87');
  B.box('plain', 0.015, 0.36, 0.015, 0, 1.15, -0.12, '#888');
  B.box('plain', 0.16, 0.1, 0.01, 0.08, 1.4, -0.12, '#3a78c2');
  for (const s of [-1, 1]) B.box('plain', 0.22, 0.012, 0.2, s * 0.6, 0, 0.36, '#d8d0be'); // forecourt
}

// School on 2x1 tiles: a two-storey wing with an entrance, a yard with a
// basketball hoop and a flag, and a school bus.
// The school grows to 2x2 (20k): an L of three-storey classroom blocks round a
// schoolyard, the entrance with its clock, a sports court, two buses at the gate.
function bigSchool(B, b) {
  const v = b.v, brick = pick(['#cf7a55', '#c46a4a', '#d48c62'], v), H = 0.9;
  B.box('plain', 1.96, 0.01, 1.96, 0, 0, 0, '#d9c7a0');                               // schoolyard
  B.box('wall', 1.7, H, 0.5, 0, 0, -0.68, brick, { cell: 0.18, floorH: 0.3 });          // main block at the back
  B.box('plain', 1.74, 0.04, 0.54, 0, H, -0.68, '#8d8a86');
  B.box('wall', 0.5, H * 2 / 3, 0.9, -0.6, 0, 0.0, brick, { cell: 0.18, floorH: 0.3 });   // wing to the street
  B.box('plain', 0.54, 0.04, 0.94, -0.6, H * 2 / 3, 0.0, '#8d8a86');
  B.box('plain', 0.36, H + 0.12, 0.14, 0.1, 0, -0.38, '#e8dfcf');                      // entrance block, to the yard
  B.box('glass', 0.22, 0.26, 0.012, 0.1, 0, -0.305, '#bcd6ea', { cell: 0.11, floorH: 0.26 });
  B.add('plain', new THREE.CircleGeometry(0.06, 12), '#f4f1ea', 0.1, H - 0.08, -0.308);  // clock
  // Sports court with lines and two hoops.
  const cx = 0.42, cz = 0.25;
  B.box('plain', 1.0, 0.014, 0.78, cx, 0, cz, '#3f7fbf');
  B.box('plain', 0.004, 0.004, 0.7, cx, 0.014, cz, '#f2f2ee');
  for (const s of [-1, 1]) B.box('plain', 0.92, 0.004, 0.012, cx, 0.014, cz + s * 0.35, '#f2f2ee');
  B.cyl(0.1, 0.1, 0.004, cx, 0.014, cz, '#f2f2ee', 14); B.cyl(0.09, 0.09, 0.005, cx, 0.014, cz, '#3f7fbf', 14);
  for (const s of [-1, 1]) { B.box('plain', 0.02, 0.28, 0.02, cx + s * 0.52, 0, cz, '#888'); B.box('plain', 0.012, 0.08, 0.12, cx + s * 0.5, 0.26, cz, '#f2f2ee'); }
  B.box('plain', 0.015, 0.8, 0.015, 0.95, 0, -0.3, '#999');                            // flagpole
  B.box('plain', 0.14, 0.09, 0.01, 1.02 - 0.08, 0.7, -0.3, '#2e9c61');
  for (const x of [-0.15, 0.5]) bus(B, x, 0.86, '#f2c43d', Math.PI / 2);                  // buses at the gate
  for (const x of [-0.9, 0.9]) { B.cyl(0.02, 0.025, 0.14, x, 0, 0.88, '#7a5634', 5); B.sphere(0.12, x, 0.24, 0.88, '#5f9a3a'); }
}

function school(B, b) {
  if (layout(b).size === '2x2') return bigSchool(B, b);
  const brick = pick(['#cf7a55', '#c46a4a', '#d48c62'], b.v);
  B.box('wall', 1.15, 0.6, 0.5, -0.4, 0, -0.18, brick, { cell: 0.18, floorH: 0.3 });
  B.box('plain', 1.19, 0.04, 0.54, -0.4, 0.6, -0.18, '#8d8a86');
  B.box('plain', 0.3, 0.7, 0.12, -0.4, 0, 0.12, '#e8dfcf');                         // entrance block
  B.box('glass', 0.18, 0.24, 0.012, -0.4, 0, 0.186, '#bcd6ea', { cell: 0.09, floorH: 0.24 });
  B.add('plain', new THREE.CircleGeometry(0.05, 12), '#f4f1ea', -0.4, 0.55, 0.183); // clock
  B.box('plain', 0.78, 0.012, 0.88, 0.58, 0, 0, '#d9c7a0');                         // yard
  B.box('plain', 0.5, 0.004, 0.012, 0.58, 0.012, 0, '#f2f2ee');                      // court line
  B.box('plain', 0.02, 0.28, 0.02, 0.92, 0, 0, '#888');                              // hoop
  B.box('plain', 0.012, 0.08, 0.12, 0.9, 0.26, 0, '#f2f2ee');
  B.box('plain', 0.015, 0.7, 0.015, 0.3, 0, 0.38, '#999');                           // flagpole
  B.box('plain', 0.14, 0.09, 0.01, 0.37, 0.6, 0.38, '#2e9c61');
  bus(B, -0.5, 0.38, '#f2c43d', Math.PI / 2);                                        // school bus
}

// Library on 2x1 tiles: a classical reading hall with a long colonnade.
function library(B, b) {
  const stone = '#e8e0cc';
  B.box('plain', 1.84, 0.05, 0.76, 0, 0, -0.06, '#cfc6b4');                          // plinth
  B.box('wall', 1.6, 0.5, 0.46, 0, 0.05, -0.16, stone, { cell: 0.18, floorH: 0.5 });
  for (let i = 0; i < 3; i++) B.box('plain', 0.7, 0.05 - i * 0.015, 0.06, 0, 0, 0.33 + i * 0.05, '#d8d0be'); // steps
  for (let i = 0; i < 8; i++) B.cyl(0.022, 0.026, 0.4, -0.7 + i * 0.2, 0.05, 0.17, '#faf6ee', 8);
  B.box('plain', 1.56, 0.05, 0.16, 0, 0.45, 0.17, '#e6dcc6');                         // entablature
  gableRoof(B, { w: 0.62, d: 0.16, h: 0.14, ridge: 'z' }, 0, 0.5, 0.17, stone);                        // pediment over the door
  B.gable(1.66, 0.16, 0.52, 0, 0.55, -0.16, '#6d7a80');                               // roof
  B.drum('glass', 0.16, 0.12, 0, 0.71, -0.16, '#cfe3ee', { cell: 0.1, floorH: 0.12 });  // reading-room lantern
  B.sphere(0.16, 0, 0.83, -0.16, '#6d8a8a');
  B.box('plain', 0.3, 0.04, 0.01, 0, 0.48, 0.255, '#3a5a78');                          // name plate
}

// Clinic on 2x1 tiles: a white block with a red cross, an ambulance bay.
function clinic(B, b) {
  B.box('wall', 1.2, 0.6, 0.6, -0.3, 0, -0.1, '#f6f7f7', { cell: 0.2 });
  B.box('plain', 1.24, 0.05, 0.64, -0.3, 0.6, -0.1, '#9aa3a8');
  B.box('plain', 0.18, 0.05, 0.02, -0.3, 0.42, 0.21, '#e03b3b');
  B.box('plain', 0.05, 0.18, 0.02, -0.3, 0.355, 0.21, '#e03b3b');
  B.box('plain', 0.36, 0.03, 0.16, -0.3, 0.27, 0.28, '#8fc7a8');                     // canopy
  B.box('glass', 0.2, 0.24, 0.012, -0.3, 0, 0.206, '#bcd6ea', { cell: 0.1, floorH: 0.24 });
  B.box('plain', 0.62, 0.012, 0.86, 0.62, 0, 0, '#5a5f66');                           // ambulance bay
  B.box('plain', 0.5, 0.03, 0.4, 0.6, 0.3, -0.18, '#d6dadd');                         // bay roof
  for (const x of [0.38, 0.82]) B.box('plain', 0.025, 0.3, 0.025, x, 0, 0.0, '#9aa3ab');
  van(B, 0.6, -0.12, '#f4f4f4', 0, 0.012, { stripe: '#e03b3b', beacon: '#3f7df0' });   // ambulance
}

// The town hall grows with the city: 2x1 town hall, 2x2 city hall, 3x3 palace.
function townhall(B, b) {
  const area = layout(b).area;
  if (area >= 9) return townhallPalace(B, b);
  if (area === 4) return cityhall(B, b);
  if (area === 2) return townhallSmall(B, b);
  B.box('wall', 0.86, 0.66, 0.56, 0, 0, -0.1, '#efe6d2', { cell: 0.2, floorH: 0.33 });
  B.box('plain', 0.9, 0.05, 0.6, 0, 0.66, -0.1, '#c9bfa8');
  for (let i = 0; i < 4; i++) B.cyl(0.025, 0.025, 0.5, -0.24 + i * 0.16, 0.06, 0.24, '#faf6ee', 8);
  B.box('plain', 0.62, 0.06, 0.2, 0, 0, 0.24, '#d8d0be');
  B.box('plain', 0.6, 0.06, 0.2, 0, 0.56, 0.24, '#e6dcc6');
  B.cyl(0.18, 0.2, 0.18, 0, 0.71, -0.1, '#efe6d2', 12);
  B.sphere(0.18, 0, 0.92, -0.1, '#5f8f87');
  B.box('plain', 0.015, 0.4, 0.015, 0, 1.0, -0.1, '#888');
  B.box('plain', 0.16, 0.1, 0.01, 0.08, 1.28, -0.1, '#3a78c2');
}

// Columns with a pediment in front of a facade at z, centred on x.
function portico(B, x, z, width, colH, n, stone, trim) {
  B.box('plain', width + 0.1, 0.06, 0.34, x, 0, z + 0.12, trim);                 // steps
  B.box('plain', width + 0.04, 0.04, 0.3, x, 0.06, z + 0.1, trim);
  for (let i = 0; i < n; i++) B.cyl(0.03, 0.034, colH, x - width / 2 + 0.05 + (i * (width - 0.1)) / (n - 1), 0.1, z + 0.18, '#faf6ee', 8);
  B.box('plain', width + 0.04, 0.07, 0.3, x, 0.1 + colH, z + 0.1, stone);       // entablature
  gableRoof(B, { w: width + 0.06, d: 0.3, h: 0.2, ridge: 'z' }, x, 0.17 + colH, z + 0.1, stone);
  B.add('plain', new THREE.CircleGeometry(0.05, 14), '#f4f1ea', x, 0.24 + colH, z + 0.255); // clock
}

// 2x2 city hall: a domed main block with a portico, lower side wings, a fountain plaza.
function cityhall(B, b) {
  const stone = '#efe6d2', trim = '#d8cdb6', dome = pick(['#5f8f87', '#6f7f8f', '#b08d4a'], b.v);
  const H = 3 * FLOOR_H + 0.05;
  B.box('wall', 1.1, H, 0.9, 0, 0, -0.35, stone, { cell: 0.18 });
  B.box('plain', 1.14, 0.06, 0.94, 0, H, -0.35, trim);
  for (const s of [-1, 1]) {
    B.box('wall', 0.4, H - FLOOR_H, 0.8, s * 0.72, 0, -0.4, stone, { cell: 0.18 });
    B.box('plain', 0.44, 0.05, 0.84, s * 0.72, H - FLOOR_H, -0.4, trim);
    B.box('plain', 0.03, 0.08, 0.84, s * 0.92, H - FLOOR_H + 0.05, -0.4, trim);   // balustrade
  }
  portico(B, 0, 0.1, 0.7, H - 0.17, 6, stone, trim);
  B.cyl(0.26, 0.28, 0.26, 0, H + 0.06, -0.35, stone, 16);                       // drum
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    B.cyl(0.012, 0.012, 0.24, Math.cos(a) * 0.285, H + 0.07, -0.35 + Math.sin(a) * 0.285, '#faf6ee', 5);
  }
  B.sphere(0.26, 0, H + 0.32, -0.35, dome);
  B.cyl(0.05, 0.06, 0.14, 0, H + 0.56, -0.35, stone, 8);                         // lantern
  B.box('plain', 0.012, 0.3, 0.012, 0, H + 0.7, -0.35, '#888');
  B.box('plain', 0.14, 0.09, 0.01, 0.07, H + 0.9, -0.35, pick(['#3a78c2', '#2e8b57', '#d9433a'], b.v, 2));
  // Plaza: fountain, flagpoles, lamps.
  B.cyl(0.24, 0.26, 0.06, 0, 0, 0.72, '#bdb5a6', 16);
  B.cyl(0.2, 0.2, 0.02, 0, 0.05, 0.72, '#5aa6d6', 16);
  B.cyl(0.03, 0.04, 0.18, 0, 0.06, 0.72, '#cfc8ba', 8);
  for (const s of [-1, 1]) {
    B.box('plain', 0.012, 0.6, 0.012, s * 0.7, 0, 0.75, '#888');
    B.box('plain', 0.12, 0.08, 0.01, s * 0.7 + 0.06, 0.5, 0.75, pick(BRIGHT, b.v + s, 3));
    B.box('plain', 0.3, 0.03, 0.12, s * 0.42, 0.04, 0.72, '#7a5a40');             // benches
  }
}

// 3x3 town hall palace: a U of wings round a court of honour, a domed centre
// pavilion with a grand portico, corner pavilions, a formal garden and a gilded gate.
function townhallPalace(B, b) {
  const stone = pick(['#efe6d2', '#e8dcc4', '#f1ebe0'], b.v), trim = '#d3c6aa';
  const roof = pick(['#5b6670', '#4d5a66', '#6a6560'], b.v, 2), gold = '#d8b74a';
  const dome = pick(['#5f8f87', '#6c8aa0', '#b08d4a'], b.v, 4);
  const H = 3 * FLOOR_H + 0.1;
  // Main range along the back.
  B.box('wall', 2.8, H, 0.7, 0, 0, -1.05, stone, { cell: 0.17 });
  B.box('plain', 2.84, 0.05, 0.74, 0, H, -1.05, trim);
  B.gable(2.8, 0.22, 0.7, 0, H + 0.05, -1.05, roof);                             // mansard
  // Side wings reaching forward.
  for (const s of [-1, 1]) {
    B.box('wall', 0.55, H - 0.1, 1.5, s * 1.12, 0, -0.05, stone, { cell: 0.17 });
    B.box('plain', 0.59, 0.05, 1.54, s * 1.12, H - 0.1, -0.05, trim);
    gableRoof(B, { w: 0.55, d: 1.5, h: 0.2, ridge: 'z' }, s * 1.12, H - 0.05, -0.05, roof);
    // Corner pavilion at the front end of each wing.
    B.box('wall', 0.68, H + 0.1, 0.5, s * 1.12, 0, 0.82, stone, { cell: 0.17 });
    B.box('plain', 0.72, 0.05, 0.54, s * 1.12, H + 0.1, 0.82, trim);
    B.pyramid(0.44, 0.38, s * 1.12, H + 0.15, 0.82, roof);
    B.box('plain', 0.012, 0.12, 0.012, s * 1.12, H + 0.53, 0.82, gold);
    for (let k = 0; k < 4; k++) B.box('plain', 0.03, H + 0.1, 0.03, s * 1.12 - 0.27 + k * 0.18, 0, 1.075, trim); // pilasters
  }
  // Centre pavilion with a portico and the dome.
  const ph = H + 0.25;
  B.box('wall', 1.0, ph, 0.85, 0, 0, -0.85, stone, { cell: 0.17 });
  B.box('plain', 1.04, 0.06, 0.89, 0, ph, -0.85, trim);
  portico(B, 0, -0.42, 0.9, ph - 0.17, 8, stone, trim);
  B.cyl(0.36, 0.38, 0.36, 0, ph + 0.06, -0.9, stone, 20);                        // drum
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    B.cyl(0.014, 0.014, 0.34, Math.cos(a) * 0.39, ph + 0.07, -0.9 + Math.sin(a) * 0.39, '#faf6ee', 5);
  }
  B.cyl(0.4, 0.4, 0.04, 0, ph + 0.42, -0.9, trim, 20);
  B.sphere(0.36, 0, ph + 0.44, -0.9, dome);
  B.cyl(0.07, 0.08, 0.2, 0, ph + 0.78, -0.9, stone, 8);                           // lantern
  B.sphere(0.05, 0, ph + 1.0, -0.9, gold);
  B.box('plain', 0.012, 0.4, 0.012, 0, ph + 1.02, -0.9, '#888');
  B.box('plain', 0.18, 0.11, 0.01, 0.09, ph + 1.3, -0.9, pick(['#3a78c2', '#2e8b57', '#d9433a'], b.v, 6));
  for (const x of [-0.95, -0.6, 0.6, 0.95]) B.sphere(0.04, x, H + 0.1, -0.72, gold); // urns on the balustrade
  // Court of honour: gravel, parterres, a fountain, statues.
  B.box('plain', 1.6, 0.012, 1.3, 0, 0, 0.3, '#e6dcc4');
  for (const s of [-1, 1]) for (const z of [0.05, 0.6]) {
    B.box('plain', 0.5, 0.035, 0.38, s * 0.48, 0, z, '#6fa24a');
    B.box('plain', 0.38, 0.04, 0.04, s * 0.48, 0, z, '#d77fa1');                  // flower strip
  }
  B.cyl(0.26, 0.28, 0.07, 0, 0, 0.35, '#bdb5a6', 18);
  B.cyl(0.22, 0.22, 0.02, 0, 0.06, 0.35, '#5aa6d6', 18);
  B.cyl(0.04, 0.06, 0.22, 0, 0.07, 0.35, '#cfc8ba', 8);
  B.cyl(0.1, 0.05, 0.04, 0, 0.29, 0.35, '#cfc8ba', 10);
  for (const s of [-1, 1]) {
    B.box('plain', 0.08, 0.1, 0.08, s * 0.32, 0, -0.2, trim);                      // statue plinths
    B.cyl(0.025, 0.03, 0.14, s * 0.32, 0.1, -0.2, '#9aa39a', 6);
    B.sphere(0.03, s * 0.32, 0.27, -0.2, '#9aa39a');
  }
  // Railings and a gilded gate across the front of the court.
  B.box('plain', 1.5, 0.12, 0.02, 0, 0, 1.0, '#2f3338');
  for (let k = 0; k <= 10; k++) B.box('plain', 0.015, 0.16, 0.015, -0.75 + k * 0.15, 0, 1.0, k % 5 ? '#2f3338' : gold);
  for (const s of [-1, 1]) {
    B.box('plain', 0.1, 0.3, 0.1, s * 0.22, 0, 1.0, stone);
    B.sphere(0.05, s * 0.22, 0.34, 1.0, gold);
    B.box('plain', 0.012, 0.75, 0.012, s * 0.5, 0, 1.25, '#888');               // flagpoles
    B.box('plain', 0.14, 0.09, 0.01, s * 0.5 + 0.07, 0.63, 1.25, pick(BRIGHT, b.v + s, 5));
  }
  B.box('plain', 0.34, 0.2, 0.01, 0, 0.05, 1.0, gold);                           // gate
}


function park(B, b) {
  const s = b.w, v = b.v;
  B.box('plain', s * 0.9, 0.012, 0.12, 0, 0, 0, '#e4d6b0');
  B.box('plain', 0.12, 0.012, s * 0.9, 0, 0, 0, '#e4d6b0');
  B.cyl(s * 0.16, s * 0.16, 0.02, s * 0.2, 0, -s * 0.2, '#4f9fd0', 14);
  // Trees in two of the three lawns without the pond, clear of the paths; the third
  // stays open for the outdoor gym and people (the renderer leaves park lots to the model).
  let i = 0;
  const open = mix(v + 4111) % 3;
  [[-1, -1], [-1, 1], [1, 1]].forEach(([qx, qz], q) => { if (q !== open) for (const [a, c] of [[0.72, 0.72], [0.36, 0.76], [0.76, 0.36]]) {
    if (mix(v + i++ * 7919) % 3 === 0) continue;
    const x = qx * (a + (rnd01(v, i * 2) - 0.5) * 0.08) * s / 2, z = qz * (c + (rnd01(v, i * 2 + 1) - 0.5) * 0.08) * s / 2;
    if (biome === 'beach' || biome === 'desert') palmTree(B, x * 0.82, z * 0.82, 0.4 + rnd01(v, i + 40) * 0.15); // fronds reach 0.29: keep them in the lot
    else parkTree(B, x, z, rnd01(v, i + 20), 0.85 + rnd01(v, i + 30) * 0.3, biome === 'snow');
  } });
  // Benches along the paths facing them (none by the pond or the open lawn, which
  // keeps room for the gym), flower pots at the entrances, and on some days a food
  // cart by the crossing.
  const [ox, oz] = [[-1, -1], [-1, 1], [1, 1]][open];
  for (const [x, z, r] of [[-0.5, -0.13, 0], [-0.5, 0.13, Math.PI], [0.5, 0.13, Math.PI], [-0.13, 0.5, -Math.PI / 2], [0.13, 0.5, Math.PI / 2], [-0.13, -0.5, -Math.PI / 2]])
    if (!(Math.sign(x) === ox && Math.sign(z) === oz) && mix(v + x * 1000 + z * 77) % 4) bench(B, x * s / 2, z * s / 2, r);
  const blooms = ['#e2574c', '#f2c43d', '#9b6fd1', '#f08aa8'];
  for (const [x, z] of [[-0.86, 0.12], [-0.86, -0.12], [0.86, 0.12], [0.86, -0.12], [0.12, 0.86], [-0.12, 0.86], [0.12, -0.86], [-0.12, -0.86]])
    flowerPot(B, x * s / 2, z * s / 2, pick(blooms, v, (x * 7 + z * 3 + 9) | 0));
  if (mix(v + 977) % 2) foodCart(B, -0.2 * s / 2, 0.2 * s / 2, Math.PI / 4 + Math.PI, v);
}

function factoryShed(B, b) {                          // the industry "Factory" style
  const v = b.v;
  B.box('plain', 0.82, 0.42, 0.56, 0, 0, 0.1, '#a9aaa6');
  for (let i = 0; i < 3; i++) gableRoof(B, { w: 0.27, d: 0.56, h: 0.16, ridge: 'z' }, -0.27 + i * 0.27, 0.42, 0.1, '#7f8a92');
  B.box('plain', 0.6, 0.06, 0.02, 0, 0.3, 0.38, '#5c88a8');
  const cx = 0.28, cz = -0.32;
  B.cyl(0.06, 0.08, 0.5, cx, 0, cz, '#d8d2c8', 10);
  B.cyl(0.06, 0.06, 0.12, cx, 0.5, cz, '#c94a3a', 10);
  B.cyl(0.055, 0.06, 0.4, cx, 0.62, cz, '#d8d2c8', 10);
  B.cyl(0.06, 0.055, 0.1, cx, 1.02, cz, '#c94a3a', 10);
  if ((v >>> 4) % 2) B.cyl(0.12, 0.12, 0.3, -0.3, 0, -0.32, '#c0c4c8', 12);
}

// The main station's second stage (5 x 1, track along x): longer platforms and
// canopies, the station hall over the line at one end, a footbridge at the other.
function station5(B, b) {
  for (const z of [-0.37, 0.37]) {
    B.box('plain', 4.9, 0.07, 0.22, 0, 0, z, '#cbc4b6');
    B.box('plain', 4.9, 0.005, 0.03, 0, 0.07, z - Math.sign(z) * 0.09, '#f0d34a');
    B.box('plain', 3.6, 0.03, 0.28, -0.45, 0.42, z, '#5f6b77');
    for (let k = 0; k < 5; k++) B.box('plain', 0.03, 0.35, 0.03, -2.1 + k * 0.9, 0.07, z, '#4b5560');
    for (let k = 0; k < 3; k++) B.box('plain', 0.18, 0.04, 0.05, -1.8 + k * 1.2, 0.08, z, '#8a6a48');   // benches
  }
  B.box('wall', 0.6, 0.34, 1.0, 2.1, 0.36, 0, '#b8664a', { cell: 0.2, floorH: 0.34 });       // hall over the line
  for (const z of [-0.42, 0.42]) B.box('plain', 0.6, 0.36, 0.12, 2.1, 0, z, '#a35a40');
  B.box('plain', 0.64, 0.04, 1.04, 2.1, 0.7, 0, '#4b5560');
  B.box('wall', 0.2, 0.5, 0.2, 2.1, 0.74, 0, '#b8664a', { cell: 0.2, floorH: 0.5 });           // clock tower
  B.pyramid(0.16, 0.2, 2.1, 1.24, 0, '#4b5560');
  B.cyl(0.05, 0.05, 0.01, 2.1, 1.05, 0.105, '#fafafa', 12);
  for (const z of [-0.4, 0.4]) B.box('plain', 0.12, 0.42, 0.12, -2.3, 0, z, '#8c939a');          // footbridge
  B.box('plain', 0.14, 0.05, 0.92, -2.3, 0.42, 0, '#8c939a');
}

// The main station's last stage (7 x 3, track along x in the middle row): an arched
// glass train hall over the platforms, the station building with its clock tower on
// the street side (+z), a car park and a bus bay at the back.
function bigStation(B, b) {
  const v = b.v, brick = pick(['#b8664a', '#c9b79a', '#a8705a'], v);
  B.box('plain', 7, 0.01, 3, 0, 0, 0, '#bdb7ab');
  for (const z of [-0.37, 0.37]) {                                                    // platforms
    B.box('plain', 6.7, 0.07, 0.22, 0, 0, z, '#cbc4b6');
    B.box('plain', 6.7, 0.005, 0.03, 0, 0.07, z - Math.sign(z) * 0.09, '#f0d34a');
  }
  // The hall: a half-cylinder of glass on ribs, from end to end of the platforms.
  const R = 0.66, y0 = 0.4, hall = new THREE.CylinderGeometry(R, R, 6.6, 16, 1, true, -Math.PI / 2, Math.PI);
  hall.rotateZ(Math.PI / 2);
  B.add('glass', hall, '#bcd6ea', 0, y0, 0);
  for (let k = 0; k <= 11; k++) {
    const x = -3.3 + k * 0.6;
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI, a2 = ((i + 1) / 8) * Math.PI;
      B.beam(x, y0 + Math.sin(a1) * R, Math.cos(a1) * R, x, y0 + Math.sin(a2) * R, Math.cos(a2) * R, 0.02, '#5d6b78', 4);
    }
    for (const s of [-1, 1]) B.box('plain', 0.04, y0, 0.04, x, 0, s * R, '#5d6b78');
  }
  // Station building along the street, a taller entrance hall in the middle.
  B.box('wall', 5.2, 0.6, 0.62, -0.4, 0, 1.05, brick, { cell: 0.2, floorH: 0.3 });
  B.box('plain', 5.24, 0.04, 0.66, -0.4, 0.6, 1.05, '#4b5560');
  B.box('wall', 1.2, 0.95, 0.7, -0.4, 0, 1.05, brick, { cell: 0.22, floorH: 0.95 / 2 });
  B.gable(1.24, 0.3, 0.74, -0.4, 0.95, 1.05, '#4b5560');
  B.add('glass', new THREE.CircleGeometry(0.28, 16, 0, Math.PI), '#bcd6ea', -0.4, 0.62, 1.405); // arched window over the doors
  B.box('plain', 0.6, 0.36, 0.01, -0.4, 0, 1.405, '#3a2a20');
  B.box('wall', 0.4, 1.7, 0.4, 2.6, 0, 1.05, brick, { cell: 0.2, floorH: 0.34 });         // clock tower
  B.pyramid(0.32, 0.4, 2.6, 1.7, 1.05, '#4b5560');
  for (const [dx, dz, r] of [[0, 0.205, 0], [0.205, 0, Math.PI / 2]]) B.add('plain', new THREE.CircleGeometry(0.11, 14), '#fafafa', 2.6 + dx, 1.4, 1.05 + dz, r);
  // At the back: a car park and a bus bay with a shelter.
  carPark(B, -1.2, -1.05, 3.8, 0.8, v);
  B.box('plain', 2.0, 0.012, 0.8, 2.3, 0, -1.05, '#5a5f66');
  B.box('plain', 1.4, 0.03, 0.2, 2.3, 0.32, -1.32, '#5f6b77');
  for (const x of [1.7, 2.9]) B.box('plain', 0.03, 0.32, 0.03, x, 0, -1.32, '#4b5560');
  for (const x of [1.9, 2.75]) bus(B, x, -0.95, pick(['#2f6db5', '#d9302a', '#2e8b57'], v, 5), Math.PI / 2);
}

// Railway station on the track (3 x 1 tiles, track along x): two platforms with
// canopies, a footbridge hall over the line, and often a train waiting.
function station(B, b) {
  if (layout(b).area >= 21) return bigStation(B, b);
  if (layout(b).long === 5) return station5(B, b);
  for (const z of [-0.37, 0.37]) {
    B.box('plain', 2.9, 0.07, 0.22, 0, 0, z, '#cbc4b6');
    B.box('plain', 2.9, 0.005, 0.03, 0, 0.07, z - Math.sign(z) * 0.09, '#f0d34a');
    B.box('plain', 2.2, 0.03, 0.28, -0.3, 0.42, z, '#5f6b77');
    for (const x of [-1.2, -0.3, 0.6]) B.box('plain', 0.03, 0.35, 0.03, x, 0.07, z, '#4b5560');
  }
  B.box('wall', 0.5, 0.3, 1.0, 1.15, 0.36, 0, '#b8664a', { cell: 0.2, floorH: 0.3 });
  for (const z of [-0.42, 0.42]) B.box('plain', 0.5, 0.36, 0.12, 1.15, 0, z, '#a35a40');
  B.box('plain', 0.54, 0.04, 1.04, 1.15, 0.66, 0, '#4b5560');
  B.box('wall', 0.18, 0.4, 0.18, 1.15, 0.7, 0, '#b8664a', { cell: 0.18, floorH: 0.4 });
  B.pyramid(0.15, 0.18, 1.15, 1.1, 0, '#4b5560');
  B.cyl(0.05, 0.05, 0.01, 1.15, 0.92, 0.095, '#fafafa', 12);
  if (b.v % 3) {
    const cols = [['#d8433a', '#f1ead8'], ['#2f6db5', '#e9eef4'], ['#2e8b57', '#f3efe2']][b.v % 3];
    for (let i = 0; i < 3; i++) {
      const x = -1.1 + i * 0.66;
      B.box('plain', 0.62, 0.2, 0.2, x, 0.07, 0, i === 0 ? cols[0] : cols[1]);
      B.box('plain', 0.62, 0.04, 0.205, x, 0.17, 0, '#3c4650');
      B.box('plain', 0.6, 0.03, 0.17, x, 0.27, 0, '#8a939b');
    }
  }
}

// Central park (7 x 7): crossing paths, a pond at the back right, a bandstand at the
// front left and a fountain in the middle. Trees come from the park's ground.
function centralpark(B, b) {
  B.box('plain', 7, 0.012, 0.36, 0, 0, 0, '#e4d6b0');
  B.box('plain', 0.36, 0.012, 7, 0, 0, 0, '#e4d6b0');
  B.cyl(2.2, 2.2, 0.012, 0, 0, 0, '#e4d6b0', 32);
  B.cyl(1.9, 1.9, 0.016, 0, 0, 0, '#7cc35a', 32);
  B.box('plain', 7, 0.016, 0.36, 0, 0, 0, '#e4d6b0');
  B.box('plain', 0.36, 0.016, 7, 0, 0, 0, '#e4d6b0');
  B.cyl(0.55, 0.6, 0.1, 0, 0, 0, '#bdb5a6', 20);                                // fountain
  B.cyl(0.5, 0.5, 0.02, 0, 0.09, 0, '#5aa6d6', 20);
  B.cyl(0.06, 0.08, 0.36, 0, 0.1, 0, '#cfc8ba', 8);
  B.cyl(0.2, 0.06, 0.05, 0, 0.42, 0, '#cfc8ba', 12);
  B.cyl(1.25, 1.3, 0.03, 2, 0, -2, '#c9b98f', 24);                              // pond
  B.cyl(1.15, 1.15, 0.04, 2, 0, -2, '#4f9fd0', 24);
  B.box('plain', 0.9, 0.03, 0.14, 1.6, 0.06, -1.3, '#9b7b5a', { rot: 0.6 });   // jetty
  B.cyl(0.55, 0.6, 0.08, -2.5, 0, 2.5, '#d8cfbe', 6);                            // bandstand
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.cyl(0.02, 0.02, 0.4, -2.5 + Math.cos(a) * 0.45, 0.08, 2.5 + Math.sin(a) * 0.45, '#f6f2ea', 6);
  }
  B.pyramid(0.62, 0.28, -2.5, 0.48, 2.5, '#3f7a5a', 6);
  for (const [x, z, r] of [[0.4, 1.4, 0], [-0.4, -1.6, 0], [1.4, 0.4, Math.PI / 2], [-1.6, -0.4, Math.PI / 2]]) {
    B.box('plain', 0.3, 0.06, 0.08, x, 0, z, '#7a5a40', { rot: r });          // benches
  }
  const v = b.v;
  // Flower beds on the fountain lawn (the back-right one would sit in the pond).
  for (const [x, z] of [[-1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) flowerBed(B, x, z, 0.3, v);
  // Lamps along the main paths.
  for (const d of [-2.9, -1.4, 1.4, 2.9]) {
    for (const [x, z] of [[d, 0.26], [0.26, d]]) {
      B.cyl(0.012, 0.016, 0.34, x, 0, z, '#3d4248', 6);
      B.sphere(0.035, x, 0.36, z, '#fff1b8');
    }
  }
  // Playground (front right corner).
  const px = 2.5, pz = 2.5;
  B.box('plain', 1.7, 0.016, 1.7, px, 0, pz, '#d79a6c');                          // soft floor
  for (const [x, z, w, d] of [[0, -0.87, 1.76, 0.03], [0, 0.87, 1.76, 0.03], [-0.87, 0, 0.03, 1.76], [0.87, 0, 0.03, 1.76]]) {
    B.box('plain', w, 0.1, d, px + x, 0, pz + z, '#e8e0cc');                       // low fence
  }
  B.box('plain', 0.5, 0.05, 0.5, px - 0.45, 0.016, pz + 0.45, '#8a6a48');          // sandbox
  B.box('plain', 0.44, 0.056, 0.44, px - 0.45, 0.016, pz + 0.45, '#ecd9a0');
  const tx = px - 0.45, tz = pz - 0.45;                                           // slide tower
  for (const dx of [-0.1, 0.1]) for (const dz of [-0.1, 0.1]) B.box('plain', 0.03, 0.42, 0.03, tx + dx, 0, tz + dz, '#dcdcdc');
  B.box('plain', 0.25, 0.03, 0.25, tx, 0.4, tz, pick(BRIGHT, v));
  B.pyramid(0.18, 0.14, tx, 0.62, tz, pick(BRIGHT, v, 3));
  B.beam(tx + 0.12, 0.41, tz, tx + 0.62, 0.03, tz, 0.05, pick(BRIGHT, v, 6));
  B.beam(tx - 0.12, 0, tz + 0.24, tx - 0.12, 0.4, tz + 0.1, 0.015, '#dcdcdc');     // ladder
  for (const x of [px + 0.15, px + 0.7]) B.beam(x, 0, pz - 0.6, x, 0.45, pz - 0.6, 0.016, '#4a6a8a'); // swings
  B.beam(px + 0.15, 0.45, pz - 0.6, px + 0.7, 0.45, pz - 0.6, 0.016, '#4a6a8a');
  for (const x of [px + 0.3, px + 0.55]) {
    B.beam(x, 0.45, pz - 0.6, x, 0.13, pz - 0.6, 0.005, '#cfcfcf');
    B.box('plain', 0.09, 0.015, 0.06, x, 0.12, pz - 0.6, '#2f2f2f');
  }
  B.cyl(0.22, 0.22, 0.04, px + 0.45, 0.03, pz + 0.4, pick(BRIGHT, v, 9), 12);       // roundabout
  B.cyl(0.02, 0.02, 0.18, px + 0.45, 0.07, pz + 0.4, '#dcdcdc', 6);
  B.beam(px + 0.45, 0.25, pz + 0.22, px + 0.45, 0.25, pz + 0.58, 0.012, '#dcdcdc');
  B.beam(px + 0.27, 0.25, pz + 0.4, px + 0.63, 0.25, pz + 0.4, 0.012, '#dcdcdc');
  B.box('plain', 0.06, 0.08, 0.06, px + 0.05, 0.016, pz + 0.05, '#555b62');          // seesaw
  B.beam(px - 0.2, 0.05, pz + 0.05, px + 0.3, 0.13, pz + 0.05, 0.02, pick(BRIGHT, v, 12));
  // Café with a terrace (back left corner).
  const cx = -2.5, cz = -2.5;
  B.box('plain', 1.7, 0.02, 1.7, cx, 0, cz, '#d8cfbe');                           // terrace
  B.box('wall', 0.7, 0.32, 0.5, cx - 0.35, 0.02, cz - 0.45, '#f1e2c4', { cell: 0.2, floorH: 0.32 });
  B.gable(0.78, 0.16, 0.58, cx - 0.35, 0.34, cz - 0.45, '#a8452f');
  B.box('plain', 0.72, 0.03, 0.18, cx - 0.35, 0.26, cz - 0.12, '#2e8b57');          // awning
  for (const [x, z] of [[0.35, -0.45], [0.35, 0.15], [-0.25, 0.35], [-0.65, 0.05], [0.45, 0.6]]) {
    const tx2 = cx + x, tz2 = cz + z;
    B.cyl(0.08, 0.08, 0.015, tx2, 0.16, tz2, '#f6f2ea', 10);                     // table
    B.cyl(0.012, 0.012, 0.16, tx2, 0.02, tz2, '#6b6f75', 5);
    for (const [ox, oz] of [[0.13, 0], [-0.13, 0]]) B.box('plain', 0.06, 0.1, 0.06, tx2 + ox, 0.02, tz2 + oz, '#7a5a40'); // chairs
    B.cyl(0.006, 0.006, 0.32, tx2, 0.02, tz2, '#dcdcdc', 4);                     // umbrella
    B.pyramid(0.2, 0.08, tx2, 0.32, tz2, pick(BRIGHT, v + Math.round(x * 10), 2), 8);
  }
}

// Big buildings on 2x2 (six kinds) or 3x3 tiles (five kinds).
const HOTEL_WALLS = ['#e9dcc6', '#d8c3a5', '#c9d3dc', '#e3c9b8', '#cfd8cc'];
function big(B, b) {
  const v = b.v, f = b.floors, H = f * FLOOR_H, s = b.w;
  const glass = pick(GLASS, v);
  if (s === 2) {
    const k = (v >>> 3) % 3;
    const type = b.comm ? ['office', 'round', 'lslab'][k] : ['hotel', 'pair', 'terraces'][k];
    if (type === 'hotel') {
      look(B, 'Hotel');
      const pod = 2 * FLOOR_H;
      B.box('glass', 1.9, pod, 1.9, 0, 0, 0, '#d7e6ee', { cell: 0.3 });
      B.box('plain', 1.94, 0.05, 1.94, 0, pod, 0, '#8d8a86');
      B.box('plain', 0.8, 0.04, 0.3, 0, FLOOR_H * 0.8, 1.05, pick(AWNINGS, v, 2));
      const wall = pick(HOTEL_WALLS, v);
      B.box('wall', 1.5, H - pod, 0.8, 0, pod + 0.05, -0.3, wall, { cell: 0.16 });
      B.box('plain', 1.52, 0.04, 0.03, 0, pod + 0.05 + (H - pod) * 0.5, 0.11, '#ffffff');
      B.box('plain', 1.55, 0.3, 0.85, 0, H + 0.05, -0.3, pick(AWNINGS, v, 5));  // crown with sign colours
      B.box('plain', 0.7, 0.02, 0.5, 0.3, pod + 0.05, 0.55, '#4fb6e0');         // pool deck
      B.box('plain', 0.8, 0.015, 0.6, 0.3, pod + 0.05, 0.55, '#e9e4da');
    } else if (type === 'office') {
      look(B, 'Office tower');
      const pod = 3 * FLOOR_H;
      B.box('glass', 1.9, pod, 1.9, 0, 0, 0, '#d7e3ea', { cell: 0.3 });
      B.box('plain', 1.94, 0.05, 1.94, 0, pod, 0, '#7a7d82');
      const s1 = pod + 0.05, s2 = s1 + (H - s1) * 0.75;
      B.box('glass', 1.5, s2 - s1, 1.5, 0, s1, 0, glass, { cell: 0.2 });
      B.box('glass', 1.15, H - s2, 1.15, 0, s2, 0, glass, { cell: 0.2 });
      B.box('plain', 1.18, 0.08, 1.18, 0, H, 0, '#6f7378');
      B.cyl(0.4, 0.4, 0.03, 0, H + 0.08, 0, '#5a6066', 16);                     // helipad
      B.box('plain', 0.3, 0.005, 0.05, 0, H + 0.11, 0, '#f4f4f4');
    } else if (type === 'round') {                                               // round office tower with a crown
      look(B, 'Round office tower');
      const pod = 2 * FLOOR_H;
      B.box('glass', 1.9, pod, 1.9, 0, 0, 0, '#d3e2ea', { cell: 0.3 });
      B.box('plain', 1.94, 0.05, 1.94, 0, pod, 0, '#7a7d82');
      B.drum('glass', 0.78, H - pod - 0.05, 0, pod + 0.05, 0, glass, { cell: 0.2 });
      for (let y = pod + 0.05 + 6 * FLOOR_H; y < H - 0.2; y += 6 * FLOOR_H) B.cyl(0.8, 0.8, 0.03, 0, y, 0, '#e8ecef', 24);
      B.cyl(0.82, 0.82, 0.06, 0, H, 0, '#6f7378', 24);
      for (let i = 0; i < 12; i++) {                                             // crown fins
        const a = (i / 12) * Math.PI * 2;
        B.box('plain', 0.04, 0.4, 0.12, Math.cos(a) * 0.72, H + 0.06, Math.sin(a) * 0.72, '#dfe4e8', { rot: -a });
      }
      spire(B, 0, H + 0.06, 0, 1.0);
    } else if (type === 'lslab') {                                               // L-shaped slabs around a glass atrium
      look(B, 'L-shaped slabs');
      const pod = 2 * FLOOR_H, h2 = Math.max(pod + 0.6, H * 0.72);
      B.box('glass', 1.9, pod, 1.9, 0, 0, 0, '#d7e3ea', { cell: 0.3 });
      B.box('plain', 1.94, 0.05, 1.94, 0, pod, 0, '#7a7d82');
      B.box('glass', 1.7, H - pod, 0.6, 0, pod + 0.05, -0.6, glass, { cell: 0.2 });
      B.box('glass', 0.6, h2 - pod, 1.1, -0.55, pod + 0.05, 0.25, pick(GLASS, v, 3), { cell: 0.2 });
      B.box('plain', 1.73, 0.08, 0.63, 0, H + 0.05, -0.6, '#6f7378');
      B.box('plain', 0.63, 0.08, 1.13, -0.55, h2 + 0.05, 0.25, '#6f7378');
      B.box('glass', 1.0, 0.5, 0.9, 0.4, pod + 0.05, 0.4, '#d6ecf5', { cell: 0.25 }); // atrium
      B.gable(1.04, 0.2, 0.94, 0.4, pod + 0.55, 0.4, '#a9c9d8');
    } else if (type === 'pair') {                                                // two apartment towers on a garden podium
      look(B, 'Twin apartment towers');
      const pod = 2 * FLOOR_H, h2 = Math.max(pod + 1, H * 0.78);
      B.box('wall', 1.9, pod, 1.9, 0, 0, 0, '#cfc6b6', { cell: 0.22 });
      B.box('plain', 1.92, 0.04, 1.92, 0, pod, 0, '#8fbf62');                    // roof garden
      for (const [x, z, hh, c] of [[-0.45, -0.45, H, pick(BLOCK_WALLS, v, 1)], [0.45, 0.45, h2, pick(BLOCK_WALLS, v, 4)]]) {
        B.box('wall', 0.8, hh - pod, 0.8, x, pod + 0.04, z, c, { cell: 0.17 });
        for (let y = pod + 0.04 + 2 * FLOOR_H; y < hh - 0.1; y += 2 * FLOOR_H) B.box('plain', 0.86, 0.02, 0.86, x, y, z, '#f1efe9');
        B.box('plain', 0.84, 0.06, 0.84, x, hh + 0.04, z, '#7d7a77');
      }
      for (const [x, z] of [[0.5, -0.55], [-0.55, 0.5]]) B.sphere(0.14, x, pod + 0.16, z, '#5f9a3a');
    } else {                                                                     // terraces stepping down to the front, roof gardens
      look(B, 'Terraces');
      const wall = pick(HOTEL_WALLS, v, 2);
      for (let i = 0; i < 4; i++) {
        const z = -0.95 + i * 0.45 + 0.225, h = H * (1 - i * 0.22);
        B.box('wall', 1.8, h, 0.45, 0, 0, z, wall, { cell: 0.17 });
        B.box('plain', 1.82, 0.04, 0.47, 0, h, z, i === 0 ? '#7d7a77' : '#8fbf62');
        if (i > 0) for (const x of [-0.6, 0.6]) B.sphere(0.1, x, h + 0.12, z, '#5f9a3a');
      }
    }
    return;
  }
  // 3 x 3: business centre on a plaza.
  const pod = 4 * FLOOR_H;
  B.box('glass', 2.7, pod, 2.2, 0, 0, -0.3, '#d3e2ea', { cell: 0.3 });
  B.box('plain', 2.74, 0.06, 2.24, 0, pod, -0.3, '#7a7d82');
  B.cyl(0.35, 0.38, 0.06, 0.6, 0, 1.15, '#bdb5a6', 16);                          // plaza fountain
  B.cyl(0.3, 0.3, 0.02, 0.6, 0.05, 1.15, '#5aa6d6', 16);
  const type = (v >>> 4) % 5;
  if (type === 0) {                                                             // twin towers + skybridge
    look(B, 'Twin towers with a skybridge');
    const h2 = H * 0.86;
    for (const [x, hh] of [[-0.7, H], [0.7, h2]]) {
      B.box('glass', 0.95, hh - pod, 0.95, x, pod + 0.06, -0.4, glass, { cell: 0.18 });
      B.box('plain', 0.98, 0.1, 0.98, x, hh + 0.06, -0.4, '#6f7378');
      B.pyramid(0.4, 0.7, x, hh + 0.16, -0.4, '#8d949b');
      spire(B, x, hh + 0.8, -0.4);
    }
    B.box('plain', 0.5, 0.2, 0.3, 0, H * 0.55, -0.4, '#5d6f80');
  } else if (type === 1) {                                                      // stepped mega tower
    look(B, 'Stepped mega tower');
    const t1 = pod + (H - pod) * 0.45, t2 = pod + (H - pod) * 0.78;
    B.box('glass', 1.9, t1 - pod, 1.7, 0, pod + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('glass', 1.45, t2 - t1, 1.3, 0, t1 + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('glass', 1.0, H - t2, 0.9, 0, t2 + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('plain', 1.03, 0.1, 0.93, 0, H + 0.06, -0.4, '#6f7378');
    B.cyl(0.03, 0.06, 2.2, 0, H + 0.16, -0.4, '#c9ced4', 8);
  } else if (type === 2) {                                                      // three towers of different heights
    look(B, 'Three towers');
    for (const [x, z, k] of [[-0.75, -0.8, 1], [0.75, -0.8, 0.8], [0, 0.25, 0.62]]) {
      const hh = pod + (H - pod) * k;
      B.box('glass', 0.85, hh - pod, 0.85, x, pod + 0.06, z, pick(GLASS, v, Math.round(k * 10)), { cell: 0.18 });
      B.box('plain', 0.88, 0.08, 0.88, x, hh + 0.06, z, '#6f7378');
      B.box('plain', 0.4, 0.2, 0.4, x, hh + 0.14, z, '#8d9196');
    }
    spire(B, -0.75, H + 0.34, -0.8);
  } else if (type === 3) {                                                      // round mega tower with a tapering crown
    look(B, 'Round mega tower');
    const r = 0.95, top = H - 1.2;
    B.drum('glass', r, top - pod, 0, pod + 0.06, -0.4, glass, { cell: 0.2 });
    for (let y = pod + 0.06 + 8 * FLOOR_H; y < top; y += 8 * FLOOR_H) B.cyl(r + 0.03, r + 0.03, 0.05, 0, y, -0.4, '#e8ecef', 28);
    B.drum('glass', r * 0.7, 0.6, 0, top + 0.06, -0.4, glass, { cell: 0.2 });
    B.drum('glass', r * 0.45, 0.6, 0, top + 0.66, -0.4, glass, { cell: 0.2 });
    B.cyl(r * 0.47, r * 0.47, 0.05, 0, H + 0.06, -0.4, '#6f7378', 18);
    B.cyl(0.03, 0.06, 1.8, 0, H + 0.11, -0.4, '#c9ced4', 8);
  } else {                                                                      // gate: two slabs joined at the top
    look(B, 'Gate');
    const leg = 0.75, gap = 0.5, topH = 4 * FLOOR_H;
    for (const x of [-(gap / 2 + leg / 2), gap / 2 + leg / 2]) {
      B.box('glass', leg, H - pod - topH, 1.4, x, pod + 0.06, -0.4, glass, { cell: 0.2 });
    }
    B.box('glass', 2 * leg + gap, topH, 1.4, 0, H - topH + 0.06, -0.4, pick(GLASS, v, 2), { cell: 0.2 });
    B.box('plain', 2 * leg + gap + 0.04, 0.1, 1.44, 0, H + 0.06, -0.4, '#6f7378');
    for (const x of [-0.6, 0, 0.6]) B.box('plain', 0.2, 0.2, 0.2, x, H + 0.16, -0.4, '#8d9196');
  }
}

function hospital(B, b) {
  const H = 6 * FLOOR_H, v = b ? b.v : 1;
  B.box('wall', 1.3, H, 0.9, 0, 0, -0.2, '#f4f6f7', { cell: 0.2 });
  B.box('wall', 0.6, 3 * FLOOR_H, 0.7, -0.55, 0, 0.45, '#e6eef2', { cell: 0.2 });
  B.box('plain', 1.34, 0.06, 0.94, 0, H, -0.2, '#9aa3a8');
  B.box('plain', 0.36, 0.02, 0.1, 0.2, H + 0.06, -0.2, '#e03b3b');
  B.box('plain', 0.1, 0.02, 0.36, 0.2, H + 0.06, -0.2, '#e03b3b');
  B.cyl(0.4, 0.4, 0.015, 0.4, 0, 0.55, '#59636b', 16);
  B.box('plain', 0.3, 0.02, 0.05, 0.4, 0.015, 0.55, '#f5f5f5');
  B.box('plain', 0.4, 0.05, 0.25, 0.1, FLOOR_H, 0.37, '#d0d6da');
  // Ambulance bay beside the main block: two or three ambulances, one leaving.
  B.box('plain', 0.3, 0.012, 1.0, 0.83, 0, -0.4, '#5a5f66');
  for (const z of [-0.75, -0.45]) B.box('plain', 0.3, 0.004, 0.012, 0.83, 0.012, z - 0.15, '#f2f2ee');
  const amb = (x, z, rot) => van(B, x, z, '#f4f4f4', rot, 0.012, { stripe: '#e03b3b', beacon: '#3f7df0' });
  amb(0.83, -0.75, 0); amb(0.83, -0.45, 0);
  if (mix(v + 31) % 2) amb(0.83, -0.08, 0);
}

function stadium(B, b) {
  crowd(B, 22, b ? b.v : 1, 0, 0, 1.3, 0.75, 0.03, (k) => (k % 2 ? '#d9302a' : '#2f6db5'));   // two teams
  B.box('plain', 1.9, 0.02, 1.3, 0, 0, 0, '#c4543f');            // track
  B.box('plain', 1.5, 0.03, 0.9, 0, 0, 0, '#4fa24a');            // pitch
  B.box('plain', 0.02, 0.035, 0.9, 0, 0, 0, '#f4f4f4');
  B.box('plain', 1.5, 0.035, 0.02, 0, 0, 0.44, '#f4f4f4');
  B.box('plain', 1.5, 0.035, 0.02, 0, 0, -0.44, '#f4f4f4');
  const stand = '#cfd4da', roof = '#9aa6b2', v = b ? b.v : 1;
  for (let t = 0; t < 3; t++) {                                                    // stands in three steps, with the fans
    const h = 0.17 + t * 0.165, o = t * 0.15, col = t % 2 ? '#bfc5cc' : stand;
    for (const s of [-1, 1]) {
      B.box('plain', 2.5, h, 0.15, 0, 0, s * (0.85 + o), col);
      B.box('plain', 0.15, h, 1.55, s * (1.0 + o), 0, 0, col);
      for (let k = 0; k < 22; k++) if (mix(v + k * 3 + t * 71 + (s > 0 ? 7 : 0)) % 4) seated(B, -1.05 + k * 0.1, s * (0.85 + o), v + k * 5 + t, h);
      for (let k = 0; k < 14; k++) if (mix(v + k * 3 + t * 71 + (s > 0 ? 9 : 2) + 500) % 4) placed(B, s * (1.0 + o), -0.65 + k * 0.1, Math.PI / 2, () => seated(B, 0, 0, v + k * 9 + t, h));
    }
  }
  B.box('plain', 2.6, 0.05, 0.5, 0, 0.62, -1.0, roof);
  for (const [x, z] of [[1.25, 1.1], [-1.25, 1.1], [1.25, -1.1], [-1.25, -1.1]]) {
    B.cyl(0.03, 0.04, 1.1, x, 0, z, '#8c939a', 6);
    B.box('plain', 0.2, 0.12, 0.05, x, 1.1, z, '#fff7c2');
  }
}

// Fans seated on the four tiers of the stadium bowl (sc: the bowl's scale).
function bowlFans(B, v, sc) {
  for (let k = 0; k < 4; k++) {
    const rx = (1.5 + k * 0.18) * sc, rz = (0.8 + k * 0.18) * sc, h = (0.1 + k * 0.12) * sc, n = Math.round(88 * sc);
    for (let i = 0; i < n; i++) {
      if (mix(v + i * 8 + k) % 4 === 0) continue;
      const a = ((i + 0.5) / n) * Math.PI * 2;
      placed(B, Math.cos(a) * rx, Math.sin(a) * rz, Math.atan2(-Math.cos(a) * rx, -Math.sin(a) * rz), () => seated(B, 0, 0, v + i * 13 + k, h)); // facing the pitch
    }
  }
}

// Athletics stadium on 7x3 tiles: an eight-lane running track round a grass
// infield with the field events (shot put, high jump, pole vault, javelin), a
// long jump pit and a steeplechase water jump, a covered grandstand full of fans
// on the street side (+z), the finish line and clock, floodlights and athletes.
function athletics(B, b) {
  const v = b.v, red = '#c4543f', line = '#f4f4f4', grass = '#5fae47', CX = 1.75, R0 = 0.66, R1 = 0.98, lanes = 8;
  B.box('plain', 7, 0.008, 3, 0, 0, 0, '#d8d1c3');
  // The track: two straights and two bends.
  for (const s of [-1, 1]) B.box('plain', CX * 2, 0.016, R1 - R0, 0, 0, s * (R0 + R1) / 2, red);
  for (const s of [-1, 1]) for (let i = 0; i < 20; i++) {
    const a1 = -Math.PI / 2 + (i / 20) * Math.PI, a2 = -Math.PI / 2 + ((i + 1) / 20) * Math.PI, am = (a1 + a2) / 2, rm = (R0 + R1) / 2;
    B.box('plain', rm * (a2 - a1) + 0.02, 0.016, R1 - R0, s * (CX + Math.cos(am) * rm), 0, Math.sin(am) * rm, red, { rot: s > 0 ? -am + Math.PI / 2 : am + Math.PI / 2 });
  }
  for (let l = 0; l <= lanes; l++) {                                               // lane lines
    const r = R0 + (l / lanes) * (R1 - R0);
    for (const s of [-1, 1]) B.box('plain', CX * 2, 0.004, 0.008, 0, 0.016, s * r, line);
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) {
      const a1 = -Math.PI / 2 + (i / 20) * Math.PI, a2 = -Math.PI / 2 + ((i + 1) / 20) * Math.PI;
      B.beam(s * (CX + Math.cos(a1) * r), 0.019, Math.sin(a1) * r, s * (CX + Math.cos(a2) * r), 0.019, Math.sin(a2) * r, 0.003, line, 4);
    }
  }
  B.box('plain', 0.02, 0.005, R1 - R0, CX - 0.05, 0.016, (R0 + R1) / 2, line);        // finish line
  // Infield grass with the field events.
  B.box('plain', CX * 2, 0.014, R0 * 2, 0, 0, 0, grass);
  for (const s of [-1, 1]) B.cyl(R0, R0, 0.014, s * CX, 0, 0, grass, 24);
  for (let k = 0; k < 6; k++) B.box('plain', 0.3, 0.015, R0 * 2 - 0.02, -1.5 + k * 0.6, 0, 0, '#68b54f'); // mowing stripes
  B.cyl(0.07, 0.07, 0.018, -2.0, 0, 0, '#bdb5a6', 14);                               // shot put circle and sector
  for (const s of [-1, 1]) B.beam(-2.0, 0.018, 0, -1.4, 0.018, s * 0.22, 0.004, line, 4);
  B.box('plain', 0.22, 0.04, 0.16, 2.0, 0.014, 0, '#2f6db5');                       // high jump mat, uprights and bar
  for (const s of [-1, 1]) B.box('plain', 0.012, 0.12, 0.012, 2.0 + 0.1, 0.014, s * 0.09, '#e8e8e8');
  B.box('plain', 0.012, 0.006, 0.19, 2.1, 0.12, 0, '#f2c43d');
  B.box('plain', 1.2, 0.017, 0.05, -0.3, 0, -0.35, '#c4543f');                      // pole vault runway, box and mat
  B.box('plain', 0.2, 0.05, 0.22, 0.4, 0.014, -0.35, '#2f6db5');
  for (const s of [-1, 1]) B.box('plain', 0.012, 0.2, 0.012, 0.32, 0.014, -0.35 + s * 0.12, '#e8e8e8');
  B.box('plain', 0.012, 0.006, 0.25, 0.32, 0.19, -0.35, '#f2c43d');
  B.box('plain', 1.3, 0.017, 0.04, 0.1, 0, 0.3, '#c4543f');                         // javelin runway
  for (const [x, z, r] of [[0.9, 0.36, 0.3], [1.1, 0.2, -0.2]]) B.beam(x, 0.03, z, x + Math.cos(r) * 0.14, 0.06, z + Math.sin(r) * 0.14, 0.004, '#d9d9d9', 4); // javelins in flight
  // Long jump runway and sand pit behind the back straight; the steeplechase water jump at the back bend.
  B.box('plain', 1.6, 0.016, 0.07, -0.6, 0, -1.15, red);
  B.box('plain', 0.45, 0.02, 0.2, 0.5, 0, -1.15, '#e3cf9c');
  B.box('plain', 0.02, 0.022, 0.07, 0.24, 0, -1.15, line);
  B.box('plain', 0.25, 0.02, 0.12, -CX - 0.2, 0, -R1 - 0.1, '#4f9fd0');
  B.box('plain', 0.03, 0.06, 0.14, -CX - 0.06, 0.02, -R1 - 0.1, '#f4f4f4');
  // Hurdles across the lanes of the back straight.
  for (let k = 0; k < 4; k++) for (let l = 0; l < lanes; l++) {
    const x = -1.2 + k * 0.5, z = -(R0 + (l + 0.5) / lanes * (R1 - R0));
    B.box('plain', 0.008, 0.035, 0.03, x, 0.016, z, '#f4f4f4');
    B.box('plain', 0.01, 0.01, 0.034, x, 0.05, z, k % 2 ? '#1b1b1b' : '#f4f4f4');
  }
  // Athletes: sprinters on the home straight, hurdlers, field athletes.
  for (let l = 0; l < lanes; l++) person(B, 0.6 + (mix(v + l) % 30) / 100, R0 + (l + 0.5) / lanes * (R1 - R0), v + l * 11, 0.016, pick(BRIGHT, v + l, 2));
  for (let k = 0; k < 4; k++) person(B, -1.05 + k * 0.5, -(R0 + (k * 2 + 0.5) / lanes * (R1 - R0)), v + k * 17, 0.016, pick(BRIGHT, v + k, 4));
  for (const [x, z] of [[-1.95, 0.05], [1.85, 0.04], [-0.8, -0.35], [-0.5, 0.3], [-1.1, -1.15]]) person(B, x, z, v + x * 91 + z * 7, 0.016, pick(BRIGHT, v + x * 9, 3));
  // Grandstand on the street side: three tiers of fans under a cantilevered roof, a gate in the middle.
  for (let t = 0; t < 3; t++) {
    const z = R1 + 0.12 + t * 0.12, h = 0.08 + t * 0.09;
    for (const s of [-1, 1]) {
      B.box('plain', 1.7, h, 0.12, s * 1.05, 0, z, t % 2 ? '#d5d9de' : pick(['#2f6db5', '#c22f2f', '#2e8b57'], v));
      for (let k = 0; k < 17; k++) if (mix(v + k * 5 + t * 3 + (s > 0 ? 99 : 0)) % 4) seated(B, s * 1.05 - 0.8 + k * 0.1, z, v + k * 7 + t, h);
    }
  }
  B.box('plain', 4.4, 0.03, 0.5, 0, 0.62, R1 + 0.27, '#e8ecef');                     // roof
  for (const x of [-2.1, -1.2, 1.2, 2.1]) B.cyl(0.018, 0.022, 0.62, x, 0, R1 + 0.48, '#9aa3ab', 6);
  B.box('plain', 0.3, 0.4, 0.3, 0, 0, R1 + 0.3, '#e8e6e1');                          // gate block with a clock
  B.box('plain', 0.22, 0.08, 0.01, 0, 0.3, R1 + 0.15, '#1b1b1b');
  B.box('plain', 0.16, 0.035, 0.012, 0, 0.32, R1 + 0.15, '#ff5a3c');
  // Scoreboard at the far end and floodlights at the corners.
  B.box('plain', 0.05, 0.3, 0.7, -3.25, 0.2, 0, '#1b2128');
  B.box('plain', 0.052, 0.24, 0.62, -3.23, 0.23, 0, '#3a78c2');
  for (const s of [-1, 1]) B.box('plain', 0.03, 0.2, 0.03, -3.25, 0, s * 0.3, '#8c939a');
  for (const [x, z] of [[-3.1, -1.3], [3.1, -1.3], [-3.1, 1.3], [3.1, 1.3]]) {
    B.cyl(0.025, 0.035, 1.2, x, 0, z, '#8c939a', 6);
    B.box('plain', 0.22, 0.13, 0.04, x, 1.18, z, '#fff7c2', { rot: Math.atan2(x, z) });
  }
  for (const [x, z] of [[-3.2, 0.9], [3.2, 0.9], [-3.2, -0.6], [3.2, -0.6], [2.9, 0]]) { B.cyl(0.025, 0.03, 0.14, x, 0, z, '#7a5634', 5); B.sphere(0.14, x, 0.26, z, '#5a9a44'); }
}

// Grand stadium on 7x3 tiles: an oval bowl with four tiers of stands, a ring
// roof, a striped pitch in a running track, floodlights, a big screen and
// gates on the street side (+z); a plaza at one end and parking at the other.
function bigstadium(B, b) {
  if (layout(b).size === '7x7' && !b.bowlOnly) return grandStadium(B, b);
  const v = b.v;
  const ring = (rx, rz, n, fn) => {
    for (let i = 0; i < n; i++) {
      const a1 = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
      const x1 = Math.cos(a1) * rx, z1 = Math.sin(a1) * rz, x2 = Math.cos(a2) * rx, z2 = Math.sin(a2) * rz;
      fn((x1 + x2) / 2, (z1 + z2) / 2, Math.hypot(x2 - x1, z2 - z1) + 0.02, Math.atan2(-(z2 - z1), x2 - x1), i);
    }
  };
  B.box('plain', 3.0, 0.014, 1.6, 0, 0, 0, '#b8573f');                            // floor of the bowl
  ring(1.38, 0.66, 40, (x, z, len, rot) => B.box('plain', len, 0.016, 0.12, x, 0, z, '#c4543f', { rot })); // track
  B.box('plain', 1.8, 0.02, 0.9, 0, 0, 0, '#4fa24a');                             // pitch, mown in stripes
  for (let k = 0; k < 6; k++) B.box('plain', 0.15, 0.022, 0.9, -0.75 + k * 0.3, 0, 0, '#5bb055');
  B.box('plain', 0.015, 0.026, 0.9, 0, 0, 0, '#f4f4f4');
  for (const s of [-1, 1]) {
    B.box('plain', 1.8, 0.026, 0.015, 0, 0, s * 0.44, '#f4f4f4');
    B.box('plain', 0.015, 0.026, 0.9, s * 0.89, 0, 0, '#f4f4f4');
    B.box('plain', 0.2, 0.026, 0.015, s * 0.8, 0, 0.17, '#f4f4f4');
    B.box('plain', 0.2, 0.026, 0.015, s * 0.8, 0, -0.17, '#f4f4f4');
    B.box('plain', 0.015, 0.026, 0.35, s * 0.7, 0, 0, '#f4f4f4');
    B.box('plain', 0.03, 0.08, 0.16, s * 0.91, 0, 0, '#f4f4f4');                  // goals
  }
  if (!b.bowlOnly) crowd(B, 22, v, 0, 0, 1.6, 0.8, 0.026, (k) => (k % 2 ? '#d9302a' : '#f2f2ee'));
  B.cyl(0.12, 0.12, 0.024, 0, 0, 0, '#f4f4f4', 16);
  B.cyl(0.11, 0.11, 0.026, 0, 0, 0, '#4fa24a', 16);
  // Four tiers of stands, each higher than the one inside it, with the crowd.
  const seat = pick(['#c22f2f', '#2f6db5', '#2e8b57', '#e0a52a'], v);
  for (let k = 0; k < 4; k++) {
    const rx = 1.5 + k * 0.18, rz = 0.8 + k * 0.18, h = 0.1 + k * 0.12;
    ring(rx, rz, 44, (x, z, len, rot, i) => {
      B.box('plain', len, h, 0.2, x, 0, z, k % 2 ? '#d5d9de' : seat, { rot });
    });
  }
  if (!b.bowlOnly) bowlFans(B, v, 1);
  // Outer facade with gates on the street side, and the ring roof over the top tiers.
  ring(2.16, 1.46, 48, (x, z, len, rot, i) => {
    B.box('plain', len, 0.66, 0.04, x, 0, z, '#e8e6e1', { rot });
    if (z > 1.2 && i % 4 === 0) B.box('plain', 0.14, 0.24, 0.045, x, 0, z + 0.005, '#2b3440', { rot });
  });
  ring(1.94, 1.24, 48, (x, z, len, rot) => B.box('plain', len, 0.03, 0.48, x, 0.72, z, '#f4f6f8', { rot }));
  ring(2.16, 1.46, 48, (x, z, len, rot, i) => { if (i % 3 === 0) B.beam(x, 0.66, z, x * 0.82, 0.74, z * 0.78, 0.012, '#9aa3ab'); });
  // Floodlights and the big screen.
  for (const [x, z] of [[-1.75, -1.25], [1.75, -1.25], [-1.75, 1.25], [1.75, 1.25]]) {
    B.cyl(0.03, 0.045, 1.5, x, 0, z, '#8c939a', 6);
    B.box('plain', 0.26, 0.16, 0.05, x, 1.48, z, '#fff7c2', { rot: Math.atan2(x, z) });
  }
  B.box('plain', 0.05, 0.3, 0.6, -2.0, 0.66, 0, '#1b2128');
  B.box('plain', 0.052, 0.24, 0.52, -1.98, 0.69, 0, '#3a78c2');
  if (b.bowlOnly) return;
  // Plaza with a statue and flags at the left end.
  B.box('plain', 1.25, 0.014, 2.8, -2.85, 0, 0, '#d8d1c3');
  B.box('plain', 0.22, 0.2, 0.22, -2.95, 0, 0, '#bdb5a6');
  B.cyl(0.03, 0.05, 0.24, -2.95, 0.2, 0, '#8a7a5a', 6);
  B.sphere(0.05, -2.95, 0.48, 0, '#8a7a5a');
  for (let k = 0; k < 5; k++) {
    const z = -1.0 + k * 0.5;
    B.cyl(0.01, 0.01, 0.55, -3.35, 0, z, '#9aa3ab', 4);
    B.box('plain', 0.005, 0.08, 0.13, -3.35, 0.45, z + 0.07, pick(BRIGHT, v + k, 3));
  }
  // Parking at the right end.
  carPark(B, 2.85, -0.7, 1.2, 1.2, v);
  carPark(B, 2.85, 0.7, 1.2, 1.2, v + 5);
}

// Grand stadium on 7x7 tiles: the bowl drawn half as big again, a fan plaza
// with a statue and flags in front (+z) and parking behind.
function grandStadium(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#d8d1c3');
  B.sc = 1.45;
  bigstadium(B, { ...b, bowlOnly: true });
  B.sc = 1;
  crowd(B, 22, v, 0, 0, 1.6 * 1.45, 0.8 * 1.45, 0.026 * 1.45, (k) => (k % 2 ? '#d9302a' : '#f2f2ee')); // players, standard size
  bowlFans(B, v, 1.45);                                                               // fans in the stands, standard size
  crowd(B, 16, v + 9, 0, 3.0, 5.5, 0.6);                                              // fans on the plaza
  B.box('plain', 0.22, 0.24, 0.22, 0, 0, 2.95, '#bdb5a6');                          // statue
  B.cyl(0.035, 0.06, 0.28, 0, 0.24, 2.95, '#8a7a5a', 6);
  B.sphere(0.06, 0, 0.58, 2.95, '#8a7a5a');
  for (let k = 0; k < 9; k++) {
    const x = -3.0 + k * 0.75;
    B.cyl(0.01, 0.01, 0.6, x, 0, 3.35, '#9aa3ab', 4);
    B.box('plain', 0.14, 0.09, 0.005, x + 0.07, 0.5, 3.35, pick(BRIGHT, v + k, 3));
  }
  for (const s of [-1, 1]) {                                                        // ticket booths
    B.box('plain', 0.3, 0.22, 0.2, s * 1.2, 0, 3.0, '#f2ede2');
    B.box('plain', 0.34, 0.04, 0.24, s * 1.2, 0.22, 3.0, pick(BRIGHT, v, 5));
  }
  carPark(B, -1.8, -3.0, 3.0, 0.8, v);
  carPark(B, 1.8, -3.0, 3.0, 0.8, v + 4);
  for (const [x, z] of [[-3.2, 2.6], [3.2, 2.6], [-3.2, -2.3], [3.2, -2.3]]) { B.cyl(0.025, 0.03, 0.16, x, 0, z, '#7a5634', 5); B.sphere(0.17, x, 0.3, z, '#5a9a44'); }
}

function tvtower(B) {
  B.box('plain', 0.6, 0.2, 0.6, 0, 0, 0, '#b7bcc2');
  B.cyl(0.07, 0.14, 6.5, 0, 0.2, 0, '#e8e6e1', 10);
  B.cyl(0.3, 0.24, 0.3, 0, 5.2, 0, '#d55a3a', 14);
  B.cyl(0.24, 0.3, 0.12, 0, 5.5, 0, '#9fb8cc', 14);
  B.sphere(0.16, 0, 6.0, 0, '#e8e6e1');
  B.cyl(0.02, 0.04, 1.6, 0, 6.7, 0, '#d55a3a', 6);
}


// ------------------------------------------------------------- civic & industry



// Seven-segment digits on a wall facing +z: `y` is their bottom, `z` the wall face.
const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
function digits(B, str, x, y, z, hgt, color) {
  const w = hgt * 0.55, t = hgt * 0.17, gap = hgt * 0.3, half = hgt / 2;
  const total = str.length * w + (str.length - 1) * gap;
  [...str].forEach((ch, i) => {
    const cx = x - total / 2 + w / 2 + i * (w + gap);
    for (const s of SEGMENTS[+ch]) {
      const across = s === 'a' || s === 'd' || s === 'g';
      const sx = across ? cx : cx + (s === 'b' || s === 'c' ? 1 : -1) * (w - t) / 2;
      const sy = s === 'a' ? y + hgt - t : s === 'd' ? y : s === 'g' ? y + half - t / 2
        : (s === 'b' || s === 'f' ? y + half : y);
      B.box('plain', across ? w : t, across ? t : half, 0.012, sx, sy, z + 0.006, color);
    }
  });
}

// Fire station on 2x1 tiles: three engine bays, an office wing, a hose tower, "193".
function firestation(B, b) {
  if (layout(b).size === '2x2') return fireHQ(B, b);
  const red = '#b9473a', dark = '#7c3028', fz = 0.27;
  B.box('plain', 1.8, 0.012, 0.36, -0.1, 0, 0.32, '#c9c4ba');                     // apron, to the lot edge
  B.box('wall', 1.3, 0.62, 0.7, -0.3, 0, -0.08, red, { cell: 0.2, floorH: 0.31 });
  B.box('plain', 1.34, 0.05, 0.74, -0.3, 0.62, -0.08, dark);
  for (const x of [-0.72, -0.3, 0.12]) {                                         // roller doors
    B.box('plain', 0.34, 0.34, 0.012, x, 0, fz + 0.006, '#eae4da');
    for (let k = 1; k < 5; k++) B.box('plain', 0.34, 0.006, 0.014, x, k * 0.068, fz + 0.007, '#c9c1b4');
  }
  B.box('plain', 1.22, 0.16, 0.012, -0.3, 0.4, fz + 0.006, '#f4efe6');            // number board
  digits(B, '193', -0.3, 0.42, fz + 0.012, 0.12, '#c0281f');
  B.box('wall', 0.5, 0.48, 0.6, 0.66, 0, -0.13, '#d9d2c4', { cell: 0.18, floorH: 0.24 }); // office wing
  B.box('plain', 0.54, 0.04, 0.64, 0.66, 0.48, -0.13, dark);
  B.box('plain', 0.12, 0.2, 0.012, 0.66, 0, 0.175, '#5a3e2b');                    // office door
  B.box('wall', 0.22, 1.15, 0.22, 0.78, 0, -0.33, red, { cell: 0.2, floorH: 0.29 }); // hose tower
  B.box('plain', 0.26, 0.05, 0.26, 0.78, 1.15, -0.33, dark);
  B.pyramid(0.17, 0.14, 0.78, 1.2, -0.33, dark);
  B.box('plain', 0.06, 0.05, 0.06, -0.3, 0.67, -0.08, '#ff3b30');                 // roof beacon
  fireEngine(B, -0.72, 0.33, 0, true);                                           // engines pulled out on the apron
  fireEngine(B, 0.12, 0.33, 0, false);
}

// Police station on 2x1 tiles: a two-storey block with a blue band, an entrance
// canopy under "190", a radio mast, a flag and two patrol cars.
function police(B, b) {
  if (layout(b).size === '2x2') return policeHQ(B, b);
  const blue = '#2f5fa8', fz = 0.2;
  B.box('wall', 1.3, 0.62, 0.62, -0.3, 0, -0.11, '#e3e8ee', { cell: 0.2 });
  B.box('plain', 1.31, 0.08, 0.63, -0.3, 0.3, -0.11, blue);
  B.box('plain', 1.34, 0.05, 0.66, -0.3, 0.62, -0.11, '#7d8792');
  B.box('plain', 0.52, 0.17, 0.012, -0.3, 0.4, fz + 0.006, blue);                // number sign
  digits(B, '190', -0.3, 0.42, fz + 0.012, 0.12, '#ffffff');
  B.box('plain', 0.36, 0.04, 0.18, -0.3, 0.27, fz + 0.09, blue);                  // entrance canopy
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.27, 0.02, -0.3 + s * 0.16, 0, fz + 0.16, '#9aa3ab');
  B.box('glass', 0.22, 0.24, 0.012, -0.3, 0, fz + 0.006, '#bcd6ea', { cell: 0.11, floorH: 0.24 }); // glass doors
  for (const s of [-1, 1]) B.box('plain', 0.05, 0.05, 0.05, -0.3 + s * 0.22, 0.22, fz + 0.03, '#3f7df0'); // blue lamps
  B.box('plain', 0.03, 0.55, 0.03, -0.8, 0.67, -0.25, '#9aa3ab');                 // radio mast
  for (const y of [0.85, 1.0, 1.12]) B.box('plain', 0.12, 0.01, 0.01, -0.8, y, -0.25, '#9aa3ab');
  B.box('plain', 0.012, 0.55, 0.012, 0.15, 0, 0.36, '#888');                       // flagpole
  B.box('plain', 0.12, 0.08, 0.01, 0.21, 0.45, 0.36, '#3a78c2');
  // Car park with two patrol cars.
  B.box('plain', 0.62, 0.012, 0.84, 0.64, 0, 0, '#5a5f66');
  for (const x of [0.48, 0.8]) B.box('plain', 0.012, 0.004, 0.36, x - 0.16, 0.012, -0.15, '#f2f2ee');
  for (const x of [0.48, 0.8]) car(B, x, -0.15, '#f4f4f4', 0, 0.012, { stripe: blue, bar: ['#ff3b30', '#3f7df0'] });
  B.box('plain', 0.62, 0.06, 0.02, 0.64, 0, 0.42, '#9aa3ab');                       // low wall to the street
}


// Fire headquarters on 2x2 tiles: a four-bay engine hall with "193", engines out on
// the apron, and a training yard behind with a drill tower and a ladder truck.
function fireHQ(B, b) {
  const red = '#b9473a', dark = '#7c3028', fz = 0.48;
  B.box('plain', 1.96, 0.012, 0.5, 0, 0, 0.73, '#c9c4ba');                        // apron
  B.box('wall', 1.9, 0.7, 0.9, 0, 0, 0.03, red, { cell: 0.2, floorH: 0.35 });
  B.box('plain', 1.94, 0.05, 0.94, 0, 0.7, 0.03, dark);
  for (const x of [-0.69, -0.23, 0.23, 0.69]) {                                  // roller doors
    B.box('plain', 0.36, 0.4, 0.012, x, 0, fz + 0.006, '#eae4da');
    for (let k = 1; k < 6; k++) B.box('plain', 0.36, 0.006, 0.014, x, k * 0.066, fz + 0.007, '#c9c1b4');
  }
  B.box('plain', 1.6, 0.16, 0.012, 0, 0.47, fz + 0.006, '#f4efe6');                // number board
  digits(B, '193', 0, 0.49, fz + 0.012, 0.12, '#c0281f');
  for (const x of [-0.6, 0.6]) B.box('plain', 0.06, 0.05, 0.06, x, 0.75, 0.3, '#ff3b30'); // roof beacons
  fireEngine(B, -0.69, 0.73, 0, true);                                           // engines pulled out on the apron
  fireEngine(B, 0.23, 0.73, 0, false);
  fireEngine(B, 0.69, 0.73, 0, false);
  // Training yard: a drill tower with a top platform, a ladder truck, crews.
  B.box('plain', 1.96, 0.012, 0.54, 0, 0, -0.71, '#b9b4aa');
  B.box('wall', 0.3, 1.5, 0.3, 0.7, 0, -0.7, red, { cell: 0.15, floorH: 0.3 });
  B.box('plain', 0.38, 0.04, 0.38, 0.7, 1.5, -0.7, dark);
  for (const s of [-1, 1]) B.box('plain', 0.38, 0.08, 0.012, 0.7, 1.54, -0.7 + s * 0.185, '#d9d2c4'); // platform rail
  B.box('plain', 0.03, 1.25, 0.03, 0.5, 0, -0.62, '#9aa3ab');                      // training ladder
  fireEngine(B, -0.2, -0.7, Math.PI / 2, true);
  for (let k = 0; k < 3; k++) person(B, 0.25 + k * 0.08, -0.5 - (k % 2) * 0.12, k + 5, 0.012, '#d8b13a');
}

// Police headquarters on 2x2 tiles: a three-storey block with blue bands, "190"
// over the entrance, a rooftop helipad and radio mast, flags on the forecourt, and
// a car park of patrol cars and vans.
function policeHQ(B, b) {
  const blue = '#2f5fa8', fz = 0.35, top = 0.93;
  B.box('plain', 1.3, 0.012, 0.62, -0.3, 0, 0.67, '#d6d2c8');                      // forecourt
  B.box('wall', 1.3, top, 0.8, -0.3, 0, -0.05, '#e3e8ee', { cell: 0.2, floorH: 0.31 });
  for (const y of [0.3, 0.61]) B.box('plain', 1.31, 0.06, 0.81, -0.3, y, -0.05, blue);
  B.box('plain', 1.34, 0.05, 0.84, -0.3, top, -0.05, '#7d8792');
  B.box('plain', 0.52, 0.17, 0.012, -0.3, 0.4, fz + 0.006, blue);                // number sign
  digits(B, '190', -0.3, 0.42, fz + 0.012, 0.12, '#ffffff');
  B.box('plain', 0.4, 0.04, 0.2, -0.3, 0.27, fz + 0.1, blue);                     // entrance canopy
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.27, 0.02, -0.3 + s * 0.18, 0, fz + 0.18, '#9aa3ab');
  B.box('glass', 0.26, 0.24, 0.012, -0.3, 0, fz + 0.006, '#bcd6ea', { cell: 0.13, floorH: 0.24 }); // glass doors
  for (const s of [-1, 1]) B.box('plain', 0.05, 0.05, 0.05, -0.3 + s * 0.24, 0.22, fz + 0.03, '#3f7df0'); // blue lamps
  // Helipad and radio mast on the roof.
  B.cyl(0.27, 0.27, 0.012, -0.15, top + 0.05, -0.05, '#4a4f56', 20);
  const hy = top + 0.062;
  for (const x of [-0.23, -0.07]) B.box('plain', 0.03, 0.006, 0.2, x, hy, -0.05, '#f4f4f4');
  B.box('plain', 0.13, 0.006, 0.03, -0.15, hy, -0.05, '#f4f4f4');
  B.box('plain', 0.03, 0.55, 0.03, -0.82, top + 0.05, -0.35, '#9aa3ab');
  for (const y of [0.2, 0.33, 0.45]) B.box('plain', 0.12, 0.01, 0.01, -0.82, top + 0.05 + y, -0.35, '#9aa3ab');
  // Three flags on the forecourt.
  [-0.7, -0.3, 0.1].forEach((x, k) => {
    B.box('plain', 0.012, 0.55, 0.012, x, 0.012, 0.9, '#888');
    B.box('plain', 0.12, 0.08, 0.01, x + 0.06, 0.46, 0.9, k === 1 ? '#f4f4f4' : '#3a78c2');
  });
  B.box('wall', 1.3, 0.3, 0.42, -0.3, 0, -0.74, '#cfd5dc', { cell: 0.2, floorH: 0.3 }); // garages behind
  B.box('plain', 1.32, 0.03, 0.44, -0.3, 0.3, -0.74, '#7d8792');
  // Car park: patrol cars and two vans, a low wall to the street.
  B.box('plain', 0.6, 0.012, 1.96, 0.69, 0, 0, '#5a5f66');
  for (const z of [-0.7, -0.35, 0, 0.35]) {
    for (const x of [0.54, 0.84]) B.box('plain', 0.012, 0.004, 0.3, x - 0.15, 0.012, z, '#f2f2ee');
    car(B, 0.54, z, '#f4f4f4', 0, 0.012, { stripe: blue, bar: ['#ff3b30', '#3f7df0'] });
    if (z < 0.3) car(B, 0.84, z, '#f4f4f4', 0, 0.012, { stripe: blue, bar: ['#ff3b30', '#3f7df0'] });
    else van(B, 0.84, z, '#f4f4f4', 0, 0.012, { stripe: blue, beacon: '#3f7df0' });
  }
  van(B, 0.69, 0.72, '#f4f4f4', Math.PI / 2, 0.012, { stripe: blue, beacon: '#3f7df0' });
  B.box('plain', 0.6, 0.06, 0.02, 0.69, 0, 0.97, '#9aa3ab');
}

// Post office on 2x1 tiles: a cream hall with a red band and an envelope sign over
// the door, post boxes on the pavement, and a sorting depot with a loading dock
// and a mail van.
function postoffice(B, b) {
  const red = '#c8312a', fz = 0.18;
  B.box('plain', 1.96, 0.012, 0.3, 0, 0, 0.34, '#d6d2c8');                         // pavement
  B.box('wall', 1.2, 0.6, 0.6, -0.25, 0, -0.12, '#efe3c8', { cell: 0.2, floorH: 0.3 });
  B.box('plain', 1.21, 0.06, 0.61, -0.25, 0.3, -0.12, red);
  B.box('plain', 1.24, 0.05, 0.64, -0.25, 0.6, -0.12, '#8a3a32');
  B.box('plain', 0.56, 0.16, 0.012, -0.25, 0.4, fz + 0.006, red);                 // sign with an envelope
  B.box('plain', 0.18, 0.1, 0.012, -0.25, 0.43, fz + 0.018, '#f4f1ea');
  B.beam(-0.33, 0.525, fz + 0.026, -0.25, 0.475, fz + 0.026, 0.005, red, 4);
  B.beam(-0.25, 0.475, fz + 0.026, -0.17, 0.525, fz + 0.026, 0.005, red, 4);
  B.box('glass', 0.22, 0.26, 0.012, -0.25, 0, fz + 0.006, '#bcd6ea', { cell: 0.11, floorH: 0.26 }); // doors
  B.box('plain', 0.36, 0.03, 0.08, -0.25, 0.012, fz + 0.04, '#bdb6a8');           // step
  for (const x of [-0.62, 0.1]) {                                                // post boxes
    B.cyl(0.03, 0.03, 0.1, x, 0.012, 0.36, red, 10);
    B.sphere(0.03, x, 0.112, 0.36, red);
    B.box('plain', 0.03, 0.006, 0.012, x, 0.08, 0.393, '#2a1c18');
  }
  B.box('plain', 0.012, 0.5, 0.012, -0.92, 0.012, 0.32, '#888');                   // flagpole
  B.box('plain', 0.11, 0.07, 0.01, -0.86, 0.43, 0.32, red);
  // Sorting depot with a loading dock.
  B.box('wall', 0.6, 0.42, 0.7, 0.66, 0, -0.1, '#d9d2c4', { cell: 0.2, floorH: 0.42 });
  B.box('plain', 0.62, 0.03, 0.72, 0.66, 0.42, -0.1, '#8a3a32');
  for (const x of [0.52, 0.8]) {
    B.box('plain', 0.22, 0.26, 0.012, x, 0, 0.256, '#eae4da');
    for (let k = 1; k < 4; k++) B.box('plain', 0.22, 0.006, 0.014, x, k * 0.065, 0.257, '#c9c1b4');
  }
  B.box('plain', 0.62, 0.05, 0.1, 0.66, 0.012, 0.3, '#a9a39a');                    // dock
  van(B, 0.66, 0.42, '#f2f2ee', Math.PI / 2, 0.012, { stripe: red });
  person(B, -0.4, 0.3, 3, 0.012);
  person(B, 0.0, 0.42, 8, 0.012);
}

// The one car model: a body and a cabin, 0.24 long (along z, or along x with
// rot = PI / 2) and 0.13 wide, standing on y.

// Gas station: a canopy over pump islands with cars filling up, a shop behind and a
// price pylon at the street. 1x1 (two islands) or 2x1 (three islands, a car wash).
function gasstation(B, b) {
  const v = b.v, brand = pick(['#e2574c', '#2e8b57', '#f2c43d', '#3a78c2'], v), W = b.w;
  B.box('plain', W, 0.01, 1, 0, 0, 0, '#8f9296');                                    // forecourt
  const cx = W === 1 ? 0 : -0.35, cw = W === 1 ? 0.8 : 1.15, islands = W === 1 ? [-0.2, 0.2] : [-0.8, -0.35, 0.1];
  for (const x of islands) {
    B.box('plain', 0.08, 0.03, 0.3, x, 0.01, 0.12, '#d6d2c8');                       // island
    for (const z of [0.04, 0.2]) {
      B.box('plain', 0.05, 0.1, 0.035, x, 0.04, z, '#f4f4f4');                       // pump
      B.box('plain', 0.052, 0.025, 0.037, x, 0.1, z, brand);
    }
  }
  islands.slice(0, -1).forEach((x, k) => car(B, x + (islands[1] - islands[0]) / 2, 0.12, pick(['#e2574c', '#3a78c2', '#f4f4f4', '#2b2b2b', '#8a8f94'], v, 3 + k * 2)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('plain', 0.03, 0.31, 0.03, cx + sx * (cw / 2 - 0.08), 0.01, 0.12 + sz * 0.17, '#d9dcdf'); // canopy posts
  B.box('plain', cw, 0.05, 0.5, cx, 0.32, 0.12, '#f4f4f4');                          // canopy
  B.box('plain', cw + 0.01, 0.025, 0.51, cx, 0.335, 0.12, brand);
  const sx = W === 1 ? 0 : 0.6, sw = W === 1 ? 0.7 : 0.7;
  B.box('wall', sw, 0.24, 0.26, sx, 0.01, -0.33, '#ece8e0', { cell: 0.18, floorH: 0.24 }); // shop
  B.box('plain', sw + 0.02, 0.03, 0.28, sx, 0.25, -0.33, brand);
  B.box('glass', sw * 0.6, 0.16, 0.012, sx, 0.01, -0.194, '#bcd6ea', { cell: 0.12, floorH: 0.16 });
  if (W === 2) {                                                                     // car wash: an arch with brushes
    B.box('plain', 0.03, 0.26, 0.5, 0.33, 0.01, 0.2, '#5d646b');
    B.box('plain', 0.03, 0.26, 0.5, 0.87, 0.01, 0.2, '#5d646b');
    B.box('plain', 0.57, 0.04, 0.5, 0.6, 0.27, 0.2, brand);
    for (const x of [0.45, 0.75]) B.cyl(0.04, 0.04, 0.2, x, 0.02, 0.2, '#3a78c2', 8);
  }
  const px = W / 2 - 0.08;                                                           // price pylon
  B.box('plain', 0.03, 0.42, 0.03, px, 0.01, 0.44, '#8a8f94');
  B.box('plain', 0.14, 0.2, 0.03, px, 0.3, 0.44, brand);
  for (let k = 0; k < 3; k++) B.box('plain', 0.1, 0.03, 0.006, px, 0.33 + k * 0.05, 0.458, '#1d1f22');
  person(B, sx - 0.25, -0.12, v + 3, 0.01);
}

// Kombini (convenience store) on one tile: a glass front under a coloured band and
// sign, posters, two parking spaces and a customer.
function kombini(B, b) {
  const v = b.v, band = pick(['#2e9bd6', '#3aa776', '#7a5bd1', '#e2574c'], v), H = FLOOR_H * 1.1;
  B.box('plain', 1, 0.01, 1, 0, 0, 0, '#c9c4ba');
  B.box('wall', 0.82, H, 0.52, 0, 0.01, -0.18, '#f2f2ee', { cell: 0.2, floorH: H });
  B.box('glass', 0.7, H * 0.72, 0.012, 0, 0.01, 0.086, '#cfe6f2', { cell: 0.14, floorH: H * 0.72 });
  B.box('plain', 0.83, 0.05, 0.53, 0, H * 0.78, -0.18, band);                        // coloured band
  B.box('plain', 0.84, 0.03, 0.54, 0, H + 0.01, -0.18, '#d9dcdf');                    // roof edge
  B.box('plain', 0.36, 0.05, 0.012, 0, H * 0.86, 0.098, '#f4f4f4');                  // sign
  B.box('plain', 0.22, 0.02, 0.006, 0, H * 0.875, 0.106, band);
  for (const x of [-0.26, 0.26]) B.box('plain', 0.1, 0.12, 0.004, x, 0.06, 0.095, pick(['#f2c43d', '#e2574c', '#3a78c2'], v, x > 0 ? 5 : 7)); // posters
  for (const x of [-0.3, 0.3]) B.box('plain', 0.012, 0.004, 0.3, x, 0.01, 0.3, '#f2f2ee'); // parking lines
  car(B, -0.15, 0.3, pick(['#f4f4f4', '#2b2b2b', '#e2574c', '#3a78c2'], v, 9));
  person(B, 0.2, 0.22, v + 5, 0.01);
}

// Drugstore on one tile: two storeys, a glass shop front under an awning, a green
// cross on a sign that sticks out, potted plants and a bench.
function drugstore(B, b) {
  const v = b.v, wall = pick(['#f2f2ee', '#e8efe9', '#f1e6d6'], v), green = '#2e9a5a';
  B.box('plain', 1, 0.01, 1, 0, 0, 0, '#d6d2c8');
  B.box('glass', 0.76, FLOOR_H, 0.56, 0, 0.01, -0.14, '#d6ecf5', { cell: 0.19, floorH: FLOOR_H });
  B.box('wall', 0.76, FLOOR_H, 0.56, 0, 0.01 + FLOOR_H, -0.14, wall, { cell: 0.19, floorH: FLOOR_H });
  B.box('plain', 0.8, 0.03, 0.6, 0, 0.01 + FLOOR_H * 2, -0.14, '#8a8f94');
  B.box('plain', 0.78, 0.012, 0.14, 0, FLOOR_H - 0.01, 0.2, green);                  // awning
  B.box('plain', 0.5, 0.06, 0.012, 0, FLOOR_H + 0.04, 0.146, green);                 // name board
  B.box('plain', 0.3, 0.02, 0.006, 0, FLOOR_H + 0.06, 0.155, '#f4f4f4');
  const sx = 0.3, sz = 0.2, sy = FLOOR_H + 0.12;                                     // the cross, on a bracket
  B.box('plain', 0.012, 0.012, 0.08, sx, sy + 0.08, sz - 0.04, '#5d646b');
  B.box('plain', 0.11, 0.035, 0.014, sx, sy + 0.025, sz, green);
  B.box('plain', 0.035, 0.11, 0.014, sx, sy - 0.012, sz, green);
  B.box('plain', 0.07, 0.012, 0.016, sx, sy + 0.036, sz, '#c8f0d8');
  for (const x of [-0.38, 0.38]) flowerPot(B, x, 0.36, pick(['#e2574c', '#f2c43d', '#f4f4f4'], v, x > 0 ? 3 : 6));
  bench(B, -0.15, 0.38, 0);
  person(B, 0.12, 0.33, v + 2, 0.01);
}

// Shopping centre on 7x7 tiles: an L of shopping wings around a glass-domed
// atrium, a cinema block, a department store, a food court terrace, a
// multi-storey car park and open parking with trees in front.
function megaMall(B, b) {
  const v = b.v, H = FLOOR_H * 1.3, wall = pick(['#ece6da', '#e4e8ec', '#efe2d4'], v), accent = pick(BRIGHT, v, 7);
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#d8d1c3');
  const wing = (x, z, w, d, floors) => {
    B.box('glass', w, H, d, x, 0, z, '#cfe6f2', { cell: 0.3, floorH: H });
    B.box('wall', w, H * (floors - 1), d, x, H, z, wall, { cell: 0.45, floorH: H });
    B.box('plain', w + 0.06, 0.05, d + 0.06, x, H * floors, z, '#9aa3ab');
    for (let k = 0; k < Math.floor(w / 0.9); k++) B.box('plain', 0.3, 0.12, 0.08, x - w / 2 + 0.6 + k * 0.9, H * floors + 0.05, z, '#c9ced4'); // rooftop units
  };
  wing(-1.2, -2.6, 4.4, 1.4, 3);                                                    // back wing
  wing(-2.6, -0.4, 1.6, 3.0, 3);                                                    // left wing
  B.box('glass', 1.6, H * 2.4, 1.6, -0.4, 0, -0.8, '#bcd6ea', { cell: 0.25, floorH: H }); // atrium
  B.sphere(0.8, -0.4, H * 2.4, -0.8, '#cfe6f2');
  B.box('plain', 1.0, 0.18, 0.012, -0.4, H * 1.7, 0.005, accent);                   // sign over the entrance
  B.box('wall', 1.8, H * 4, 1.6, 2.3, 0, -2.4, '#d6d0c6', { cell: 0.5, floorH: H }); // department store
  B.box('plain', 1.86, 0.06, 1.66, 2.3, H * 4, -2.4, '#6f7378');
  B.box('plain', 1.0, 0.2, 0.012, 2.3, H * 3.3, -1.595, pick(['#d9302a', '#2f6db5', '#1b2128'], v));
  B.box('plain', 1.6, H * 2.6, 1.2, 0.9, 0, -2.6, '#5c5470');                       // cinema
  B.box('plain', 1.2, 0.25, 0.012, 0.9, H * 1.8, -1.995, '#f2c43d');
  for (let k = 0; k < 4; k++) {                                                     // food court terrace with umbrellas
    const x = 0.6 + k * 0.45, z = -0.6;
    B.cyl(0.08, 0.08, 0.06, x, 0, z, '#f6f1e6', 8);
    B.cyl(0.006, 0.006, 0.24, x, 0, z, '#888', 4);
    B.pyramid(0.18, 0.06, x, 0.24, z, pick(BRIGHT, v + k, 4), 8);
  }
  carPark(B, 2.6, 0.1, 1.4, 1.6, v, 4);                                             // parking garage
  B.box('plain', 6.4, 0.012, 2.4, 0, 0, 2.2, '#8d9198');                           // open parking
  for (let r = 0; r < 4; r++) for (let c = 0; c < 22; c++) if ((c * 7 + r * 3 + v) % 5) car(B, -2.9 + c * 0.27, 1.25 + r * 0.62, CAR_COLS[(c + r + v) % CAR_COLS.length], Math.PI / 2);
  for (let c = 0; c < 6; c++) for (const z of [1.55, 2.8]) { const x = -2.8 + c * 1.12; B.cyl(0.02, 0.025, 0.12, x, 0, z, '#7a5634', 5); B.sphere(0.13, x, 0.22, z, '#5a9a44'); }
}

// Shopping mall: a 3x3 block, or at 7x3 a mega mall with a parking garage.
function mall(B, b) {
  if (layout(b).size === '7x7') return megaMall(B, b);
  const v = b.v, mega = layout(b).long >= 7;
  const W = mega ? 4.6 : 2.8;                  // main building width (along x)
  const x0 = mega ? -1.0 : 0;                  // the mega mall leaves room for the garage on the right
  const zb = -1.45, zf = 0.3, D = zf - zb, zc = (zb + zf) / 2;
  const floors = mega ? 3 : 2, H = FLOOR_H * 1.3;
  // Ground floor of shop windows, upper floors of panels, flat roof.
  B.box('glass', W, H, D, x0, 0, zc, '#cfe6f2', { cell: 0.3, floorH: H });
  B.box('wall', W, H * (floors - 1), D, x0, H, zc, '#ece6da', { cell: 0.45, floorH: H });
  const top = H * floors;
  B.box('plain', W + 0.04, 0.06, D + 0.04, x0, top, zc, '#9a958d');
  // Anchor stores: taller blocks at each end (and the middle of a mega mall), each with its own colour band.
  const anchors = mega ? [-W / 2 + 0.45, 0, W / 2 - 0.45] : [-W / 2 + 0.4, W / 2 - 0.4];
  anchors.forEach((ax, i) => {
    const c = pick(AWNINGS, v, i * 3);
    B.box('wall', 0.8, top + H * 0.6, D + 0.1, x0 + ax, 0, zc, '#e2dccd', { cell: 0.45, floorH: H });
    B.box('plain', 0.82, 0.12, D + 0.12, x0 + ax, top + H * 0.6 - 0.14, zc, c);
    B.box('plain', 0.5, 0.12, 0.02, x0 + ax, top - 0.1, zf + 0.07, c);          // store sign
  });
  // Glass barrel roof over the atrium, running along the building.
  const barrel = new THREE.CylinderGeometry(0.32, 0.32, W - (mega ? 2.0 : 1.7), 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  B.add('glass', barrel, '#bfe0f0', x0, top + 0.06, zc);
  // Entrance: glass portal, canopy and the mall's name sign.
  B.box('glass', 0.7, H * 1.6, 0.16, x0, 0, zf + 0.06, '#d6ecf5', { cell: 0.2, floorH: H });
  B.box('plain', 1.0, 0.04, 0.4, x0, H * 1.6, zf + 0.16, '#8a8f94');
  B.box('plain', 0.9, 0.18, 0.03, x0, H * 1.65 + 0.06, zf + 0.12, pick(AWNINGS, v, 7));
  // Surface car park in front, with lamps and a pylon sign.
  const pw = mega ? 6.8 : 2.8, px = 0;
  B.box('plain', pw, 0.012, 1.05, px, 0, 0.93, '#5a5f66');
  const bays = Math.floor(pw / 0.25);
  for (let row = 0; row < 2; row++) {
    const z = row ? 1.25 : 0.62;
    for (let k = 0; k < bays; k++) {
      const x = px - pw / 2 + 0.14 + k * 0.25;
      B.box('plain', 0.012, 0.004, 0.32, x - 0.125, 0.012, z, '#f2f2ee');
      if (((v >>> ((k + row * 7) % 29)) & 3) === 0) continue;                    // free bay
      car(B, x, z, CAR_COLS[(v >>> ((k * 3 + row) % 27)) % CAR_COLS.length]);
    }
  }
  for (let k = 0; k <= (mega ? 6 : 2); k++) {
    const x = px - pw / 2 + 0.2 + k * ((pw - 0.4) / (mega ? 6 : 2));
    B.cyl(0.012, 0.016, 0.4, x, 0.012, 0.94, '#3d4248', 6);
    B.box('plain', 0.14, 0.02, 0.05, x, 0.41, 0.94, '#f6f2e0');
  }
  const sx = px + pw / 2 - 0.2;
  B.box('plain', 0.06, 0.9, 0.06, sx, 0, 1.38, '#5d6b78');
  B.box('plain', 0.34, 0.24, 0.06, sx, 0.9, 1.38, pick(AWNINGS, v, 7));
  if (!mega) return;
  // Mega mall: a four-deck parking garage on the right.
  const gx = 2.75, gw = 1.3;
  for (let lv = 0; lv < 4; lv++) {
    const y = lv * 0.26;
    B.box('plain', gw, 0.05, D, gx, y, zc, '#b8b4ac');                          // deck
    if (lv) B.box('plain', gw, 0.07, 0.03, gx, y + 0.05, zf - 0.01, '#d9d5cc'); // parapet
    for (let k = 0; k < 5; k++) {
      if (((v >>> ((k + lv * 5) % 30)) & 1) === 0) continue;
      const x = gx - gw / 2 + 0.17 + k * 0.24;
      car(B, x, zc + 0.35, CAR_COLS[(v >>> ((k + lv * 3) % 27)) % CAR_COLS.length], 0, y + 0.05);
    }
    if (lv < 3) for (const [cx, cz] of [[-gw / 2 + 0.05, zb + 0.05], [gw / 2 - 0.05, zb + 0.05], [-gw / 2 + 0.05, zf - 0.05], [gw / 2 - 0.05, zf - 0.05]]) {
      B.box('plain', 0.05, 0.21, 0.05, gx + cx, y + 0.05, cz, '#9a958d');      // columns
    }
  }
  B.box('plain', gw + 0.04, 0.08, D + 0.04, gx, 1.04, zc, '#8a8f94');           // roof deck edge
  B.box('plain', 0.5, 0.14, 0.02, gx, 0.86, zf + 0.02, '#2f5d8a');               // "P" sign
  B.box('plain', 0.12, 0.1, 0.01, gx, 0.88, zf + 0.035, '#f2f2ee');
}

// Big harbour (7 along the river by 3 deep): the 4-wide harbour with a second
// berth beside it: a longer quay, another crane and ship, more containers.
function bigHarbour(B, b) {
  const v = b.v, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
  B.dz = 0;
  const left = { ...b, w: 4, h: 3 };
  // Shift the 4-wide harbour to the right end by drawing it through an offset builder.
  const add = B.add.bind(B);
  B.add = (mat, geo, color, x, y, z, rotY) => add(mat, geo, color, x + 1.5, y, z, rotY);
  harbour(B, left);
  B.add = add;
  B.box('plain', 3.0, 0.12, 0.4, -2.0, -0.06, 1.3, '#8a7f72');                       // quay continues
  for (let k = 0; k < 6; k++) B.cyl(0.025, 0.03, 0.05, -3.25 + k * 0.5, 0, 1.45, '#3a3f45', 6);
  B.box('plain', 2.3, 0.18, 0.46, -2.15, -0.18, 1.8, '#3f5a3a');                     // third ship
  B.box('plain', 2.25, 0.02, 0.44, -2.15, 0.0, 1.8, '#d8d4cc');
  B.box('plain', 0.3, 0.3, 0.36, -3.1, 0, 1.8, '#f2f2f2');
  for (let i = 0; i < 7; i++) for (let k = 0; k < 2; k++) B.box('plain', 0.24, 0.09, 0.36, -2.75 + i * 0.26, 0.02 + k * 0.09, 1.8, cc[(i + k * 2 + v) % cc.length]);
  for (const dx of [-0.14, 0.14]) for (const z of [0.85, 1.25]) B.box('plain', 0.05, 1.0, 0.05, -2.0 + dx, 0, z, '#e0a030');
  B.box('plain', 0.34, 0.08, 1.6, -2.0, 1.0, 1.3, '#d38f22');
  for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) {                         // more containers
    const hgt = 1 + ((v >>> ((i + r * 5) % 24)) % 3);
    for (let k = 0; k < hgt; k++) B.box('plain', 0.24, 0.09, 0.15, -3.3 + i * 0.26, k * 0.09, -0.6 + r * 0.24, cc[(i + r + k + v) % cc.length]);
  }
  B.box('plain', 2.8, 0.012, 0.5, -2.0, 0, -1.15, '#8d9198');
  for (let k = 0; k < 4; k++) truck(B, -3.1 + k * 0.55, -1.15, Math.PI / 2, pick(IND_TRUCKS, v + k, 3));
}

// Harbour (the dockyard's second stage, 4 along the river by 3 deep): a long
// quay with three gantry cranes reaching over two moored ships, a container
// yard, straddle carriers, a warehouse, the harbour office and trucks.
function harbour(B, b) {
  if (layout(b).long >= 7) return bigHarbour(B, b);
  const v = b.v, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
  B.box('plain', 4.0, 0.12, 0.4, 0, -0.06, 1.3, '#8a7f72');                       // quay edge
  for (let k = 0; k < 8; k++) B.cyl(0.025, 0.03, 0.05, -1.75 + k * 0.5, 0, 1.45, '#3a3f45', 6); // bollards
  B.box('plain', 0.35, 0.08, 1.0, 1.55, -0.02, 1.95, '#9a8f84');                  // pier
  // Two ships at the quay.
  for (const [x, len, c] of [[-0.85, 2.1, '#2e4a66'], [1.0, 1.1, '#7a2e2e']]) {
    B.box('plain', len, 0.18, 0.46, x, -0.18, 1.8, c);
    B.box('plain', len - 0.05, 0.02, 0.44, x, 0.0, 1.8, '#d8d4cc');
    B.box('plain', 0.3, 0.26, 0.36, x - len / 2 + 0.22, 0, 1.8, '#f2f2f2');        // bridge
    B.box('plain', 0.32, 0.03, 0.38, x - len / 2 + 0.22, 0.26, 1.8, '#3a3f45');
    for (let i = 0; i < Math.floor((len - 0.5) / 0.26); i++) for (let k = 0; k < 2; k++)
      B.box('plain', 0.24, 0.09, 0.36, x - len / 2 + 0.52 + i * 0.26, 0.02 + k * 0.09, 1.8, cc[(i + k * 3 + v) % cc.length]);
  }
  // Gantry cranes on the quay, booms out over the ships.
  for (const x of [-1.5, -0.4, 0.8]) {
    for (const dx of [-0.14, 0.14]) for (const z of [0.85, 1.25]) B.box('plain', 0.05, 1.0, 0.05, x + dx, 0, z, '#e0a030');
    B.box('plain', 0.34, 0.08, 1.6, x, 1.0, 1.3, '#d38f22');
    B.box('plain', 0.16, 0.14, 0.18, x, 0.86, 1.75, '#3a3f45');
    B.beam(x, 0.86, 1.75, x, 0.35, 1.75, 0.006, '#3a3f45');
  }
  // Container yard.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
    const x = -1.75 + i * 0.26, z = -0.05 + r * 0.24, hgt = 1 + ((v >>> ((i + r * 9) % 24)) % 3);
    for (let k = 0; k < hgt; k++) B.box('plain', 0.24, 0.09, 0.15, x, k * 0.09, z, cc[(i + r + k + v) % cc.length]);
  }
  for (const [x, z] of [[0.6, 0.15], [0.6, 0.55]]) {                              // straddle carriers
    for (const dx of [-0.08, 0.08]) for (const dz of [-0.06, 0.06]) B.box('plain', 0.025, 0.3, 0.025, x + dx, 0, z + dz, '#c94a3a');
    B.box('plain', 0.2, 0.05, 0.16, x, 0.3, z, '#c94a3a');
  }
  // Warehouse and harbour office at the back, trucks waiting.
  B.box('plain', 1.9, 0.42, 0.6, -0.85, 0, -1.1, '#7f8d99');
  B.gable(1.94, 0.16, 0.64, -0.85, 0.42, -1.1, '#56636e');
  for (let k = 0; k < 4; k++) B.box('plain', 0.24, 0.26, 0.01, -1.55 + k * 0.45, 0, -0.795, '#4a5560');
  B.box('wall', 0.6, 0.55, 0.45, 1.3, 0, -1.05, '#c9c1b3', { cell: 0.15, floorH: 0.18 });
  B.box('plain', 0.64, 0.04, 0.49, 1.3, 0.55, -1.05, '#6c6a66');
  B.cyl(0.012, 0.012, 0.3, 1.45, 0.59, -1.05, '#9aa3ab', 4);
  for (const [x, c] of [[1.15, '#d65a3a'], [1.55, '#3b82c4']]) {
    B.box('plain', 0.12, 0.12, 0.1, x, 0.02, -0.45, '#e8e6e1');
    B.box('plain', 0.12, 0.1, 0.3, x, 0.02, -0.22, c);
  }
}

function port(B, b) {
  if (layout(b).area >= 12) return harbour(B, b);
  // Front (+z) faces the river: quay along the water, pier out over it.
  B.box('plain', 1.9, 0.12, 0.5, 0, -0.06, 0.95, '#8a7f72');                    // quay edge
  B.box('plain', 0.3, 0.08, 0.9, 0.55, -0.02, 1.4, '#9a8f84');                  // pier
  B.box('plain', 0.7, 0.4, 0.5, -0.55, 0, -0.6, '#7f8d99');                     // warehouse
  B.gable(0.74, 0.14, 0.54, -0.55, 0.4, -0.6, '#56636e');
  const cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0'];
  for (let i = 0; i < 9; i++) {                                                 // container stacks
    const x = 0.15 + (i % 3) * 0.24, z = -0.55 + Math.floor(i / 3) * 0.18;
    const hgt = 1 + ((b.v >>> i) % 3);
    for (let k = 0; k < hgt; k++) B.box('plain', 0.22, 0.09, 0.14, x, k * 0.09, z, cc[(i + k + b.v) % cc.length]);
  }
  for (const x of [-0.5, 0.05]) {                                               // gantry cranes
    B.box('plain', 0.04, 0.8, 0.04, x - 0.12, 0, 0.75, '#e0a030');
    B.box('plain', 0.04, 0.8, 0.04, x + 0.12, 0, 0.75, '#e0a030');
    B.box('plain', 0.04, 0.8, 0.04, x - 0.12, 0, 0.45, '#e0a030');
    B.box('plain', 0.04, 0.8, 0.04, x + 0.12, 0, 0.45, '#e0a030');
    B.box('plain', 0.3, 0.06, 1.1, x, 0.8, 0.85, '#d38f22');
  }
  B.box('plain', 0.42, 0.16, 1.5, -0.2, -0.16, 1.85, '#2e4a66', { rot: Math.PI / 2 }); // ship hull
  B.box('plain', 0.3, 0.18, 0.3, -0.8, 0, 1.85, '#f2f2f2');                     // bridge
  for (let i = 0; i < 4; i++) B.box('plain', 0.22, 0.1, 0.26, -0.45 + i * 0.27, 0, 1.85, cc[(i + 2) % cc.length]);
}

function plane(B, x, z, rot, s = 1) {
  const c = Math.cos(rot), n = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * n, z - lx * n + lz * c];
  let p = at(0, 0); B.box('plain', 0.09 * s, 0.09 * s, 0.7 * s, p[0], 0.06, p[1], '#f4f6f8', { rot });
  p = at(0, 0.02); B.box('plain', 0.62 * s, 0.02 * s, 0.14 * s, p[0], 0.09, p[1], '#dfe4ea', { rot });
  p = at(0, -0.3 * s); B.box('plain', 0.24 * s, 0.02 * s, 0.08 * s, p[0], 0.1, p[1], '#dfe4ea', { rot });
  p = at(0, -0.31 * s); B.box('plain', 0.02 * s, 0.14 * s, 0.08 * s, p[0], 0.12, p[1], '#d65a3a', { rot });
}

// A small propeller plane, about half the jet: high wing, nose propeller, coloured tail.
function smallPlane(B, x, z, rot, tail = '#2f6db5') {
  const c = Math.cos(rot), n = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * n, z - lx * n + lz * c];
  let p = at(0, 0); B.box('plain', 0.05, 0.05, 0.34, p[0], 0.03, p[1], '#f4f6f8', { rot });          // fuselage
  p = at(0, 0.04); B.box('plain', 0.42, 0.012, 0.07, p[0], 0.08, p[1], '#dfe4ea', { rot });           // high wing
  p = at(0, -0.15); B.box('plain', 0.14, 0.01, 0.05, p[0], 0.06, p[1], '#dfe4ea', { rot });           // tailplane
  p = at(0, -0.15); B.box('plain', 0.012, 0.07, 0.05, p[0], 0.07, p[1], tail, { rot });               // fin
  p = at(0, 0.175); B.box('plain', 0.1, 0.012, 0.008, p[0], 0.05, p[1], '#2b2b2b', { rot });          // propeller
  p = at(0, 0.08); B.box('glass', 0.052, 0.02, 0.05, p[0], 0.055, p[1], '#2b3440', { rot });          // cockpit
}

// Airport: three stages in one reserved site. The runways are at the back
// (-z), the terminals at the front (+z) facing the town.
function airport(B, b) {
  const depth = b.w === 7 ? b.h : b.w;                                           // the side across the runways
  if (depth >= 11) return airportMega(B, b);
  if (depth >= 7) return airportIntl(B, b);
  if (depth >= 5) return airportMid(B, b);
  return airfield(B, b);
}

function runway(B, z, len, w, num) {
  B.box('plain', len, 0.015, w, 0, 0, z, '#55595f');
  for (let i = 0; i < 12; i++) B.box('plain', 0.26, 0.005, 0.035, -len / 2 + 0.7 + i * (len - 1.4) / 11, 0.015, z, '#f4f4f4');
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) B.box('plain', 0.2, 0.005, 0.04, s * (len / 2 - 0.18), 0.015, z - w * 0.36 + k * w * 0.18, '#f4f4f4'); // threshold
    B.box('plain', 0.12, 0.005, w * 0.5, s * (len / 2 - 0.5), 0.015, z, '#f4f4f4');                                                     // number block
    for (let k = 0; k < 3; k++) B.box('plain', 0.03, 0.03, 0.03, s * (len / 2 + 0.05), 0, z - 0.15 + k * 0.15, '#ffcf4a');               // approach lights
  }
  for (const s of [-1, 1]) B.box('plain', len, 0.004, 0.015, 0, 0.015, z + s * (w / 2 - 0.04), '#f4f4f4');
}

function terminal(B, x, z, w, d, roof, piers, v) {
  B.box('glass', w, 0.42, d, x, 0, z, '#bfdcef', { cell: 0.22, floorH: 0.21 });
  B.box('plain', w + 0.12, 0.05, d + 0.14, x, 0.42, z, roof);
  const nt = Math.max(4, Math.round(w / 0.6));                                   // wave roof: half-buried tubes across
  for (let k = 0; k < nt; k++) {
    const rx = x - w / 2 + (k + 0.5) * w / nt;
    B.beam(rx, 0.44, z - d / 2 - 0.06, rx, 0.44, z + d / 2 + 0.06, Math.min(w / nt * 0.4, 0.26), roof, 10);
  }
  for (const px of piers) {                                                       // piers out to the apron
    B.box('glass', 0.22, 0.24, 0.9, px, 0.06, z - d / 2 - 0.45, '#cfe2ef', { cell: 0.18, floorH: 0.12 });
    B.box('plain', 0.26, 0.03, 0.94, px, 0.3, z - d / 2 - 0.45, '#e4e6e8');
    for (const s of [-1, 1]) B.box('plain', 0.3, 0.06, 0.06, px + s * 0.25, 0.14, z - d / 2 - 0.7, '#d0d4d8');   // jet bridges
  }
  B.box('plain', w * 0.8, 0.03, 0.16, x, 0.25, z + d / 2 + 0.08, '#e4e6e8');      // canopy over the kerb
  B.box('plain', w * 0.3, 0.07, 0.015, x, 0.32, z + d / 2 + 0.005, pick(['#2f6db5', '#d9302a', '#2e8b57'], v));  // sign
}

function ctrlTower(B, x, z, h) {
  B.cyl(0.09, 0.12, h, x, 0, z, '#e8e6e1', 12);
  B.cyl(0.24, 0.17, 0.2, x, h, z, '#4d7898', 12);
  B.cyl(0.26, 0.26, 0.04, x, h + 0.2, z, '#d8d8d8', 12);
  B.cyl(0.01, 0.01, 0.2, x, h + 0.24, z, '#c94a3a', 4);
}

function carPark(B, x, z, w, d, v, levels = 1) {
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
function meshFence(B, x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1), along = Math.abs(x2 - x1) > Math.abs(z2 - z1), H = 0.13, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  B.box('glass', along ? len : 0.006, H, along ? 0.006 : len, mx, 0, mz, '#8f99a3', { cell: 0.05, floorH: H });
  B.box('plain', along ? len : 0.01, 0.01, along ? 0.01 : len, mx, H, mz, '#5d646b');
  for (let k = 0, n = Math.max(1, Math.round(len / 0.5)); k <= n; k++) B.box('plain', 0.014, H + 0.02, 0.014, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, '#5d646b');
}

// Ground crew round a plane parked at (x, z), nose towards +z (turned by rot):
// workers in hi-vis vests, a baggage tug with carts, and cones.
function groundCrew(B, x, z, rot, v) {
  placed(B, x, z, rot, () => {
    for (const [dx, dz] of [[0.28, 0.12], [-0.26, 0.2], [0.22, -0.18]]) person(B, dx, dz, v + dx * 97 + dz * 31, 0.012, mix(v + dx * 50) & 1 ? '#ff8c1a' : '#e6f23a');
    B.box('plain', 0.07, 0.04, 0.05, 0.36, 0.012, -0.02, '#f2c43d');                 // tug
    for (let k = 0; k < 2; k++) {
      B.box('plain', 0.07, 0.015, 0.05, 0.36, 0.022, -0.1 - k * 0.08, '#5d646b');     // baggage carts
      B.box('plain', 0.05, 0.03, 0.04, 0.36, 0.037, -0.1 - k * 0.08, pick(['#3a78c2', '#d9433a', '#2e8b57', '#8a5a34'], v + k, 2));
    }
    for (const dx of [-0.32, 0.32]) B.cyl(0.004, 0.012, 0.03, dx, 0.012, 0.3, '#ff6a1a', 5); // cones
  });
}

// Stage 2 (7x5): one long runway, a terminal with two piers, tower, hangar, car park.
function airportMid(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 5, 0, 0, 0, '#86b05e');
  runway(B, -1.75, 6.8, 0.72, 0);
  B.box('plain', 5.6, 0.012, 0.26, 0, 0, -0.95, '#666a71');                       // taxiway
  for (const x of [-2.6, 0, 2.6]) B.box('plain', 0.24, 0.012, 0.6, x, 0, -1.3, '#666a71');
  B.box('plain', 4.6, 0.012, 1.15, 0.2, 0, 0.0, '#a9adb3');                       // apron
  terminal(B, 0.4, 1.3, 3.0, 0.6, '#e4e6e8', [-0.4, 1.2], v);
  ctrlTower(B, 2.75, 0.9, 1.35);
  B.box('plain', 1.1, 0.4, 0.85, -2.65, 0, 0.45, '#b8c0c8');                       // hangar
  B.gable(1.14, 0.22, 0.89, -2.65, 0.4, 0.45, '#8e98a2');
  B.box('plain', 0.02, 0.32, 0.65, -2.09, 0, 0.45, '#6f7881');
  carPark(B, 0.4, 2.15, 3.6, 0.55, v);
  B.box('plain', 5.0, 0.012, 0.22, 0.2, 0, 1.75, '#5d6168');                      // kerb road
  plane(B, 0.45, -0.15, 0);                                                        // a jet at the gate
  groundCrew(B, 0.45, -0.15, 0, v);
  meshFence(B, -3.45, 1.62, -1.1, 1.62); meshFence(B, 1.9, 1.62, 3.45, 1.62);        // airside fence; the way through is the terminal
  smallPlane(B, -0.75, -0.2, 0, pick(['#2f6db5', '#d9302a', '#3aa776'], v, 1));     // small planes at the gate
  smallPlane(B, -2.5, 0.1, 0, pick(['#f2c43d', '#d9302a', '#2f6db5'], v, 2));        // and by the hangar
}

// Helipad: a concrete pad with a yellow ring and a white H, maybe a helicopter.
function helipad(B, x, z, s, v, y = 0) {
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
function placed(B, ox, oz, rot, fn) {
  const add = B.add, c = Math.cos(rot), s = Math.sin(rot);
  B.add = (mat, geo, color, x, y, z, rotY = 0) => add.call(B, mat, geo, color, ox + x * c + z * s, y, oz - x * s + z * c, rotY + rot);
  try { fn(); } finally { B.add = add; }
}

// People, vehicles and animals come from figures.js (one definition for the whole
// city); this is the drawer they draw into a building with.
function figD(B) {
  return B.fig || (B.fig = {
    box: (w, h, d, x, y, z, c, rot = 0) => B.box('plain', w, h, d, x, y, z, c, rot ? { rot } : {}),
    cyl: (rt, rb, h, x, y, z, c) => B.cyl(rt, rb, h, x, y, z, c, 8),
    sphere: (r, x, y, z, c) => B.sphere(r, x, y, z, c),
    beam: (x1, y1, z1, x2, y2, z2, r, c) => B.beam(x1, y1, z1, x2, y2, z2, r, c, 4),
    at: (x, z, rot, fn) => placed(B, x, z, rot, fn),
  });
}
const fig = (f) => (B, ...a) => f(figD(B), ...a);
const person = fig(F.person), seated = fig(F.seated), car = fig(F.car), van = fig(F.van), bus = fig(F.bus), truck = fig(F.truck);
const fireEngine = fig(F.fireEngine), raceCar = fig(F.raceCar), kart = fig(F.kart);
const kiosk = fig(F.kiosk), outdoorGym = fig(F.outdoorGym), foodCart = fig(F.foodCart), forklift = fig(F.forklift);
const dog = fig(F.dog), cat = fig(F.cat), elephant = fig(F.elephant), giraffe = fig(F.giraffe), zebra = fig(F.zebra), lion = fig(F.lion);
const alligator = fig(F.alligator), monkey = fig(F.monkey), gorilla = fig(F.gorilla), rhino = fig(F.rhino), leopard = fig(F.leopard);
const seaLion = fig(F.seaLion), penguin = fig(F.penguin), horse = fig(F.horse);

// Windsock: a striped cone on a pole, blowing with the wind.
function windsock(B, x, z, a = 0.6) {
  B.cyl(0.012, 0.015, 0.4, x, 0, z, '#9aa3ab', 5);
  for (let k = 0; k < 4; k++) {
    const r0 = 0.045 - k * 0.008, d = 0.06 + k * 0.06;
    B.beam(x + Math.cos(a) * (d - 0.06), 0.38 - k * 0.012, z + Math.sin(a) * (d - 0.06), x + Math.cos(a) * d, 0.38 - (k + 1) * 0.012, z + Math.sin(a) * d, r0, k % 2 ? '#f4f4f4' : '#f07a28', 8);
  }
}
// Radar: a lattice mast with a turning antenna bar and a radome beside it.
function radar(B, x, z) {
  B.cyl(0.18, 0.22, 0.1, x, 0, z, '#cfcbc3', 10);
  for (const dx of [-0.07, 0.07]) for (const dz of [-0.07, 0.07]) B.box('plain', 0.02, 0.55, 0.02, x + dx, 0.1, z + dz, '#d8d8d8');
  for (let k = 1; k < 5; k++) B.box('plain', 0.16, 0.015, 0.16, x, 0.1 + k * 0.12, z, '#c9c6bf');
  B.box('plain', 0.5, 0.12, 0.03, x, 0.68, z, '#e8e8e8', { rot: 0.7 });
  B.box('plain', 0.04, 0.04, 0.04, x, 0.65, z, '#5d6b78');
  B.cyl(0.16, 0.16, 0.12, x + 0.45, 0, z + 0.1, '#e8e6e1', 12);
  B.sphere(0.16, x + 0.45, 0.12, z + 0.1, '#f4f4f4');
}

// Stage 3 (7x11): the international airport. Two crossing runways: a long main
// runway down the length of the site and a shorter one across it near the back.
// A long terminal with four piers along the long side, the apron in front of it.
// Inside the field: helipads, radar, fire station, windsocks, ILS aerials.
// Landside at the front, joined to the street: an access road down the side to
// the terminal, a car park building, surface parking, a hotel, a rail link and
// a cargo shed.
function airportMega(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 11, 0, 0, 0, '#86b05e');
  placed(B, -2.3, -1.15, Math.PI / 2, () => runway(B, 0, 8.3, 0.72, 0));       // main runway, z -5.3 .. 3.0
  placed(B, -1.2, -3.8, 0, () => runway(B, 0, 4.4, 0.56, 1));                  // crossing runway, x -3.4 .. 1.0
  B.box('plain', 0.24, 0.012, 6.2, -1.1, 0, -0.3, '#666a71');                  // taxiway beside the main runway
  for (const z of [-2.5, -0.3, 2.0]) B.box('plain', 0.8, 0.012, 0.22, -1.55, 0, z, '#666a71');
  B.box('plain', 3.0, 0.012, 5.8, 0.6, 0, -0.3, '#a9adb3');                    // apron
  for (const z of [-2.1, -0.75, 0.6, 1.95]) B.box('plain', 1.1, 0.004, 0.012, 0.6, 0.012, z, '#f2d24a'); // stand lines
  placed(B, 2.65, -0.3, Math.PI / 2, () => terminal(B, 0, 0, 5.6, 1.0, '#e4e6e8', [-2.1, -0.7, 0.7, 2.1], v)); // long terminal
  for (const z of [-2.4, -1.0, 0.4, 1.8]) {                                     // at the gates: jets and small planes
    if (z === -1.0 || z === 1.8) smallPlane(B, 0.4, z, Math.PI / 2, pick(['#2f6db5', '#d9302a', '#3aa776'], v + z * 10, 1));
    else { plane(B, 0.55, z, Math.PI / 2, 1.0); groundCrew(B, 0.55, z, Math.PI / 2, v + z * 10); }
  }
  plane(B, -2.3, -1.6, 0, 1.25);                                                // taking off
  plane(B, 0.2, -3.8, -Math.PI / 2, 1.0);                                       // landing on the crossing runway
  plane(B, -1.1, 1.0, Math.PI, 0.9);                                            // taxiing
  // Airfield inside: helipads, radar, fire station, windsocks, ILS aerials.
  helipad(B, 1.9, -4.85, 0.62, v + 1);
  helipad(B, 2.8, -4.85, 0.62, v + 2);
  B.box('plain', 1.2, 0.3, 0.5, 2.35, 0, -3.95, '#d9302a');                     // fire station
  B.box('plain', 1.24, 0.04, 0.54, 2.35, 0.3, -3.95, '#e8e6e1');
  for (let k = 0; k < 3; k++) B.box('plain', 0.24, 0.22, 0.01, 1.95 + k * 0.4, 0, -3.695, '#f2f2ee');
  radar(B, 0.0, -4.95);
  windsock(B, -1.65, 2.75, 0.6);
  windsock(B, -3.2, -4.6, 0.6);
  windsock(B, 1.25, -3.25, 0.6);
  for (let k = 0; k < 5; k++) B.box('plain', 0.03, 0.12, 0.03, -2.6 + k * 0.15, 0, 3.3, '#e8e8e8'); // ILS aerials past the runway end
  for (let k = 0; k < 2; k++) B.box('plain', 0.03, 0.03, 0.03, -2.3, 0.02, 3.55 + k * 0.12, '#ffcf4a'); // approach lights
  // Airside fence: round the runway end and the approach lights, across to the
  // terminal (which passengers walk through), and behind the terminal to the back.
  meshFence(B, -3.45, 3.78, -1.0, 3.78);
  meshFence(B, -1.0, 3.78, -1.0, 2.6);
  meshFence(B, -1.0, 2.6, 2.15, 2.6);
  meshFence(B, 3.15, -3.1, 3.15, -5.45);
  // Control tower, clear of everything, between the apron and the landside.
  ctrlTower(B, 0.0, 3.05, 2.5);
  B.box('plain', 0.5, 0.25, 0.4, 0.0, 0, 3.05, '#e8e6e1');
  // Access road from the street (front edge) down the side to the terminal kerb.
  B.box('plain', 0.36, 0.012, 8.5, 3.25, 0, 1.25, '#5d6168');
  for (let i = 0; i < 20; i++) B.box('plain', 0.012, 0.004, 0.15, 3.25, 0.013, -2.7 + i * 0.4, '#f2f2ee');
  B.box('plain', 4.3, 0.012, 0.3, 1.25, 0, 5.3, '#5d6168');                     // road along the front, to the cargo shed
  B.box('plain', 0.3, 0.012, 0.9, 1.2, 0, 4.85, '#5d6168');                      // car park entrance
  B.box('plain', 0.3, 0.012, 0.3, 2.95, 0, 3.9, '#5d6168');                      // garage ramp to the access road
  carPark(B, 2.1, 3.9, 1.5, 1.0, v, 4);                                           // car park building
  carPark(B, 0.2, 4.3, 1.6, 0.8, v + 3);                                          // surface parking
  B.box('glass', 0.7, 1.9, 0.6, 2.1, 0, 2.95, '#9fc4dc', { cell: 0.2, floorH: 0.22 }); // hotel
  B.box('plain', 0.74, 0.08, 0.64, 2.1, 1.9, 2.95, '#6f7378');
  B.box('plain', 0.012, 0.1, 0.4, 2.455, 1.7, 2.95, pick(['#d9302a', '#2f6db5', '#f2c43d'], v));
  B.box('glass', 0.9, 0.3, 0.45, 1.15, 0, 3.0, '#bcd6ea', { cell: 0.2, floorH: 0.15 }); // rail link station
  B.beam(0.7, 0.3, 3.0, 1.6, 0.3, 3.0, 0.22, '#d6dde3', 10);
  B.box('plain', 1.0, 0.4, 1.1, -2.4, 0, 4.4, '#8f9aa4');                        // cargo shed and trucks
  B.gable(1.04, 0.14, 1.14, -2.4, 0.4, 4.4, '#5f6a74');
  B.box('plain', 1.0, 0.012, 0.6, -1.4, 0, 4.6, '#a9adb3');
  for (let k = 0; k < 3; k++) truck(B, -1.6 + k * 0.3, 4.6, 0, pick(IND_TRUCKS, v + k, 1));
}

// Stage 3 (7x7): two parallel runways, two terminals with piers, a tall tower,
// cargo hangars, fuel tanks, multi-storey car parks and lots of planes.
function airportIntl(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#86b05e');
  runway(B, -2.95, 6.9, 0.64, 0);
  runway(B, -1.5, 6.9, 0.64, 1);
  B.box('plain', 6.2, 0.012, 0.22, 0, 0, -2.22, '#666a71');                       // taxiway between the runways
  B.box('plain', 6.2, 0.012, 0.24, 0, 0, -0.75, '#666a71');                       // taxiway in front
  for (const x of [-3.0, -1.0, 1.0, 3.0]) { B.box('plain', 0.22, 0.012, 1.3, x, 0, -1.5, '#666a71'); B.box('plain', 0.22, 0.012, 0.6, x, 0, -2.6, '#666a71'); }
  B.box('plain', 5.8, 0.012, 1.5, 0, 0, 0.15, '#a9adb3');                        // apron
  for (let i = 0; i < 9; i++) B.box('plain', 0.012, 0.004, 0.7, -2.4 + i * 0.6, 0.012, 0.1, '#f2d24a'); // stand lines
  terminal(B, -1.55, 1.75, 2.4, 0.7, '#e4e6e8', [-2.2, -0.9], v);
  terminal(B, 1.55, 1.75, 2.4, 0.7, '#d6dde3', [0.9, 2.2], v + 1);
  B.box('glass', 0.7, 0.3, 0.45, 0, 0, 1.85, '#bfdcef', { cell: 0.2, floorH: 0.15 }); // link between the terminals
  B.box('plain', 0.74, 0.04, 0.49, 0, 0.3, 1.85, '#e4e6e8');
  ctrlTower(B, 0, 1.25, 1.9);
  for (const z of [-0.2, 0.75]) {                                                 // cargo hangars
    B.box('plain', 0.62, 0.38, 0.8, -3.1, 0, z, '#b8c0c8');
    gableRoof(B, { w: 0.66, d: 0.84, h: 0.2, ridge: 'z' }, -3.1, 0.38, z, '#8e98a2');
  }
  for (let k = 0; k < 3; k++) { B.cyl(0.15, 0.15, 0.22, 3.15, 0, -0.35 + k * 0.38, '#e8e6e1', 12); B.cyl(0.15, 0.15, 0.015, 3.15, 0.22, -0.35 + k * 0.38, '#c94a3a', 12); } // fuel
  B.box('plain', 6.6, 0.012, 0.28, 0, 0, 2.4, '#5d6168');                        // kerb road
  for (let i = 0; i < 16; i++) B.box('plain', 0.15, 0.004, 0.015, -3.0 + i * 0.4, 0.013, 2.4, '#f2f2ee');
  carPark(B, -1.6, 3.05, 2.4, 0.7, v, 3);
  carPark(B, 1.6, 3.05, 2.4, 0.7, v + 7, 3);
  B.box('plain', 0.5, 0.012, 0.9, 0, 0, 3.0, '#6c7077');                         // access road in the middle
  // One plane at each pier, jets and small planes taking turns; a free gate beside it.
  [-2.2, -0.9, 0.9, 2.2].forEach((x, i) => {
    const s = (v >>> i) & 1 ? 1 : -1;
    if (i % 2) smallPlane(B, x + s * 0.3, 0.1, 0, pick(['#2f6db5', '#d9302a', '#3aa776', '#f2c43d'], v + i, 1));
    else { plane(B, x + s * 0.3, 0.25, 0, 0.95); groundCrew(B, x + s * 0.3, 0.25, 0, v + i); }
  });
  meshFence(B, -3.45, 2.14, -2.75, 2.14); meshFence(B, 2.75, 2.14, 3.45, 2.14);    // airside fence either side of the terminals
  smallPlane(B, -3.05, 1.5, 0, '#d9302a');
  plane(B, 1.8, -1.5, Math.PI / 2, 1.15);                                          // taking off
  helipad(B, 3.1, 1.3, 0.55, v + 1);
}

// Stage 1 (7x3): an airfield with one runway, a small terminal and a hangar.
function airfield(B) {
  // Footprint 7 x 3: runway along x at the back, apron and terminal at the front.
  B.box('plain', 6.8, 0.015, 0.72, 0, 0, -0.85, '#5b5f66');
  for (let i = 0; i < 12; i++) B.box('plain', 0.24, 0.005, 0.04, -2.9 + i * 0.53, 0.015, -0.85, '#f4f4f4');
  for (const x of [-3.2, 3.2]) for (let k = 0; k < 4; k++) B.box('plain', 0.18, 0.005, 0.05, x, 0.015, -1.08 + k * 0.15, '#f4f4f4');
  B.box('plain', 4.4, 0.012, 0.3, 0, 0, -0.18, '#6c7077');                       // taxiway
  B.box('plain', 4.2, 0.012, 0.75, 0, 0, 0.55, '#a9adb3');                       // apron
  B.box('glass', 1.3, 0.36, 0.5, 1.3, 0, 1.15, '#bfdcef', { cell: 0.25, floorH: 0.18 }); // terminal
  B.box('plain', 1.4, 0.06, 0.6, 1.3, 0.36, 1.15, '#e4e6e8');
  B.box('plain', 0.12, 0.08, 0.4, 0.75, 0.16, 0.75, '#d0d4d8');                 // jet bridge
  B.cyl(0.08, 0.1, 1.1, 2.6, 0, 1.1, '#e8e6e1', 10);                             // control tower
  B.cyl(0.2, 0.16, 0.18, 2.6, 1.1, 1.1, '#5f87a8', 10);
  B.cyl(0.22, 0.22, 0.04, 2.6, 1.28, 1.1, '#d8d8d8', 10);
  B.box('plain', 1.0, 0.36, 0.8, -2.6, 0, 0.9, '#b8c0c8');                       // hangar
  B.gable(1.04, 0.2, 0.84, -2.6, 0.36, 0.9, '#8e98a2');
  B.box('plain', 0.02, 0.3, 0.6, -2.09, 0, 0.9, '#6f7881');
  plane(B, 0.35, 0.6, Math.PI / 2);
  smallPlane(B, -0.75, 0.6, Math.PI / 2, '#2f6db5');
  plane(B, -1.6, -0.85, Math.PI / 2, 1.1);
}

// Big power station on 7x3 tiles: four huge cooling towers, a turbine hall,
// two tall chimneys, a coal yard with a conveyor and a transformer yard.
function powerstation(B, b) {
  const v = b.v;
  if (!b.core) B.box('plain', 7, 0.01, 3, 0, 0, 0, '#a9a59c');
  for (let k = 0; k < 4; k++) {                                                    // cooling towers along the back
    const x = -2.7 + k * 1.25, z = -0.55;
    B.cyl(0.42, 0.58, 0.95, x, 0, z, '#d9d6cf', 20);
    B.cyl(0.46, 0.42, 0.7, x, 0.95, z, '#d9d6cf', 20);
    B.cyl(0.42, 0.42, 0.02, x, 1.65, z, '#6d6a66', 20);
    if ((v >>> k) & 1) for (let p = 0; p < 3; p++) B.sphere(0.3 - p * 0.05, x + p * 0.12, 1.85 + p * 0.25, z, '#f2f2f0'); // steam
  }
  B.box('plain', 2.6, 0.7, 0.8, 1.6, 0, 0.9, '#8d98a3');                            // turbine hall
  B.box('plain', 2.64, 0.06, 0.84, 1.6, 0.7, 0.9, '#5f6a74');
  B.box('plain', 1.0, 1.0, 0.7, 0.0, 0, 0.9, '#7f8a95');                            // boiler house
  B.box('plain', 1.04, 0.06, 0.74, 0.0, 1.0, 0.9, '#5f6a74');
  for (const x of [-0.65, -0.3]) {
    B.cyl(0.1, 0.13, 2.6, x, 0, 0.9, '#c9c4bb', 12);
    for (let k = 0; k < 2; k++) B.cyl(0.105, 0.105, 0.14, x, 2.0 + k * 0.3, 0.9, '#c94a3a', 12);
  }
  for (let k = 0; k < 3; k++) B.cyl(0.3 - k * 0.08, 0.36 - k * 0.08, 0.2, -2.6 + k * 0.05, k * 0.2, 0.9, '#2b2b2b', 10); // coal heap
  B.beam(-2.2, 0.55, 0.9, -0.5, 0.95, 0.9, 0.05, '#7a7f84');                          // conveyor
  B.box('plain', 0.56, 0.012, 1.1, 3.2, 0, 0.85, '#9a9a92');                            // transformer yard, beside the hall, inside the lot
  for (let i = 0; i < 4; i++) B.box('plain', 0.16, 0.16, 0.14, 3.07 + (i % 2) * 0.26, 0.012, 0.55 + (i >> 1) * 0.3, '#6f7a84');
  for (const x of [3.05, 3.35]) { B.box('plain', 0.03, 0.5, 0.03, x, 0, 1.2, '#9aa3ab'); B.box('plain', 0.3, 0.02, 0.02, x, 0.48, 1.2, '#9aa3ab'); }
}

// Power plant complex on 7x7 tiles: the 7x3 station at the back, and in front
// two giant cooling towers, a second turbine hall, a coal yard with a stacker,
// a big switchyard and the control building.
function powerComplex(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#a9a59c');
  placed(B, 0, -2, 0, () => powerstation(B, { ...b, w: 7, h: 3, core: true }));
  for (const [k, x] of [[0, -2.35], [1, -0.13]]) {                                 // giant cooling towers, apart (base radius 1)
    const z = 1.2;
    B.cyl(0.75, 1.0, 1.6, x, 0, z, '#d9d6cf', 24);
    B.cyl(0.8, 0.75, 1.1, x, 1.6, z, '#d9d6cf', 24);
    B.cyl(0.75, 0.75, 0.02, x, 2.7, z, '#6d6a66', 24);
    if (!((v >>> (k + 5)) & 1) || k === 0) for (let p = 0; p < 4; p++) B.sphere(0.5 - p * 0.07, x + p * 0.18, 3.0 + p * 0.38, z, '#f2f2f0');
  }
  B.box('plain', 2.0, 0.8, 0.9, 2.2, 0, 0.6, '#8d98a3');                            // second turbine hall
  B.box('plain', 2.04, 0.06, 0.94, 2.2, 0.8, 0.6, '#5f6a74');
  B.cyl(0.14, 0.18, 3.4, 1.4, 0, 1.4, '#c9c4bb', 12);                                // tall chimney
  for (let k = 0; k < 3; k++) B.cyl(0.145, 0.145, 0.16, 1.4, 2.4 + k * 0.4, 1.4, '#c94a3a', 12);
  B.box('plain', 3.6, 0.012, 1.1, 1.6, 0, 2.85, '#9a9a92');                          // switchyard
  for (let i = 0; i < 6; i++) B.box('plain', 0.22, 0.22, 0.2, 0.2 + i * 0.55, 0.012, 2.6, '#6f7a84');
  for (let i = 0; i < 7; i++) { const x = 0.0 + i * 0.55; B.box('plain', 0.04, 0.7, 0.04, x, 0, 3.15, '#9aa3ab'); B.box('plain', 0.45, 0.025, 0.025, x, 0.68, 3.15, '#9aa3ab'); }
  for (let k = 0; k < 4; k++) B.cyl(0.4 - k * 0.09, 0.5 - k * 0.09, 0.18, -2.4 + k * 0.03, k * 0.18, 2.9, '#2b2b2b', 12); // coal yard
  B.box('plain', 0.1, 0.5, 0.1, -1.3, 0, 2.9, '#e0a030');                             // stacker
  B.beam(-1.3, 0.5, 2.9, -2.2, 0.75, 2.9, 0.04, '#e0a030');
  B.box('wall', 0.8, 0.4, 0.5, -0.8, 0, 2.78, '#e8e4da', { cell: 0.18, floorH: 0.2 }); // control building, clear of the towers
  B.box('plain', 0.84, 0.04, 0.54, -0.8, 0.4, 2.78, '#5f6a74');
}

// Ballpark on 7x7 tiles: a baseball diamond with the stands wrapped round home
// plate (front), an outfield wall, a big scoreboard, light towers, the
// entrance plaza and parking.
function ballpark(B, b) {
  const v = b.v, seat = pick(['#2f6db5', '#c22f2f', '#1f6a4a'], v);
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#d8d1c3');
  const hx = 0, hz = 1.9, R = 3.6;                                                  // home plate, outfield radius
  for (let i = 0; i < 18; i++) {                                                     // outfield grass fan
    const a0 = -Math.PI * 0.75 + (i / 18) * Math.PI * 0.5, a1 = a0 + Math.PI * 0.5 / 18;
    const am = (a0 + a1) / 2, w = 2 * R * Math.sin((a1 - a0) / 2) + 0.02;
    B.box('plain', w, 0.012, R, hx + Math.cos(am) * R / 2, 0.006, hz + Math.sin(am) * R / 2, i % 2 ? '#5ea844' : '#68b44c', { rot: -am - Math.PI / 2 });
  }
  B.box('plain', 1.45, 0.016, 1.45, hx, 0.008, hz - 1.0, '#c99a62', { rot: Math.PI / 4 });   // infield dirt
  B.box('plain', 1.0, 0.02, 1.0, hx, 0.01, hz - 1.0, '#68b44c', { rot: Math.PI / 4 });         // infield grass
  B.cyl(0.1, 0.1, 0.03, hx, 0.01, hz - 1.0, '#c99a62', 10);                         // pitcher's mound
  for (const [dx, dz] of [[0, 0], [0.71, -0.71], [0, -1.42], [-0.71, -0.71]]) B.box('plain', 0.06, 0.03, 0.06, hx + dx, 0.012, hz + dz, '#f4f4f4');
  for (const s of [-1, 1]) B.box('plain', 0.012, 0.005, R, hx + s * R / 2 * Math.SQRT1_2, 0.02, hz - R / 2 * Math.SQRT1_2, '#f4f4f4', { rot: s * Math.PI / 4 }); // foul lines
  for (let i = 0; i < 16; i++) {                                                     // outfield wall
    const a = -Math.PI * 0.75 + ((i + 0.5) / 16) * Math.PI * 0.5;
    B.box('plain', 2 * R * Math.sin(Math.PI / 64) + 0.03, 0.18, 0.05, hx + Math.cos(a) * R, 0, hz + Math.sin(a) * R, '#1f4a33', { rot: -a - Math.PI / 2 });
  }
  for (let t = 0; t < 3; t++) {                                                      // stands, three tiers rising outwards
    const o = 0.32 + t * 0.3, hgt = 0.12 + t * 0.18, col = t % 2 ? '#e8e6e1' : seat;
    for (const s of [-1, 1]) {                                                       // along both foul lines
      const a = s > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4, dx = Math.cos(a), dz = Math.sin(a);
      const nx = s * Math.SQRT1_2, nz = Math.SQRT1_2, tm = 1.65;
      B.box('plain', 2.3, hgt, 0.3, hx + dx * tm + nx * o, 0, hz + dz * tm + nz * o, col, { rot: -a });
    }
    for (let i = 0; i < 8; i++) {                                                    // round behind home plate
      const a = Math.PI / 4 + ((i + 0.5) / 8) * Math.PI / 2, r = o + 0.12;
      B.box('plain', 2 * r * Math.sin(Math.PI / 32) + 0.05, hgt, 0.3, hx + Math.cos(a) * r, 0, hz + Math.sin(a) * r, col, { rot: -a - Math.PI / 2 });
    }
  }
  B.box('plain', 0.9, 0.22, 0.3, hx, 0.48, hz + 1.12, '#3a3f45');                 // press box over the top tier
  const team = pick(['#f2f2ee', '#2f6db5', '#c22f2f'], v, 4);
  for (const [x, z] of [[0, 0.9], [0, 2.0], [0.62, 1.22], [-0.62, 1.22], [0.25, 0.5], [-0.3, 0.55], [0, -0.3], [1.3, 0.0], [-1.3, 0.0]]) person(B, hx + x, z, v + x * 99, 0.02, team); // fielders
  person(B, hx + 0.08, hz + 0.02, v + 5, 0.02, '#2b3440');                           // batter
  for (let t = 0; t < 3; t++) {                                                        // the crowd on the stands
    const o = 0.32 + t * 0.3, hgt = 0.12 + t * 0.18;
    for (const s of [-1, 1]) {
      const a = s > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4, dx = Math.cos(a), dz = Math.sin(a), nx = s * Math.SQRT1_2, nz = Math.SQRT1_2;
      for (let i = 0; i < 24; i++) {
        if (hashN(v, i * 7 + t * 3 + s) % 5 === 0) continue;
        const tm = 0.6 + i * 0.09;
        seated(B, hx + dx * tm + nx * o, hz + dz * tm + nz * o, v + i * 13 + t, hgt);
      }
    }
  }
  B.box('plain', 1.6, 0.9, 0.12, 0, 0, -2.25, '#2b2f35');                            // scoreboard
  B.box('plain', 1.4, 0.6, 0.01, 0, 0.22, -2.185, '#3a6a4a');
  for (const [x, z] of [[-2.9, -0.3], [2.9, -0.3], [-2.6, 2.8], [2.6, 2.8]]) {       // light towers
    B.cyl(0.03, 0.045, 1.7, x, 0, z, '#9aa3ab', 6);
    B.box('plain', 0.4, 0.22, 0.05, x, 1.7, z, '#f4f2e8');
  }
  for (let k = 0; k < 8; k++) B.box('plain', 0.008, 0.6, 0.12, -2.8 + k * 0.8, 0, 3.35, pick(BRIGHT, v + k, 3)); // flags at the plaza
  carPark(B, -2.4, -2.9, 2.0, 0.8, v);
  carPark(B, 2.4, -2.9, 2.0, 0.8, v + 4);
}

// Power plant: cooling towers, a turbine hall and a chimney; the 3x3 one has
// three bigger towers, two chimneys and a transformer yard.
function powerplant(B, b) {
  if (layout(b).area >= 49) return powerComplex(B, b);
  if (layout(b).area >= 21) return powerstation(B, b);
  const big = b.w >= 3, k = big ? 1.35 : 1;
  const towers = big ? [[-0.85, -0.75], [0.1, -0.8], [0.93, -0.7]] : [[-0.45, -0.4], [0.4, -0.45]];
  for (const [x, z] of towers) {
    B.cyl(0.3 * k, 0.42 * k, 0.7 * k, x, 0, z, '#d9d6cf', 16);
    B.cyl(0.33 * k, 0.3 * k, 0.5 * k, x, 0.7 * k, z, '#d9d6cf', 16);
    B.cyl(0.3 * k, 0.3 * k, 0.02, x, 1.2 * k, z, '#6d6a66', 16);
  }
  const hz = big ? 0.55 : 0.5;
  B.box('plain', big ? 1.6 : 1.1, 0.45, 0.55, big ? -0.5 : -0.1, 0, hz, '#8d98a3');
  B.box('plain', big ? 1.62 : 1.12, 0.05, 0.57, big ? -0.5 : -0.1, 0.45, hz, '#5f6a74');
  for (const x of big ? [0.55, 0.8] : [0.7]) {
    B.cyl(0.07 * k, 0.09 * k, 1.6 * k, x, 0, hz + 0.05, '#c9c4bb', 10);
    B.cyl(0.075 * k, 0.075 * k, 0.1, x, 1.6 * k - 0.15, hz + 0.05, '#c94a3a', 10);
  }
  if (!big) return;
  B.box('plain', 0.9, 0.012, 0.5, 0.95, 0, 1.1, '#9a9a92');                        // transformer yard
  for (let i = 0; i < 3; i++) B.box('plain', 0.14, 0.14, 0.12, 0.7 + i * 0.25, 0.012, 1.0, '#6f7a84');
  for (const x of [0.7, 1.2]) {
    B.box('plain', 0.03, 0.4, 0.03, x, 0, 1.25, '#9aa3ab');
    B.box('plain', 0.3, 0.02, 0.02, x, 0.38, 1.25, '#9aa3ab');
  }
}

function university(B) {
  B.box('wall', 1.6, 0.66, 0.6, 0, 0, -0.9, '#d9c2a0', { cell: 0.22, floorH: 0.33 });
  B.box('plain', 1.64, 0.05, 0.64, 0, 0.66, -0.9, '#8f6f55');
  for (let i = 0; i < 6; i++) B.cyl(0.025, 0.025, 0.5, -0.5 + i * 0.2, 0.06, -0.55, '#f6f1e6', 8);
  B.box('plain', 1.2, 0.08, 0.16, 0, 0.56, -0.55, '#e8dcc6');
  B.cyl(0.22, 0.24, 0.2, 0, 0.71, -0.9, '#d9c2a0', 14);
  B.sphere(0.22, 0, 0.94, -0.9, '#6f8f8a');
  for (const x of [-1.05, 1.05]) {
    B.box('wall', 0.6, 0.6, 1.2, x, 0, 0.2, '#c98f6b', { cell: 0.2 });
    B.box('plain', 0.64, 0.05, 1.24, x, 0.6, 0.2, '#7d5a44');
  }
  B.box('plain', 0.14, 0.01, 1.6, 0, 0, 0.5, '#e4d6b0');
  B.box('plain', 1.4, 0.01, 0.14, 0, 0, 0.6, '#e4d6b0');
  B.cyl(0.18, 0.2, 0.06, 0, 0, 0.6, '#bdb5a6', 12);
}

// Big industry, merged from small lots: 2x2 and 3x3 plants. Front (+z) on the street.
function chimney(B, x, z, h, r) {
  B.cyl(r * 0.8, r, h, x, 0, z, '#c9c4bb', 12);
  for (let k = 0; k < 2; k++) B.cyl(r * 0.82 - k * 0.01, r * 0.82 - k * 0.01, h * 0.06, x, h * (0.78 + k * 0.12), z, '#c94a3a', 12);
}
function bigTank(B, x, z, r, h, color = '#eceae4') {
  B.cyl(r, r, h, x, 0, z, color, 24);
  B.cyl(r, r * 0.94, h * 0.08, x, h, z, '#c9c6bf', 24);
  for (let k = 0; k < 10; k++) {                                                   // spiral stair
    const a = (k / 10) * Math.PI * 1.4, y = (k / 10) * h;
    B.box('plain', 0.06, 0.012, 0.03, x + Math.cos(a) * (r + 0.02), y, z + Math.sin(a) * (r + 0.02), '#8d949b', { rot: -a });
  }
}
function pipeRack(B, x1, z1, x2, z2, y) {
  for (const o of [0, 0.04]) B.beam(x1, y + o, z1, x2, y + o, z2, 0.012, o ? '#d1a043' : '#8d949b');
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.3));
  for (let k = 0; k <= n; k++) B.box('plain', 0.02, y, 0.02, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, '#8d949b');
}
const IND_TRUCKS = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#f2f2f2'];
function windTurbine(B, x, z, h, L, spin) {
  B.cyl(0.04, 0.075, h, x, 0, z, '#f2f3f4', 10);
  B.box('plain', 0.12, 0.12, 0.28, x, h - 0.02, z - 0.02, '#e8eaec');
  B.sphere(0.04, x, h + 0.04, z + 0.09, '#e8eaec');
  for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * Math.PI * 2;
    B.beam(x, h + 0.04, z + 0.1, x + Math.cos(a) * L, h + 0.04 + Math.sin(a) * L, z + 0.1, 0.05, '#f4f5f6', 4);
  }
}
function solarRows(B, x0, z0, w, d, rows) {
  for (let r = 0; r < rows; r++) {
    const z = z0 - d / 2 + (r + 0.5) * d / rows;
    B.box('plain', w, 0.025, d / rows * 0.6, x0, 0.07, z, '#24385a', { rot: 0 });
    B.box('plain', w, 0.004, d / rows * 0.6, x0, 0.096, z, '#3d5f8f');
    for (let k = 0; k < Math.max(2, Math.round(w / 0.35)); k++) B.box('plain', 0.015, 0.07, 0.015, x0 - w / 2 + 0.05 + k * (w - 0.1) / Math.max(1, Math.round(w / 0.35) - 1), 0, z, '#8d949b');
  }
}

// Open container yard on w x w tiles (2 or 3): a paved yard with stacked shipping
// containers, an open-sided shed (a roof on posts) at the back, forklifts and trucks;
// the 3x3 also has a gantry crane over one block. Front (+z) on the street.
function containerYard(B, w, v) {
  const h = w / 2, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1', '#c4703a'];
  B.box('plain', w - 0.04, 0.012, w - 0.04, 0, 0, 0, '#8d9198');
  // The shed: a roof on posts along the back, a few stacks under it.
  const sz = -h + 0.38;
  for (let k = 0; k <= Math.round(w * 2.5); k++) for (const t of [-1, 1]) B.box('plain', 0.03, 0.42, 0.03, -h + 0.12 + k * (w - 0.24) / Math.round(w * 2.5), 0.012, sz + t * 0.24, '#8c939a');
  B.box('plain', w - 0.12, 0.03, 0.58, 0, 0.43, sz, '#6d7780');
  for (let k = 0; k < Math.round(w * 2); k++) if (mix(v + k * 31) % 3) B.box('plain', 0.3, 0.11, 0.12, -h + 0.35 + k * 0.42, 0.012, sz + ((k % 2) ? 0.08 : -0.08), cc[(k + v) % cc.length]);
  // Stacks in the yard: rows of containers (0.3 long, 0.12 wide, 0.11 high), one to
  // three high, in blocks with lanes between them; a lane is kept along the street.
  const z0 = sz + 0.42, z1 = h - 0.42, cols = Math.floor((w - 0.3) / 0.36);
  const blocks = [];
  for (let z = z0; z + 0.26 <= z1; z += 0.42) {
    blocks.push(z);
    for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
      const n = mix(v + Math.round(z * 100) * 7 + r * 131 + c * 17) % 4;            // 0 to 3 high
      for (let k = 0; k < n; k++) B.box('plain', 0.3, 0.11, 0.12, -h + 0.32 + c * 0.36, 0.012 + k * 0.11, z + r * 0.13, cc[(c * 3 + r + k * 5 + v) % cc.length]);
    }
  }
  // Forklifts in the lanes, trucks with a container on the street lane.
  for (let k = 0; k < Math.max(1, blocks.length); k++) {
    const z = (blocks[k] ?? z0) + 0.33, x = -h + 0.4 + rnd01(v, k + 5) * (w - 0.8);
    forklift(B, x, z, (mix(v + k) % 2 ? 0.5 : -0.5) * Math.PI, '#e0b13c', mix(v + k * 3) % 2 ? '#a07a4a' : null, 0.012);
  }
  for (let k = 0; k < w - 1; k++) truck(B, -h + 0.45 + k * 0.9, h - 0.2, Math.PI / 2, cc[(k * 2 + v) % cc.length], 0.012);
  if (w >= 3 && blocks.length) {                                                      // gantry crane over the first block
    const z = blocks[0] + 0.065, x = 0.2;
    for (const s of [-1, 1]) for (const t of [-1, 1]) B.box('plain', 0.04, 0.5, 0.04, x + s * 0.7, 0.012, z + t * 0.2, '#e0a030');
    for (const s of [-1, 1]) B.box('plain', 1.46, 0.05, 0.05, x, 0.5, z + s * 0.2, '#e0a030');
    B.box('plain', 0.12, 0.06, 0.45, x - 0.2, 0.46, z, '#3a3f45');                       // trolley
  }
}

function industry2(B, b) {
  const v = b.v, t16 = (v >>> 3) % 16, type = t16 === 6 ? 6 : t16 % 6;          // 1 in 16 is a solar farm
  if (t16 === 11 || t16 === 13) { look(B, 'Container yard'); return containerYard(B, 2, v); }   // 2 in 16
  if (type === 6) {                                                               // solar farm
    look(B, 'Solar farm');
    B.box('plain', 1.9, 0.01, 1.9, 0, 0, 0, '#a9b59a');
    solarRows(B, 0, -0.15, 1.8, 1.5, 6);
    B.box('plain', 0.3, 0.2, 0.2, 0.7, 0, 0.8, '#d8d6d0');
    B.box('plain', 0.2, 0.15, 0.15, 0.25, 0, 0.8, '#8d949b');
    return;
  }
  if (type === 7) {                                                               // pair of big wind turbines
    look(B, 'Wind turbines');
    windTurbine(B, -0.45, -0.35, 2.6, 0.9, (v & 7) * 0.4);
    windTurbine(B, 0.5, 0.4, 2.3, 0.8, (v & 7) * 0.4 + 1);
    B.box('plain', 0.3, 0.2, 0.25, 0.6, 0, -0.6, '#d8d6d0');
    return;
  }
  if (type === 0) {                                                               // one giant oil tank
    look(B, 'Giant oil tank');
    bigTank(B, -0.1, -0.1, 0.78, 0.6);
    B.box('plain', 1.9, 0.08, 0.08, 0, 0.04, 0.85, '#9aa3ab');
    pipeRack(B, 0.7, 0.6, 0.85, -0.8, 0.2);
  } else if (type === 1) {                                                        // tank farm
    look(B, 'Tank farm');
    for (const [x, z] of [[-0.48, -0.5], [0.48, -0.5], [-0.48, 0.5], [0.48, 0.5]]) bigTank(B, x, z, 0.36, 0.45, (v >> 5) & 1 ? '#eceae4' : '#d9dcd2');
    pipeRack(B, -0.95, 0.0, 0.95, 0.0, 0.18);
  } else if (type === 2) {                                                        // distribution warehouse
    look(B, 'Distribution warehouse');
    B.box('plain', 1.8, 0.5, 1.2, 0, 0, -0.3, pick(['#a8b0b8', '#b9a99a', '#9fb0a6', '#c4c0b6'], v, 3));
    B.box('plain', 1.84, 0.04, 1.24, 0, 0.5, -0.3, '#6d7780');
    for (let k = 0; k < 6; k++) {
      B.box('plain', 0.2, 0.26, 0.02, -0.75 + k * 0.3, 0, 0.31, '#5d646b');
      if (k % 2 === 0) truck(B, -0.75 + k * 0.3, 0.58, 0, pick(IND_TRUCKS, v + k, 1));
    }
    B.box('plain', 0.5, 0.06, 0.3, 0.6, 0.54, -0.5, '#8d949b');                      // roof plant
  } else if (type === 3) {                                                        // steel mill
    look(B, 'Steel mill');
    B.box('plain', 1.5, 0.6, 0.9, -0.2, 0, 0.0, '#7c6f66');
    B.gable(1.54, 0.2, 0.94, -0.2, 0.6, 0.0, '#5a4f48');
    B.box('plain', 1.1, 0.08, 0.18, -0.2, 0.78, 0.0, '#c9a24a');                      // roof lantern on the ridge
    B.gable(1.14, 0.06, 0.24, -0.2, 0.86, 0.0, '#5a4f48');
    chimney(B, 0.75, -0.55, 2.2, 0.12);
    chimney(B, 0.75, 0.15, 1.8, 0.1);
    B.box('plain', 0.5, 0.25, 0.4, -0.5, 0, 0.7, '#8a7a70');
  } else if (type === 4) {                                                        // chemical plant
    look(B, 'Chemical plant');
    for (const [x, z, h] of [[-0.6, -0.5, 1.6], [-0.3, -0.6, 2.0], [0.0, -0.5, 1.3]]) {
      B.cyl(0.09, 0.09, h, x, 0, z, '#e2e2dc', 10);
      for (let k = 1; k < 4; k++) B.cyl(0.11, 0.11, 0.02, x, h * k / 4, z, '#8d949b', 10);
    }
    for (const [x, z] of [[0.5, -0.5], [0.5, 0.45]]) { B.sphere(0.25, x, 0.36, z, '#eceae4'); for (const s of [-1, 1]) B.box('plain', 0.03, 0.2, 0.03, x + s * 0.15, 0, z, '#8d949b'); }
    pipeRack(B, -0.85, 0.05, 0.85, 0.05, 0.3);                                       // runs between the spheres
    pipeRack(B, -0.1, 0.05, -0.1, 0.8, 0.3);
    B.box('plain', 0.6, 0.3, 0.45, -0.55, 0, 0.55, '#c4c0b6');
  } else {                                                                        // cement works
    look(B, 'Cement works');
    for (let i = 0; i < 4; i++) { B.cyl(0.16, 0.16, 1.4, -0.65 + i * 0.36, 0, -0.55, '#cfccc4', 14); B.pyramid(0.16, 0.12, -0.65 + i * 0.36, 1.4, -0.55, '#a3a099', 14); }
    B.box('plain', 1.5, 0.12, 0.2, -0.1, 1.45, -0.55, '#8d949b');
    B.beam(0.65, 1.45, -0.55, 0.6, 0.1, 0.55, 0.05, '#7a7f84');                       // conveyor
    B.box('plain', 1.0, 0.45, 0.6, -0.35, 0, 0.45, '#b8b3a8');
    B.box('plain', 1.02, 0.04, 0.62, -0.35, 0.45, 0.45, '#6d6a66');
    B.cyl(0.25, 0.32, 0.25, 0.6, 0, 0.55, '#9a958c', 10);                              // gravel heap
  }
}

function industry3(B, b) {
  const v = b.v, type = (v >>> 3) % 4;
  if (mix(v + 7717) % 5 === 0) { look(B, 'Container yard'); return containerYard(B, 3, v); }  // 1 in 5
  if (type === 0) {                                                               // refinery
    look(B, 'Refinery');
    for (const [x, z, h] of [[-1.0, -0.9, 2.6], [-0.6, -1.0, 2.1], [-0.2, -0.9, 2.9], [-1.0, -0.4, 1.7]]) {
      B.cyl(0.12, 0.13, h, x, 0, z, '#e2e2dc', 12);
      for (let k = 1; k < 5; k++) B.cyl(0.15, 0.15, 0.025, x, h * k / 5, z, '#8d949b', 12);
    }
    B.cyl(0.04, 0.05, 3.2, 1.2, 0, -1.2, '#8d949b', 8);                                  // flare stack
    B.cyl(0.06, 0.02, 0.22, 1.2, 3.2, -1.2, '#f08a3c', 8);
    B.sphere(0.05, 1.2, 3.42, -1.2, '#ffd34a');
    for (const [x, z] of [[0.55, 0.1], [1.15, 0.1], [0.55, 0.9], [1.15, 0.9]]) bigTank(B, x, z, 0.32, 0.4);
    pipeRack(B, -1.3, -0.1, 1.3, -0.35, 0.3);
    pipeRack(B, -0.2, -0.3, -0.2, 1.2, 0.3);
    B.box('plain', 0.8, 0.3, 0.5, -0.8, 0, 0.8, '#c4c0b6');
  } else if (type === 1) {                                                        // logistics centre
    look(B, 'Logistics centre');
    B.box('plain', 2.7, 0.6, 1.9, 0, 0, -0.4, pick(['#a8b0b8', '#c4c0b6', '#9fb0a6'], v, 3));
    B.box('plain', 2.74, 0.04, 1.94, 0, 0.6, -0.4, '#6d7780');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) B.box('plain', 0.36, 0.02, 0.3, -1.05 + c * 0.42, 0.64, -1.1 + r * 0.42, '#2b3f5c'); // solar
    for (let k = 0; k < 9; k++) {
      B.box('plain', 0.2, 0.28, 0.02, -1.2 + k * 0.3, 0, 0.56, '#5d646b');
      if (k % 2 === 1) truck(B, -1.2 + k * 0.3, 0.85, 0, pick(IND_TRUCKS, v + k, 2));
    }
    B.box('plain', 2.7, 0.012, 0.6, 0, 0, 1.15, '#8d9198');
  } else if (type === 2) {                                                        // steelworks
    look(B, 'Steelworks');
    B.cyl(0.32, 0.4, 1.2, -0.9, 0, -0.8, '#6f6259', 14);                              // blast furnace
    B.cyl(0.22, 0.32, 1.0, -0.9, 1.2, -0.8, '#5a4f48', 14);
    B.cyl(0.08, 0.1, 0.9, -0.9, 2.2, -0.8, '#5a4f48', 8);
    for (const [x, z] of [[-0.35, -1.1], [-0.35, -0.5]]) B.cyl(0.18, 0.18, 1.3, x, 0, z, '#7c6f66', 12); // stoves
    B.beam(-0.9, 2.0, -0.8, 0.2, 0.3, -0.9, 0.06, '#7a7f84');                            // skip incline
    B.box('plain', 2.2, 0.75, 1.0, 0.2, 0, 0.55, '#7c6f66');
    B.gable(2.24, 0.25, 1.04, 0.2, 0.75, 0.55, '#5a4f48');
    chimney(B, 1.1, -0.7, 2.8, 0.14);
    chimney(B, 1.1, -0.2, 2.3, 0.12);
  } else {                                                                        // car factory
    look(B, 'Car factory');
    for (let k = 0; k < 2; k++) {
      const z = -0.95 + k * 0.85;
      B.box('plain', 2.6, 0.45, 0.75, 0, 0, z, '#d8d6d0');
      for (let i = 0; i < 8; i++) B.gable(0.34, 0.14, 0.75, -1.12 + i * 0.32, 0.45, z, i % 2 ? '#9fb8cc' : '#8d949b'); // sawtooth roof
    }
    B.box('plain', 0.7, 0.012, 0.65, 0.95, 0, 0.85, '#8d9198');                         // new cars waiting
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) car(B, 0.71 + c * 0.16, 0.71 + r * 0.28, pick(IND_TRUCKS, v + r, c));
    B.cyl(0.55, 0.55, 0.012, -0.6, 0, 0.85, '#55595f', 24);                             // test track
    B.cyl(0.42, 0.42, 0.016, -0.6, 0, 0.85, '#79a957', 24);
    car(B, -0.12, 0.85, '#d9302a', Math.PI / 2, 0.014);
    B.box('wall', 0.4, 0.5, 0.3, 0.3, 0, 0.5, '#c9c1b3', { cell: 0.14, floorH: 0.17 }); // offices, clear of the halls
  }
}

// Rail terminal on 7x3 tiles, straddling the end of the railway: the main line
// runs through the middle (drawn with the track) past covered platforms and a
// train; behind, a freight yard with sidings, container wagons, a gantry crane
// and a warehouse; in front, the station hall with a clock tower and the
// engine shed with a locomotive.
function railSiding(B, x1, x2, z) {
  for (const s of [-0.08, 0.08]) B.box('plain', x2 - x1, 0.02, 0.025, (x1 + x2) / 2, 0.02, z + s, '#6b6f75');
  for (let x = x1 + 0.1; x < x2; x += 0.2) B.box('plain', 0.05, 0.015, 0.24, x, 0.005, z, '#6b4a33');
}
// On 7x7 tiles the 7x3 terminal sits in the middle, astride the line; behind,
// a container depot and a maintenance depot; in front, a bus station, a
// taxi rank and a car park.
function railterminal(B, b) {
  if (layout(b).size === '7x7' && !b.core) {
    const v = b.v, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
    B.box('plain', 7, 0.008, 7, 0, 0, 0, '#a9a59c');
    railterminal(B, { ...b, w: 7, h: 3, core: true });
    for (const z of [-2.0, -2.4]) railSiding(B, -3.4, 0.4, z);                      // container depot
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) {
      const hgt = 1 + ((v >>> ((i + r * 7) % 24)) % 3);
      for (let k = 0; k < hgt; k++) B.box('plain', 0.3, 0.12, 0.18, -3.1 + i * 0.34, k * 0.12, -2.85 - r * 0.22, cc[(i + r + k + v) % cc.length]);
    }
    for (const dx of [-0.15, 0.15]) for (const z of [-3.4, -1.85]) B.box('plain', 0.05, 0.9, 0.05, -0.6 + dx, 0, z, '#e0a030');
    B.box('plain', 0.4, 0.07, 1.65, -0.6, 0.9, -2.62, '#d38f22');
    B.box('plain', 2.6, 0.55, 1.4, 2.0, 0, -2.6, '#7d8790');                       // maintenance depot
    B.gable(2.64, 0.2, 1.44, 2.0, 0.55, -2.6, '#58626b');
    for (let k = 0; k < 3; k++) { B.box('plain', 0.01, 0.42, 0.3, 0.695, 0, -3.05 + k * 0.45, '#2b2b2b'); railSiding(B, 0.0, 0.69, -3.05 + k * 0.45); }
    B.box('plain', 0.5, 0.17, 0.18, 0.3, 0.03, -2.6, '#d9302a');                     // a locomotive out front
    B.box('plain', 3.0, 0.012, 1.4, -1.6, 0, 2.6, '#6c7077');                       // bus station
    for (let k = 0; k < 3; k++) {
      B.box('plain', 0.12, 0.3, 0.6, -2.8 + k * 1.1, 0, 2.3, '#9aa3ab');
      B.box('glass', 0.8, 0.03, 0.5, -2.5 + k * 1.1, 0.3, 2.3, '#cfe2ef');
      bus(B, -2.45 + k * 1.1, 2.85, pick(BUS_COLS, v + k, 2), Math.PI / 2);
    }
    for (let k = 0; k < 5; k++) car(B, 0.4 + k * 0.26, 2.1, '#f2c43d', Math.PI / 2, 0.012, { sign: '#f2f2ee' });   // taxi rank
    B.box('plain', 2.6, 0.012, 1.0, 2.0, 0, 2.9, '#8d9198');                        // car park
    for (let r = 0; r < 2; r++) for (let c = 0; c < 10; c++) if ((c + r + v) % 4) car(B, 0.9 + c * 0.24, 2.65 + r * 0.5, CAR_COLS[(c + r * 3 + v) % CAR_COLS.length]);
    for (const x of [-3.2, 3.2]) { B.cyl(0.025, 0.03, 0.16, x, 0, 1.7, '#7a5634', 5); B.sphere(0.16, x, 0.3, 1.7, '#5a9a44'); }
    return;
  }
  const v = b.v, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
  if (!b.core) B.box('plain', 7, 0.008, 3, 0, 0, 0, '#a9a59c');
  // Platforms and canopies along the main line.
  for (const s of [-1, 1]) {
    B.box('plain', 4.6, 0.07, 0.22, 0.6, 0, s * 0.4, '#d8d4cc');
    for (let k = 0; k < 8; k++) B.box('plain', 0.03, 0.3, 0.03, -1.5 + k * 0.6, 0.07, s * 0.44, '#5d6b78');
    B.box('glass', 4.6, 0.03, 0.3, 0.6, 0.37, s * 0.42, '#cfe2ef', { cell: 0.3 });
  }
  for (let k = 0; k < 4; k++) {                                                   // a passenger train at the platform
    B.box('plain', 0.85, 0.17, 0.2, -0.6 + k * 0.9, 0.06, 0, k === 0 ? '#c22f2f' : '#e8ecef');
    B.box('glass', 0.7, 0.05, 0.205, -0.6 + k * 0.9, 0.14, 0, '#2b3440', { cell: 0.1 });
  }
  // Freight yard behind.
  for (const z of [-0.8, -1.2]) railSiding(B, -3.4, 1.2, z);
  for (let k = 0; k < 6; k++) for (const z of [-0.8, -1.2]) {
    if ((k + (z < -1 ? 1 : 0)) % 3 === 2) continue;
    B.box('plain', 0.62, 0.04, 0.16, -3.0 + k * 0.7, 0.05, z, '#4a4f55');
    B.box('plain', 0.58, 0.13, 0.15, -3.0 + k * 0.7, 0.09, z, cc[(k * 2 + (z < -1 ? 1 : 0) + v) % cc.length]);
  }
  for (const dz of [-1.45, -0.6]) for (const dx of [-0.12, 0.12]) B.box('plain', 0.04, 0.7, 0.04, -1.6 + dx, 0, dz, '#e0a030');
  B.box('plain', 0.32, 0.06, 1.0, -1.6, 0.7, -1.02, '#d38f22');                       // gantry crane
  B.box('plain', 0.16, 0.12, 0.16, -1.6, 0.58, -1.0, '#3a3f45');
  B.box('plain', 1.9, 0.45, 0.8, 2.4, 0, -1.0, '#8f9aa4');                             // warehouse
  B.gable(1.94, 0.15, 0.84, 2.4, 0.45, -1.0, '#5f6a74');
  for (let k = 0; k < 4; k++) B.box('plain', 0.24, 0.26, 0.01, 1.7 + k * 0.45, 0, -0.595, '#4a5560');
  // Station hall with a clock tower, in front.
  B.box('wall', 2.2, 0.55, 0.75, 2.2, 0, 1.05, '#d9c2a0', { cell: 0.2, floorH: 0.27 });
  B.beam(1.1, 0.55, 1.05, 3.3, 0.55, 1.05, 0.34, '#bcd6ea', 10);                       // arched glass roof
  B.box('plain', 0.3, 1.2, 0.3, 1.0, 0, 1.15, '#c9b08a');
  B.box('plain', 0.34, 0.06, 0.34, 1.0, 1.2, 1.15, '#8f6f55');
  B.pyramid(0.24, 0.3, 1.0, 1.26, 1.15, '#5c6e6a', 4);
  B.cyl(0.09, 0.09, 0.01, 1.0, 0.98, 1.305, '#f4f4f4', 14);
  B.box('plain', 0.008, 0.1, 0.008, 1.0, 0.98, 1.31, '#222');
  // Engine shed with arched doors, a locomotive outside.
  B.box('plain', 2.4, 0.42, 0.75, -1.9, 0, 1.05, '#9b5a3c');
  B.gable(2.44, 0.18, 0.8, -1.9, 0.42, 1.05, '#5a4f48');
  for (let k = 0; k < 3; k++) B.box('plain', 0.01, 0.3, 0.18, -0.695, 0, 0.82 + k * 0.23, '#2b2b2b');
  railSiding(B, -0.69, 0.1, 0.82);
  B.box('plain', 0.5, 0.18, 0.18, -0.25, 0.04, 0.82, '#2f6db5');                       // locomotive
  B.box('plain', 0.16, 0.08, 0.17, -0.06, 0.22, 0.82, '#2f6db5');
}

// Major factories on 7x3 tiles (one or two per city, in the industrial quarter).
function carplant(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 3, 0, 0, 0, '#a9a59c');
  for (let r = 0; r < 2; r++) {                                                   // assembly halls, sawtooth roofs
    const z = -0.95 + r * 0.9;
    B.box('plain', 4.0, 0.5, 0.8, -1.3, 0, z, '#dcdad4');
    for (let i = 0; i < 12; i++) B.gable(0.34, 0.15, 0.8, -3.1 + i * 0.33, 0.5, z, i % 2 ? '#9fb8cc' : '#8d949b');
  }
  B.box('plain', 1.0, 0.7, 0.8, 1.3, 0, -0.95, '#c4c0b6');                           // paint shop
  B.box('plain', 1.04, 0.05, 0.84, 1.3, 0.7, -0.95, '#6d6a66');
  chimney(B, 1.6, -1.2, 1.4, 0.07);
  B.box('wall', 0.8, 0.6, 0.6, 1.3, 0, 0.0, '#bcd6ea', { cell: 0.16, floorH: 0.2 });  // offices
  B.box('plain', 0.84, 0.05, 0.64, 1.3, 0.6, 0.0, '#e8ecef');
  B.box('plain', 0.5, 0.12, 0.012, 1.3, 0.45, 0.305, pick(['#d9302a', '#2f6db5', '#1b2128'], v));   // logo board
  for (const [x, z] of [[2.6, -0.9]]) {                                               // test track
    B.cyl(0.6, 0.6, 0.012, x, 0, z, '#55595f', 24); B.cyl(0.46, 0.46, 0.016, x, 0, z, '#79a957', 24);
    car(B, x - 0.53, z, '#d9302a', Math.PI / 2, 0.014);
  }
  B.box('plain', 4.4, 0.012, 0.8, -0.4, 0, 1.05, '#8d9198');                          // new cars waiting
  for (let r = 0; r < 3; r++) for (let c = 0; c < 22; c++) if ((c + r) % 7) car(B, -2.5 + c * 0.19, 0.79 + r * 0.26, pick(IND_TRUCKS, v + r * 3, c));
  for (let k = 0; k < 3; k++) truck(B, 2.3 + k * 0.35, 1.0, 0, '#e8e6e1');            // car transporters
}

function aircraftfactory(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 3, 0, 0, 0, '#8fae6c');
  B.box('plain', 3.2, 0.95, 1.7, -1.6, 0, -0.55, '#e3e6e8');                         // final assembly hangar
  B.beam(-3.2, 0.95, -0.55, 0.0, 0.95, -0.55, 0.85, '#c9ced4', 12);
  B.box('plain', 0.012, 0.8, 1.4, 0.006, 0, -0.55, '#7a8590');                         // hangar door, half open
  B.box('plain', 0.4, 0.3, 0.012, -2.6, 0.55, 0.305, pick(['#2f6db5', '#d9302a'], v)); // logo
  B.box('plain', 3.4, 0.012, 1.6, 1.8, 0, -0.5, '#a9adb3');                           // apron
  plane(B, 1.0, -0.55, Math.PI / 2, 1.6);                                              // a new plane rolled out
  plane(B, 2.6, -0.4, Math.PI / 2 + 0.3, 1.2);
  B.box('plain', 6.6, 0.012, 0.42, 0, 0, 1.1, '#55595f');                             // short runway strip
  for (let i = 0; i < 10; i++) B.box('plain', 0.24, 0.004, 0.03, -2.9 + i * 0.65, 0.013, 1.1, '#f4f4f4');
  B.box('wall', 1.0, 0.5, 0.45, 2.9, 0, 0.45, '#bcd6ea', { cell: 0.16, floorH: 0.25 });   // engineering offices
  B.box('plain', 1.04, 0.04, 0.49, 2.9, 0.5, 0.45, '#e8ecef');
  B.cyl(0.07, 0.09, 0.8, 0.6, 0, 0.55, '#e8e6e1', 10);                                 // small tower
  B.cyl(0.16, 0.12, 0.12, 0.6, 0.8, 0.55, '#4d7898', 10);
}


function industry(B, b) {
  if (b.w >= 3) return industry3(B, b);
  if (b.w >= 2) return industry2(B, b);
  const v = b.v, type = v % 24 === 0 ? 4 : v % 4;                             // 1 in 24 small lots is solar
  if (type === 4) {                                                             // solar panels
    look(B, 'Solar panels');
    solarRows(B, 0, -0.05, 0.84, 0.8, 3);
    B.box('plain', 0.14, 0.12, 0.1, 0.33, 0, 0.42, '#d8d6d0');
    return;
  }
  if (type === 5) {                                                             // a wind turbine
    look(B, 'Wind turbine');
    windTurbine(B, 0, 0, 1.9, 0.62, (v >> 3 & 7) * 0.5);
    B.box('plain', 0.18, 0.12, 0.14, 0.28, 0, 0.32, '#d8d6d0');
    return;
  }
  if (type === 0) {                                                             // warehouse
    look(B, 'Warehouse');
    B.box('plain', 0.86, 0.38, 0.62, 0, 0, -0.06, pick(['#a8b0b8', '#b9a99a', '#9fb0a6'], v, 3));
    B.gable(0.88, 0.1, 0.64, 0, 0.38, -0.06, '#6d7780');
    for (const x of [-0.25, 0, 0.25]) B.box('plain', 0.16, 0.22, 0.02, x, 0, 0.26, '#5d646b');
    truck(B, -0.3, 0.42, Math.PI / 2, '#f2f2f2');
  } else if (type === 1) {
    look(B, 'Factory');
    factoryShed(B, b);
  } else if (type === 2) {                                                      // tank farm
    look(B, 'Tank farm');
    for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.22], [0.22, 0.22]]) {
      B.cyl(0.17, 0.17, 0.28, x, 0, z, '#eceae4', 14);
      B.cyl(0.17, 0.15, 0.04, x, 0.28, z, '#c9c6bf', 14);
    }
    B.box('plain', 0.8, 0.03, 0.03, 0, 0.18, 0.01, '#d1a043');
  } else {                                                                      // silos and shed
    look(B, 'Silos and shed');
    for (let i = 0; i < 3; i++) B.cyl(0.11, 0.11, 0.75, -0.25 + i * 0.25, 0, -0.2, '#d6d2c8', 12);
    for (let i = 0; i < 3; i++) B.pyramid(0.11, 0.1, -0.25 + i * 0.25, 0.75, -0.2, '#a3a099', 12);
    B.box('plain', 0.8, 0.3, 0.3, 0, 0, 0.25, '#b57a4f');
    B.box('plain', 0.82, 0.04, 0.32, 0, 0.3, 0.25, '#6d4d36');
  }
}

// ------------------------------------------------------------- signature towers

// Slim tower with a saucer-shaped observation deck (2 x 2), standing on three legs.
function needle(B) {
  const top = 10.5;
  B.cyl(0.95, 0.98, 0.06, 0, 0, 0, '#cfcbc3', 24);                                  // plaza ring
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    B.beam(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, Math.cos(a) * 0.12, 3.6, Math.sin(a) * 0.12, 0.06, '#e9e6df', 6);
  }
  B.cyl(0.09, 0.15, top, 0, 0, 0, '#e9e6df', 12);
  B.cyl(0.85, 0.32, 0.34, 0, top, 0, '#d9673f', 24);
  B.cyl(0.78, 0.85, 0.18, 0, top + 0.34, 0, '#9fc4dc', 24, 'glass');
  B.cyl(0.3, 0.78, 0.15, 0, top + 0.52, 0, '#e9e6df', 24);
  B.cyl(0.02, 0.05, 2.4, 0, top + 0.67, 0, '#c9ced4', 6);
}

// Iron lattice tower on four curved legs (2 x 2).
function latticetower(B) {
  const H = 11.5, col = '#8b6a4a', levels = 20;
  const half = (y) => 0.83 * Math.pow(1 - y / H, 2.1) + 0.07;                    // legs (radius 0.1) stay inside the 2x2
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < levels; k++) {
    const y1 = (k / levels) * H, y2 = ((k + 1) / levels) * H;
    const w1 = half(y1), w2 = half(y2);
    const r = 0.075 * (1 - k / levels) + 0.025;                                    // sturdy legs
    for (let c = 0; c < 4; c++) {
      const [sx, sz] = corners[c], [nx, nz] = corners[(c + 1) % 4];
      B.beam(sx * w1, y1, sz * w1, sx * w2, y2, sz * w2, r, col);                 // leg
      if (k % 2 === 0 && k < levels - 2) {                                        // cross bracing
        B.beam(sx * w1, y1, sz * w1, nx * w2, y2, nz * w2, r * 0.55, col);
        B.beam(nx * w1, y1, nz * w1, sx * w2, y2, sz * w2, r * 0.55, col);
      }
      if (k % 3 === 0) B.beam(sx * w2, y2, sz * w2, nx * w2, y2, nz * w2, r * 0.7, col); // ring
    }
  }
  for (const [y, s2] of [[1.3, 1.0], [4.1, 0.62]]) {                             // platforms
    const w = half(y) * 2 + 0.16;
    B.box('plain', w, 0.08, w, 0, y, 0, '#6f543a');
    B.box('plain', w + 0.04, 0.05, w + 0.04, 0, y + 0.08, 0, '#c9a44a');
  }
  B.box('plain', 0.34, 0.34, 0.34, 0, H, 0, '#6f543a');
  B.cyl(0.02, 0.04, 1.4, 0, H + 0.34, 0, '#c9a44a', 6);
}

// Very tall broadcast spire on a tripod base with two glass decks (2 x 2).
function skyspire(B) {
  const top = 18;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    B.beam(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, Math.cos(a) * 0.2, 4.4, Math.sin(a) * 0.2, 0.1, '#dfe6ec', 8);
  }
  B.cyl(0.9, 0.95, 0.12, 0, 0, 0, '#b9c1c8', 24);
  B.cyl(0.17, 0.34, top, 0, 0, 0, '#e8eef3', 14);
  for (let k = 1; k < 17; k++) B.cyl(0.35 - k * 0.011, 0.35 - k * 0.011, 0.05, 0, k * 1.05, 0, '#c3ccd4', 14);
  B.cyl(0.66, 0.48, 0.28, 0, 11.8, 0, '#c3ccd4', 20);
  B.cyl(0.64, 0.66, 0.5, 0, 12.08, 0, '#a9cde3', 20, 'glass');
  B.cyl(0.42, 0.64, 0.22, 0, 12.58, 0, '#e8eef3', 20);
  B.cyl(0.44, 0.34, 0.12, 0, 15.2, 0, '#c3ccd4', 16);
  B.cyl(0.42, 0.44, 0.32, 0, 15.32, 0, '#a9cde3', 16, 'glass');
  B.cyl(0.19, 0.42, 0.15, 0, 15.64, 0, '#e8eef3', 16);
  B.cyl(0.05, 0.13, 4.2, 0, top, 0, '#e8eef3', 10);
  B.cyl(0.015, 0.04, 1.8, 0, top + 4.2, 0, '#d9673f', 6);
}

// ------------------------------------------------------------- later landmarks

const BRIGHT = ['#e2574c', '#f2c43d', '#3aa776', '#3a78c2', '#f08a3c', '#9b6fd1'];

// A round bed of small blooms, colours mixed by v.
const BLOOMS = ['#e2574c', '#f2c43d', '#9b6fd1', '#f08ab8', '#ffffff'];
function flowerBed(B, x, z, r, v) {
  B.cyl(r - 0.01, r, 0.03, x, 0, z, '#7a5634', 16);
  let k = 0;
  const lim = (r - 0.06) ** 2;
  for (let dz = -r; dz <= r; dz += 0.08) for (let dx = -r; dx <= r; dx += 0.08) {
    if (dx * dx + dz * dz > lim) continue;
    B.box('plain', 0.05, 0.04, 0.05, x + dx, 0.03, z + dz, pick(BLOOMS, v + k++ * 7, 3));
  }
}

// A grand 3x3 park: ring path, fountain, pond with an island, gazebo, flower beds.
function bigpark(B, b) {
  const v = b.v, path = '#e4d6b0';
  B.box('plain', 3, 0.012, 0.22, 0, 0, 0, path);                                // paths to each side
  B.box('plain', 0.22, 0.012, 3, 0, 0, 0, path);
  B.cyl(0.95, 0.95, 0.014, 0, 0, 0, path, 32);                                  // ring path
  B.cyl(0.8, 0.8, 0.018, 0, 0, 0, '#7cc35a', 32);                               // lawn inside
  B.box('plain', 1.6, 0.022, 0.16, 0, 0, 0, path);
  B.box('plain', 0.16, 0.022, 1.6, 0, 0, 0, path);
  // Fountain in the middle.
  B.cyl(0.3, 0.3, 0.026, 0, 0, 0, '#d8cfbe', 20);
  B.cyl(0.24, 0.26, 0.07, 0, 0, 0, '#bdb5a6', 20);
  B.cyl(0.21, 0.21, 0.02, 0, 0.055, 0, '#5aa6d6', 20);
  B.cyl(0.04, 0.05, 0.16, 0, 0.07, 0, '#cfc8ba', 8);
  B.cyl(0.11, 0.04, 0.04, 0, 0.23, 0, '#cfc8ba', 12);
  B.cyl(0.09, 0.09, 0.012, 0, 0.262, 0, '#7cc0e8', 12);
  B.cyl(0.012, 0.022, 0.14, 0, 0.27, 0, '#cfeeff', 6);
  // Pond with an island and a footbridge (back right).
  const px = 0.48, pz = -0.48;
  B.cyl(0.27, 0.28, 0.03, px, 0, pz, '#c9b98f', 18);
  B.cyl(0.24, 0.24, 0.036, px, 0, pz, '#4f9fd0', 18);
  B.cyl(0.07, 0.08, 0.05, px + 0.06, 0, pz - 0.06, '#6fae4a', 8);
  B.pyramid(0.04, 0.12, px + 0.06, 0.05, pz - 0.06, '#2f6b3a', 6);
  B.box('plain', 0.3, 0.025, 0.07, px - 0.17, 0.04, pz + 0.04, '#9b7b5a');
  for (const dz of [-0.035, 0.035]) B.box('plain', 0.3, 0.012, 0.01, px - 0.17, 0.09, pz + 0.04 + dz, '#7a5a40');
  // Gazebo (front left).
  const gx = -0.48, gz = 0.48;
  B.cyl(0.2, 0.22, 0.05, gx, 0, gz, '#d8cfbe', 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.cyl(0.014, 0.014, 0.24, gx + Math.cos(a) * 0.16, 0.05, gz + Math.sin(a) * 0.16, '#f6f2ea', 6);
  }
  B.pyramid(0.26, 0.09, gx, 0.29, gz, '#3f7a5a', 6);
  B.pyramid(0.13, 0.08, gx, 0.37, gz, '#3f7a5a', 6);
  B.sphere(0.02, gx, 0.46, gz, '#d8b74a');
  // Flower beds (the other two quadrants).
  for (const [fx, fz] of [[0.48, 0.48], [-0.48, -0.48]]) flowerBed(B, fx, fz, 0.24, v);
  // Benches along the paths, lamps on the ring, gate pillars at the street.
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    B.box('plain', 0.18, 0.05, 0.05, s * 0.62, 0.02, t * 0.16, '#7a5a40');
    B.box('plain', 0.05, 0.05, 0.18, t * 0.16, 0.02, s * 0.62, '#7a5a40');
  }
  for (let k = 0; k < 4; k++) {                                                 // between the paths and the pond, gazebo and beds
    const a = Math.PI / 8 + k * Math.PI / 2, lx = Math.cos(a) * 0.88, lz = Math.sin(a) * 0.88;
    B.cyl(0.01, 0.013, 0.28, lx, 0.014, lz, '#3d4248', 6);
    B.sphere(0.03, lx, 0.3, lz, '#fff1b8');
  }
  for (let r = 0; r < 4; r++) {
    const a = (r * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
    for (const side of [-0.17, 0.17]) {
      const x = ca * 1.44 - sa * side, z = sa * 1.44 + ca * side;
      B.box('plain', 0.07, 0.18, 0.07, x, 0, z, '#cfc8ba');
      B.sphere(0.035, x, 0.21, z, '#cfc8ba');
    }
  }
}

function windmill(B, b) {
  B.cyl(0.27, 0.29, 0.06, 0, 0, 0, '#a89f90', 8);                               // footing
  B.cyl(0.16, 0.25, 0.75, 0, 0.06, 0, pick(['#f1ead8', '#e8dcc4', '#d9c8a8'], b.v), 8);
  B.box('plain', 0.1, 0.16, 0.02, 0, 0.06, 0.24, '#6b4a33');                     // door
  B.box('plain', 0.06, 0.07, 0.02, 0, 0.42, 0.2, '#4d6275');                     // window
  B.pyramid(0.21, 0.22, 0, 0.81, 0, '#7a4b36', 8);                               // cap
  const hy = 0.86, hz = 0.22;
  B.sphere(0.045, 0, hy, hz, '#5a3c2a');
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), L = 0.56;
    B.beam(0, hy, hz, c * L, hy + s * L, hz, 0.016, '#6b4a33');                 // spar
    B.beam(c * 0.12, hy + s * 0.12, hz - 0.012, c * L * 0.96, hy + s * L * 0.96, hz - 0.012, 0.05, '#efe9dc'); // sail
  }
}

// Cemetery of any size (2x2, 3x3, 7x3): walls with a gate at the front, a path
// to the back (and a cross path on bigger ones), rows of graves, cypresses, and
// on bigger ones a chapel and a few mausoleums.
function cemetery(B, b) {
  const v = b.v, wall = '#b9b2a6', L = layout(b).long, D = layout(b).short;
  const hx = L / 2 - 0.07, hz = D / 2 - 0.07, big = D >= 3;
  B.box('plain', 2 * hx, 0.08, 0.05, 0, 0, -hz, wall);
  for (const s of [-1, 1]) {
    B.box('plain', 0.05, 0.08, 2 * hz, s * hx, 0, 0, wall);
    B.box('plain', hx - 0.17, 0.08, 0.05, s * (hx + 0.17) / 2, 0, hz, wall);
    B.box('plain', 0.07, 0.22, 0.07, s * 0.17, 0, hz, '#a59d90');                  // gate posts
    B.pyramid(0.05, 0.06, s * 0.17, 0.22, hz, '#a59d90');
  }
  B.box('plain', 0.22, 0.014, 2 * hz - 0.04, 0, 0, 0, '#d9cdb0');                  // main path
  const crossZ = big ? -0.15 : null;
  if (big) B.box('plain', 2 * hx - 0.04, 0.014, 0.18, 0, 0, crossZ, '#d9cdb0');     // cross path
  const chapelZ = -hz + 0.35;
  const tombs = big ? [[-L / 4, hz - 0.45], [L / 4, hz - 0.45], ...(L >= 7 ? [[-L * 0.38, -hz + 0.4], [L * 0.38, -hz + 0.4]] : [])] : [];
  const free = (x, z) => !(big && Math.abs(x) < 0.45 && z < chapelZ + 0.35) &&
    !tombs.some(([tx, tz]) => Math.abs(x - tx) < 0.25 && Math.abs(z - tz) < 0.25);
  let i = 0;
  for (let z = -hz + 0.22; z <= hz - 0.3; z += 0.26) {
    if (crossZ !== null && Math.abs(z - crossZ) < 0.16) continue;
    for (let x = -hx + 0.18; x <= hx - 0.15; x += 0.22) {
      if (Math.abs(x) < 0.17 || !free(x, z)) continue;
      const h = (Math.imul(v ^ Math.imul(i + 1, 2654435761), 40503) >>> 12) & 7;
      i++;
      if (h === 0) continue;                                                      // an empty plot
      const grey = pick(['#9ea3a8', '#b5b1aa', '#8a8f94', '#c4c0b8'], v, i % 27);
      if (h === 1) {
        B.box('plain', 0.025, 0.17, 0.025, x, 0, z, '#d8d4cc');                  // cross
        B.box('plain', 0.09, 0.025, 0.025, x, 0.11, z, '#d8d4cc');
      } else {
        B.box('plain', 0.1, 0.08 + (h % 3) * 0.02, 0.03, x, 0, z, grey);           // headstone
      }
      B.box('plain', 0.1, 0.012, 0.14, x, 0, z + 0.09, '#6f9a4a');                // grave
    }
  }
  // Cypresses along the main path and the walls.
  for (let z = -hz + 0.3; z < hz - 0.2; z += 0.55) {
    if (crossZ !== null && Math.abs(z - crossZ) < 0.2) continue;
    for (const s of [-1, 1]) {
      B.cyl(0.015, 0.02, 0.06, s * 0.15, 0, z, '#5a3c2a', 5);
      B.pyramid(0.07, 0.42, s * 0.15, 0.05, z, '#2f5a3a', 6);
    }
  }
  if (!big) return;
  // Chapel at the end of the main path.
  B.box('wall', 0.5, 0.36, 0.42, 0, 0, chapelZ, '#ece6da', { cell: 0.2, floorH: 0.36 });
  gableRoof(B, { w: 0.54, d: 0.42, h: 0.22, ridge: 'z' }, 0, 0.36, chapelZ, '#5a4a45');
  B.box('plain', 0.12, 0.2, 0.012, 0, 0, chapelZ + 0.216, '#5a3e2b');
  B.box('wall', 0.14, 0.75, 0.14, 0, 0, chapelZ + 0.24, '#ece6da', { cell: 0.14, floorH: 0.25 }); // bell tower
  B.pyramid(0.12, 0.26, 0, 0.75, chapelZ + 0.24, '#5a4a45');
  B.box('plain', 0.015, 0.1, 0.015, 0, 1.01, chapelZ + 0.24, '#d8b74a');
  // Mausoleums: small temples.
  for (const [tx, tz] of tombs) {
    B.box('plain', 0.34, 0.04, 0.3, tx, 0, tz, '#cfc8ba');
    B.box('plain', 0.26, 0.22, 0.22, tx, 0.04, tz, '#d8d2c6');
    for (const s of [-1, 1]) B.cyl(0.015, 0.015, 0.22, tx + s * 0.11, 0.04, tz + 0.13, '#efeae0', 6);
    B.gable(0.3, 0.1, 0.32, tx, 0.26, tz + 0.02, '#bdb5a6');
  }
}

function playground(B, b) {
  const v = b.v;
  if (layout(b).area === 2) return playground2(B, b);
  B.box('plain', 0.86, 0.008, 0.42, 0, 0, -0.22, '#d79a6c');                      // soft floor under slide and swings
  B.box('plain', 0.3, 0.04, 0.3, 0.22, 0, 0.22, '#8a6a48');                       // sandbox
  B.box('plain', 0.26, 0.046, 0.26, 0.22, 0, 0.22, '#ecd9a0');
  // Slide tower.
  const tx = -0.26, tz = -0.24, c = pick(BRIGHT, v);
  for (const dx of [-0.06, 0.06]) for (const dz of [-0.06, 0.06]) B.box('plain', 0.02, 0.26, 0.02, tx + dx, 0, tz + dz, '#dcdcdc');
  B.box('plain', 0.15, 0.02, 0.15, tx, 0.24, tz, c);
  B.pyramid(0.11, 0.09, tx, 0.38, tz, pick(BRIGHT, v, 3));
  B.beam(tx + 0.07, 0.25, tz, tx + 0.36, 0.02, tz, 0.035, pick(BRIGHT, v, 6));    // slide
  B.beam(tx - 0.07, 0, tz + 0.14, tx - 0.07, 0.24, tz + 0.06, 0.01, '#dcdcdc');   // ladder
  // Swings.
  for (const x of [0.1, 0.42]) B.beam(x, 0, -0.4, x, 0.32, -0.4, 0.012, '#4a6a8a');
  B.beam(0.1, 0.32, -0.4, 0.42, 0.32, -0.4, 0.012, '#4a6a8a');
  for (const x of [0.2, 0.32]) {
    B.beam(x, 0.32, -0.4, x, 0.1, -0.4, 0.004, '#cfcfcf');
    B.box('plain', 0.06, 0.012, 0.04, x, 0.09, -0.4, '#2f2f2f');
  }
  // Seesaw.
  B.box('plain', 0.04, 0.06, 0.04, -0.25, 0, 0.26, '#555b62');
  B.beam(-0.42, 0.03, 0.26, -0.08, 0.09, 0.26, 0.016, pick(BRIGHT, v, 9));
}
// A 2x1 adventure playground: a climbing castle with two slides and a bridge, a
// swing row, a sandpit with a digger, a roundabout, a zip line and benches for parents.
function playground2(B, b) {
  const v = b.v, c1 = pick(BRIGHT, v), c2 = pick(BRIGHT, v, 3);
  B.box('plain', 1.1, 0.008, 0.8, -0.4, 0, -0.05, '#d79a6c');                       // soft floor
  for (const [tx, h] of [[-0.75, 0.3], [-0.3, 0.36]]) {                               // two towers
    for (const dx of [-0.07, 0.07]) for (const dz of [-0.07, 0.07]) B.box('plain', 0.02, h, 0.02, tx + dx, 0, -0.2 + dz, '#c99a5a');
    B.box('plain', 0.17, 0.02, 0.17, tx, h - 0.02, -0.2, c1);
    B.pyramid(0.12, 0.12, tx, h + 0.12, -0.2, c2);
  }
  B.beam(-0.66, 0.29, -0.2, -0.39, 0.34, -0.2, 0.03, '#c99a5a');                      // rope bridge
  B.beam(-0.83, 0.29, -0.2, -0.83, 0.02, 0.2, 0.035, c2);                            // slides
  B.beam(-0.21, 0.34, -0.2, 0.02, 0.02, 0.1, 0.035, c1);
  B.beam(-0.3, 0, -0.45, -0.3, 0.34, -0.27, 0.012, '#c99a5a');                       // climbing net
  for (const x of [0.2, 0.62]) B.beam(x, 0, -0.38, x, 0.32, -0.38, 0.012, '#4a6a8a'); // swings
  B.beam(0.2, 0.32, -0.38, 0.62, 0.32, -0.38, 0.012, '#4a6a8a');
  for (const x of [0.3, 0.41, 0.52]) { B.beam(x, 0.32, -0.38, x, 0.1, -0.38, 0.004, '#cfcfcf'); B.box('plain', 0.06, 0.012, 0.04, x, 0.09, -0.38, '#2f2f2f'); }
  person(B, 0.41, -0.38, v + 4, 0.1);
  B.box('plain', 0.4, 0.04, 0.3, 0.55, 0, 0.2, '#8a6a48');                            // sandpit with a digger
  B.box('plain', 0.36, 0.046, 0.26, 0.55, 0, 0.2, '#ecd9a0');
  B.box('plain', 0.06, 0.05, 0.05, 0.6, 0.04, 0.2, '#f2c43d');
  B.beam(0.6, 0.08, 0.2, 0.5, 0.12, 0.2, 0.01, '#f2c43d');
  B.cyl(0.14, 0.14, 0.03, -0.45, 0, 0.25, pick(BRIGHT, v, 6), 12);                   // roundabout
  B.cyl(0.01, 0.01, 0.1, -0.45, 0.03, 0.25, '#dcdcdc', 6);
  for (const x of [-0.58, -0.32]) person(B, x, 0.25, v + x * 7, 0.03);
  B.beam(0.85, 0.3, -0.42, 0.85, 0.12, 0.35, 0.004, '#5d646b');                       // zip line
  for (const z of [-0.42, 0.35]) B.box('plain', 0.02, z < 0 ? 0.32 : 0.14, 0.02, 0.85, 0, z, '#5d646b');
  for (const x of [-0.1, 0.2]) bench(B, x, 0.42, Math.PI);
  crowd(B, 4, v + 7, 0, 0.0, 1.6, 0.6, 0.008);
}

function watertower(B, b) {
  if ((b.v >>> 4) % 3 === 0) {                                                  // modern concrete tower
    look(B, 'Concrete tower');
    B.cyl(0.08, 0.1, 0.95, 0, 0, 0, '#d4d0c8', 12);
    B.cyl(0.33, 0.1, 0.26, 0, 0.95, 0, '#d4d0c8', 18);
    B.cyl(0.33, 0.33, 0.12, 0, 1.21, 0, pick(['#d4d0c8', '#7fa7c9', '#e1d5b8'], b.v), 18);
    B.cyl(0.25, 0.33, 0.05, 0, 1.33, 0, '#bdb8af', 18);
    return;
  }
  const leg = '#8c8f94';
  look(B, 'Steel tower on legs');
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (k, y) => { const t = y / 0.72; return [corners[k][0] * (0.25 - 0.08 * t), corners[k][1] * (0.25 - 0.08 * t)]; };
  for (let k = 0; k < 4; k++) {
    const [x0, z0] = at(k, 0), [x1, z1] = at(k, 0.72);
    B.beam(x0, 0, z0, x1, 0.72, z1, 0.022, leg);
    const [ax, az] = at(k, 0.32), [bx, bz] = at((k + 1) % 4, 0.32);
    B.beam(ax, 0.32, az, bx, 0.32, bz, 0.01, leg);                              // brace ring
    const [cx, cz] = at((k + 1) % 4, 0.62);
    B.beam(x0, 0.02, z0, cx, 0.62, cz, 0.007, leg);                            // diagonal
  }
  B.cyl(0.03, 0.03, 0.72, 0, 0, 0, '#6f7378', 6);                              // riser pipe
  const tank = pick(['#7fa7c9', '#c9d4dc', '#e1d5b8', '#b9cfa8'], b.v);
  B.cyl(0.27, 0.25, 0.32, 0, 0.72, 0, tank, 16);
  B.cyl(0.275, 0.275, 0.03, 0, 0.86, 0, '#5d6b78', 16);
  B.pyramid(0.29, 0.14, 0, 1.04, 0, tank, 16);
  B.sphere(0.025, 0, 1.19, 0, '#5d6b78');
}


function market(B, b) {
  const v = b.v;
  if (layout(b).area > 2) return marketHall(B, b);
  for (const x of [-0.85, -0.425, 0, 0.425, 0.85]) for (const z of [-0.33, 0.33]) {
    B.box('plain', 0.05, 0.42, 0.05, x, 0, z, '#6b4a33');                        // posts
  }
  B.box('plain', 1.78, 0.04, 0.05, 0, 0.4, -0.33, '#6b4a33');
  B.box('plain', 1.78, 0.04, 0.05, 0, 0.4, 0.33, '#6b4a33');
  B.gable(1.92, 0.3, 0.88, 0, 0.42, 0, pick(['#a8452f', '#4f6b8a', '#5d7a4a'], v));
  B.gable(0.5, 0.1, 0.3, 0, 0.7, 0, '#e8e0cc');                                  // ridge lantern
  let k = 0;
  for (let x = -0.7; x <= 0.71; x += 0.28) {
    const z = k % 2 ? 0.14 : -0.14, c = pick(BRIGHT, v + k * 5, 2);
    B.box('plain', 0.18, 0.12, 0.12, x, 0, z, '#c9a77a');                         // counter
    B.box('plain', 0.03, 0.06, 0.03, x - 0.05, 0.12, z, '#d8433a');               // produce
    B.box('plain', 0.03, 0.05, 0.03, x + 0.04, 0.12, z, '#e9a23b');
    B.box('plain', 0.22, 0.02, 0.17, x, 0.24, z, c);                              // awning
    k++;
  }
}

function lighthouse(B, b) {
  const x0 = -0.06, z0 = -0.06, n = 11, top = 0.08 + n * 0.2;                   // eleven red and white bands
  B.box('plain', 0.66, 0.08, 0.66, 0, 0, 0, '#9a948a');                         // rock base
  for (let i = 0; i < n; i++) {
    const rb = 0.2 - i * 0.009;
    B.cyl(rb - 0.012, rb, 0.2, x0, 0.08 + i * 0.2, z0, i % 2 ? '#f4f1ea' : '#d9433a', 12);
  }
  B.cyl(0.15, 0.15, 0.03, x0, top, z0, '#3a3f45', 12);                          // gallery
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    B.cyl(0.006, 0.006, 0.07, x0 + Math.cos(a) * 0.14, top + 0.03, z0 + Math.sin(a) * 0.14, '#3a3f45', 4);
  }
  B.cyl(0.08, 0.08, 0.14, x0, top + 0.03, z0, '#ffe08a', 10);                   // lantern
  B.pyramid(0.11, 0.12, x0, top + 0.17, z0, '#d9433a', 10);
  B.sphere(0.022, x0, top + 0.31, z0, '#3a3f45');
  B.box('wall', 0.2, 0.17, 0.18, 0.2, 0.08, 0.22, '#f4f1ea', { cell: 0.2, floorH: 0.17 }); // keeper's house
  B.gable(0.24, 0.09, 0.22, 0.2, 0.25, 0.22, '#5a4a45');
}

// Parking lot of any size (2x1, 2x2, 3x2...): drawn with its long side along x
// (rotatable lots turn it to fit). One row of bays on a 1-deep lot, two rows
// facing a middle aisle on deeper ones.
function parkinglot(B, b) {
  const v = b.v, L = layout(b).long, D = layout(b).short;
  B.box('plain', L - 0.12, 0.012, D - 0.12, 0, 0, 0, '#5a5f66');
  const cars = ['#d9433a', '#3a78c2', '#f2f2ee', '#2f2f2f', '#9aa0a6', '#f2c43d', '#3aa776', '#7a4b9a'];
  const n = Math.floor((L - 0.34) / 0.22), x0 = -((n - 1) * 0.22) / 2;
  const rows = D === 1 ? [-0.2] : [-(D / 2) + 0.4, D / 2 - 0.4];
  const aisle = D === 1 ? 0.24 : 0;
  let i = 0;
  for (const z of rows) {
    for (let k = 0; k <= n; k++) B.box('plain', 0.012, 0.004, 0.44, x0 - 0.11 + k * 0.22, 0.012, z, '#f2f2ee'); // bay lines
    for (let k = 0; k < n; k++, i++) {
      if (((v >>> (i % 28)) & 3) === 0) continue;                                 // free bay
      const x = x0 + k * 0.22, c = pick(cars, v, (i * 3) % 27);
      const nose = z > aisle ? 0.02 : -0.02;                                      // cars park facing the aisle
      car(B, x, z - nose, c);
    }
  }
  const dashes = Math.floor((L - 0.6) / 0.24);
  for (let k = 0; k < dashes; k++) B.box('plain', 0.14, 0.004, 0.02, -((dashes - 1) * 0.24) / 2 + k * 0.24, 0.012, aisle, '#f2f2ee'); // aisle dashes
  const bx = L / 2 - 0.18, bz = D / 2 - 0.16;
  B.box('plain', 0.14, 0.14, 0.14, bx, 0.012, bz, '#e8e0cc');                    // ticket booth
  B.box('plain', 0.18, 0.02, 0.18, bx, 0.152, bz, '#2f5d8a');
  for (let k = 0; k < Math.max(2, L); k++) {                                     // lamps along the aisle
    const x = -L / 2 + 0.15 + (k * (L - 0.3)) / (Math.max(2, L) - 1);
    if (Math.abs(x - bx) < 0.2 && D === 1) continue;
    B.cyl(0.012, 0.015, 0.4, x, 0.012, aisle - 0.05, '#3d4248', 6);
    B.box('plain', 0.12, 0.02, 0.05, x + (x > 0 ? -0.05 : 0.05), 0.4, aisle - 0.05, '#f6f2e0');
  }
}

function museum(B, b) {
  const stone = '#ece4d2';
  B.box('plain', 1.72, 0.08, 1.4, 0, 0, -0.1, '#cfc6b4');                       // podium
  for (let i = 0; i < 3; i++) B.box('plain', 1.0, 0.06 - i * 0.02, 0.1, 0, 0, 0.65 + i * 0.1, '#d8d0be'); // steps
  B.box('wall', 1.5, 0.55, 0.95, 0, 0.08, -0.25, stone, { cell: 0.25, floorH: 0.55 });
  for (let i = 0; i < 6; i++) B.cyl(0.03, 0.035, 0.5, -0.5 + i * 0.2, 0.08, 0.42, '#faf6ee', 8);
  B.box('plain', 1.22, 0.07, 0.24, 0, 0.58, 0.38, '#e6dcc6');                    // entablature
  gableRoof(B, { w: 1.24, d: 0.24, h: 0.18, ridge: 'z' }, 0, 0.65, 0.38, stone);                   // pediment
  B.box('plain', 1.54, 0.04, 1.0, 0, 0.63, -0.25, '#b8ae98');                     // flat roof
  B.cyl(0.3, 0.3, 0.18, 0, 0.67, -0.28, stone, 16);                              // drum
  B.add('plain', new THREE.SphereGeometry(0.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    pick(['#5f8f87', '#8a9aa6', '#b88a4a'], b.v), 0, 0.85, -0.28);               // dome
  B.box('plain', 0.02, 0.12, 0.02, 0, 1.15, -0.28, '#d8b74a');
  for (const x of [-0.6, 0.6]) B.box('plain', 0.12, 0.3, 0.01, x, 0.18, 0.23, pick(BRIGHT, b.v, 4)); // banners
}

function theatre(B, b) {
  B.box('plain', 1.84, 0.12, 1.64, 0, 0, 0, '#d8d2c6');                         // podium
  for (let i = 0; i < 3; i++) B.box('plain', 1.2, 0.1 - i * 0.035, 0.1, 0, 0, 0.87 + i * 0.05, '#c9c2b4');
  B.box('glass', 1.1, 0.3, 0.4, 0, 0.12, 0.5, '#d6ecf5', { cell: 0.2, floorH: 0.3 }); // foyer
  // Three white shell roofs stepping down towards the front, glazed on their open side.
  for (const [r, z] of [[0.56, -0.4], [0.46, -0.02], [0.36, 0.3]]) {
    const shell = new THREE.SphereGeometry(r, 16, 8, Math.PI, Math.PI, 0, Math.PI / 2).scale(1, 1.6, 1);
    B.add('plain', shell, '#f4f2ec', 0, 0.12, z);
    const face = new THREE.CircleGeometry(r * 0.98, 16, 0, Math.PI).scale(1, 1.6, 1);
    B.add('plain', face, '#9fc3d8', 0, 0.12, z);
  }
}

// Ferris wheel on 3x1 tiles: the wheel stands along the long side.
function ferriswheel(B, b) {
  const hy = 1.45, R = 1.3, rim = pick(['#e2574c', '#3a78c2', '#f2c43d'], b.v);
  B.box('plain', 2.9, 0.014, 0.9, 0, 0, 0, '#d9cfbd');                          // plaza
  B.box('plain', 1.8, 0.06, 0.62, 0, 0, 0, '#9a948a');                          // base
  B.box('plain', 0.6, 0.12, 0.3, 0, 0.06, 0.12, '#f6f1e6');                     // boarding deck
  for (const z of [-0.26, 0.26]) {
    B.beam(-0.75, 0.06, z, 0, hy, z * 0.55, 0.035, '#e8e8e8');                 // A-frame legs
    B.beam(0.75, 0.06, z, 0, hy, z * 0.55, 0.035, '#e8e8e8');
    B.beam(-0.38, 0.75, z * 0.78, 0.38, 0.75, z * 0.78, 0.02, '#e8e8e8');      // cross brace
  }
  B.beam(0, hy, -0.2, 0, hy, 0.2, 0.05, '#9aa0a6');                            // axle
  B.cyl(0.09, 0.09, 0.26, 0, hy - 0.13, 0, '#7c838a', 10);                      // hub
  const n = 20;
  for (const z of [-0.11, 0.11]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
      B.beam(Math.cos(a) * R, hy + Math.sin(a) * R, z, Math.cos(a2) * R, hy + Math.sin(a2) * R, z, 0.02, rim);
      B.beam(Math.cos(a) * R * 0.92, hy + Math.sin(a) * R * 0.92, z, Math.cos(a2) * R * 0.92, hy + Math.sin(a2) * R * 0.92, z, 0.008, '#f2f2ee');
      if (i % 2 === 0) B.beam(0, hy, z, Math.cos(a) * R, hy + Math.sin(a) * R, z, 0.009, '#dcdcdc');
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * R, y = hy + Math.sin(a) * R;
    B.beam(x, y, -0.11, x, y, 0.11, 0.008, '#dcdcdc');
    B.box('plain', 0.13, 0.12, 0.16, x, y - 0.18, 0, pick(BRIGHT, i * 7 + b.v, 1)); // cabin
    B.box('plain', 0.15, 0.025, 0.18, x, y - 0.06, 0, '#f2f2ee');                    // cabin roof
  }
  B.box('plain', 0.24, 0.18, 0.18, 1.15, 0, 0.26, '#f6f1e6');                    // ticket booth
  B.box('plain', 0.28, 0.035, 0.22, 1.15, 0.18, 0.26, rim);
  for (const x of [-1.25, -1.0]) {                                               // queue rails
    B.box('plain', 0.02, 0.08, 0.5, x, 0, 0.1, '#7c838a');
  }
}

// A seeded hedge maze of MN x MN cells (cell size MC) centred on (mx, mz): in at
// the front left (+z), out at the back right, a statue in the middle.
function hedgeMaze(B, mx, mz, MN, MC, v, hedge = '#3f7f34') {
  const hh = MC * 0.5, ht = MC * 0.23;
  B.box('plain', MN * MC + 0.06, 0.01, MN * MC + 0.06, mx, 0, mz, '#d9c9a0');
  const seen = new Uint8Array(MN * MN), east = new Uint8Array(MN * MN).fill(1), south = new Uint8Array(MN * MN).fill(1), stack = [0];
  seen[0] = 1;
  for (let h = v; stack.length;) {
    const c = stack[stack.length - 1], cx = c % MN, cy = (c / MN) | 0;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ex, ey]) => cx + ex >= 0 && cy + ey >= 0 && cx + ex < MN && cy + ey < MN && !seen[cx + ex + (cy + ey) * MN]);
    if (!nb.length) { stack.pop(); continue; }
    h = mix(h + 1);
    const [ex, ey] = nb[h % nb.length], nc = cx + ex + (cy + ey) * MN;
    if (ex === 1) east[c] = 0; else if (ex === -1) east[nc] = 0; else if (ey === 1) south[c] = 0; else south[nc] = 0;
    seen[nc] = 1; stack.push(nc);
  }
  const x0 = mx - (MN * MC) / 2, z0 = mz - (MN * MC) / 2;
  for (let c = 0; c < MN * MN; c++) {
    const cx = c % MN, cy = (c / MN) | 0;
    if (east[c] && cx < MN - 1) B.box('plain', ht, hh, MC + ht, x0 + (cx + 1) * MC, 0, z0 + (cy + 0.5) * MC, hedge);
    if (south[c] && cy < MN - 1) B.box('plain', MC + ht, hh, ht, x0 + (cx + 0.5) * MC, 0, z0 + (cy + 1) * MC, hedge);
  }
  for (let k = 0; k < MN; k++) {
    B.box('plain', MC + ht, hh, ht, x0 + (k + 0.5) * MC, 0, z0, hedge);
    if (k !== 0) B.box('plain', MC + ht, hh, ht, x0 + (k + 0.5) * MC, 0, z0 + MN * MC, hedge);
    B.box('plain', ht, hh, MC + ht, x0, 0, z0 + (k + 0.5) * MC, hedge);
    if (k !== 0) B.box('plain', ht, hh, MC + ht, x0 + MN * MC, 0, z0 + (k + 0.5) * MC, hedge);
  }
  const sx = x0 + (Math.floor(MN / 2) + 0.5) * MC, sz = z0 + (Math.floor(MN / 2) - 0.5) * MC;
  B.cyl(MC * 0.2, MC * 0.23, MC * 0.2, sx, 0.01, sz, '#cfcbc3', 8);
  B.cyl(MC * 0.08, MC * 0.1, MC * 0.6, sx, 0.01 + MC * 0.2, sz, '#e8e4dc', 6);
}

// A park bench at (x, z) turned by r; its back is on the -z side before turning.
function bench(B, x, z, r) {
  B.box('plain', 0.18, 0.02, 0.05, x, 0.03, z, '#8a6a48', { rot: r });
  B.box('plain', 0.18, 0.04, 0.012, x - Math.sin(r) * 0.022, 0.05, z - Math.cos(r) * 0.022, '#8a6a48', { rot: r });
  for (const s of [-1, 1]) B.box('plain', 0.012, 0.03, 0.04, x + Math.cos(r) * s * 0.08, 0, z - Math.sin(r) * s * 0.08, '#4a4f55', { rot: r });
}

// One roller-coaster car on the track from a to b ([x, y, z]): a chassis on the
// rails, a body following the slope, a rider, and a nose on the lead car.
function coasterCar(B, a, b, col, lead, n) {
  const at = (t) => a.map((u, i) => u + (b[i] - u) * t), p = at(0.1), q = at(0.9), m = at(0.45);
  B.beam(p[0], p[1] + 0.02, p[2], q[0], q[1] + 0.02, q[2], 0.024, '#3a3f45', 4);
  B.beam(p[0], p[1] + 0.05, p[2], q[0], q[1] + 0.05, q[2], 0.042, col, 4);
  B.beam(p[0], p[1] + 0.09, p[2], m[0], m[1] + 0.09, m[2], 0.02, col, 4);            // seat back
  seated(B, (m[0] + q[0]) / 2, (m[2] + q[2]) / 2, n, (m[1] + q[1]) / 2 + 0.05);
  if (lead) B.sphere(0.04, q[0], q[1] + 0.05, q[2], '#f2c43d');
}

// Amusement park on 7x7 tiles (as big as the central park), fenced all round, with
// lawns: a big hilly roller coaster with a loop at the back, a Ferris wheel, a hedge maze, a drop tower, a viking ship,
// a swing ride, a carousel with horses on the central plaza, a launched loop
// coaster, a haunted house and bumper cars, food stalls, fountains, benches, trees and an entrance gate.
function amusementpark(B, b) {
  const v = b.v, post = '#dcdcdc';
  const track = pick(['#e2574c', '#3a78c2', '#3aa776'], v);
  const path = '#e4d6b0';
  B.box('plain', 0.5, 0.014, 4.0, 0, 0, 1.5, path);                               // promenade from the gate
  B.box('plain', 6.2, 0.014, 0.4, 0, 0, 0.6, path);                               // cross promenade
  B.cyl(0.85, 0.85, 0.016, 0, 0, 0.6, path, 24);                                  // central plaza
  for (const [x, z, w, d] of [[-1.0, -2.05, 4.6, 2.5], [-2.025, 2.15, 2.65, 2.4], [2.025, 3.025, 2.65, 0.65], [2.325, -2.3, 2.05, 2.1]]) B.box('plain', w, 0.008, d, x, 0, z, '#7fb24a'); // lawns
  // Roller coaster at the back: two straights joined by two bends, high over the
  // bends and low on the straights (the station on the front one, the loop on the
  // back one); the track never dips below 0.2.
  const cxr = -1.0, czr = -2.0, rz = 1.15, Ls = 1.0, pts = [], n = 56;
  const q = (Math.PI * rz) / 2, per = 4 * q + 4 * Ls;
  const along = (d) => {                                                          // a point d along the track from the middle of the right bend
    d = ((d % per) + per) % per;
    if (d < q) { const a = d / rz; return [cxr + Ls + Math.cos(a) * rz, czr + Math.sin(a) * rz]; }
    d -= q;
    if (d < 2 * Ls) return [cxr + Ls - d, czr + rz];
    d -= 2 * Ls;
    if (d < 2 * q) { const a = Math.PI / 2 + d / rz; return [cxr - Ls + Math.cos(a) * rz, czr + Math.sin(a) * rz]; }
    d -= 2 * q;
    if (d < 2 * Ls) return [cxr - Ls + d, czr - rz];
    d -= 2 * Ls;
    const a = (3 * Math.PI) / 2 + d / rz; return [cxr + Ls + Math.cos(a) * rz, czr + Math.sin(a) * rz];
  };
  for (let i = 0; i < n; i++) {
    const u = i / n, [x, z] = along(u * per);
    pts.push([x, 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(4 * Math.PI * u), 1.5), z]);
  }
  const L0 = 39, L1 = 45;                                                        // the back straight from pts[L0] to pts[L1] goes through the loop
  pts.forEach(([x, y, z], i) => {
    const [x2, y2, z2] = pts[(i + 1) % n];
    if (i >= L0 && i < L1) { if (i % 2 === 0) B.beam(x, 0, z, x, y - 0.02, z, 0.013, post); return; }
    const len = Math.hypot(x2 - x, z2 - z), ox = -(z2 - z) / len * 0.035, oz = (x2 - x) / len * 0.035;
    for (const s of [-1, 1]) B.beam(x + s * ox, y, z + s * oz, x2 + s * ox, y2, z2 + s * oz, 0.012, track);
    if (i % 2 === 0) B.beam(x, 0, z, x, y - 0.02, z, 0.013, post);
  });
  for (let k = 0; k < 5; k++) coasterCar(B, pts[8 + k], pts[9 + k], pick(BRIGHT, v + k, 5), k === 4, v + k * 7); // a train over a hill
  {                                                                               // a loop at the lowest point, in line with the track
    // Middle of the back straight, heading +x: the track runs in, climbs a teardrop loop
    // and comes out beside where it went in, then eases back onto the straight.
    const [x0, y0, z0] = [cxr, pts[42][1], czr - rz], Rx = 0.32, Ry = 0.44, W = 0.045;
    const P = (a, o) => [x0 + Math.sin(a) * Rx * (1 - 0.25 * Math.sin(a / 2) ** 4), y0 + Ry - Math.cos(a) * Ry, z0 + (a / (Math.PI * 2) - 0.5) * 2 * W + o];
    for (let i = 0; i < 32; i++) for (const o of [-0.035, 0.035]) B.beam(...P((i / 32) * Math.PI * 2, o), ...P(((i + 1) / 32) * Math.PI * 2, o), 0.012, track);
    for (const [[ax, ay, az], [bx, by, bz]] of [[pts[L0], [x0, y0, z0 - W]], [[x0, y0, z0 + W], pts[L1]]]) {
      for (let k = 0; k < 4; k++) {                                                 // eased S-bends in and out of the loop
        const e = (t) => t * t * (3 - 2 * t), t1 = k / 4, t2 = (k + 1) / 4;
        for (const o of [-0.035, 0.035]) B.beam(ax + (bx - ax) * t1, ay + (by - ay) * t1, az + (bz - az) * e(t1) + o, ax + (bx - ax) * t2, ay + (by - ay) * t2, az + (bz - az) * e(t2) + o, 0.012, track);
      }
    }
    const R2 = Ry, ux = 1, uz = 0;
    const tops = [-0.2, 0.2].map((o) => [x0 - uz * o, y0 + R2 * 2 + 0.06, z0 + ux * o]);
    for (const [x, y, z] of tops) B.beam(x, 0, z, x, y, z, 0.018, post);
    B.beam(...tops[0], ...tops[1], 0.018, post);
  }
  const [stx, sty, stz] = pts[Math.round(n / 4)];                                 // station under the front straight
  B.box('plain', 0.7, sty - 0.03, 0.34, stx, 0, stz, '#f6f1e6');
  B.box('plain', 0.76, 0.04, 0.4, stx, sty + 0.12, stz, track);
  for (const s of [-1, 1]) B.box('plain', 0.03, 0.15, 0.03, stx + s * 0.35, sty - 0.03, stz + 0.18, '#dcdcdc');
  // Drop tower, back right.
  const dx = 2.6, dz = -2.7;
  B.cyl(0.24, 0.28, 0.08, dx, 0, dz, '#9a948a', 12);
  B.cyl(0.07, 0.08, 2.6, dx, 0.08, dz, '#e8e8e8', 8);
  B.cyl(0.2, 0.2, 0.1, dx, 1.7, dz, pick(BRIGHT, v, 8), 12);
  B.cyl(0.1, 0.07, 0.16, dx, 2.68, dz, '#e2574c', 8);
  B.sphere(0.045, dx, 2.88, dz, '#f2c43d');
  // Viking ship: a longship swinging under an A-frame.
  const vx = 2.25, vz = -0.75, py = 0.95, sw = 0.5, arm = 0.62;
  B.box('plain', 1.6, 0.03, 0.9, vx, 0, vz, '#9a948a');
  for (const s of [-1, 1]) {
    for (const l of [-1, 1]) B.beam(vx + l * 0.55, 0.03, vz + s * 0.38, vx, py, vz + s * 0.38, 0.025, '#5d6b78');
  }
  B.beam(vx, py, vz - 0.4, vx, py, vz + 0.4, 0.03, '#5d6b78');                   // axle
  const hc = [vx + Math.sin(sw) * arm, py - Math.cos(sw) * arm], dir = [Math.cos(sw), Math.sin(sw)];
  const e1 = [hc[0] - dir[0] * 0.55, hc[1] - dir[1] * 0.55], e2 = [hc[0] + dir[0] * 0.55, hc[1] + dir[1] * 0.55];
  B.beam(e1[0], e1[1], vz, e2[0], e2[1], vz, 0.13, '#8a5a34', 6);                 // hull
  B.beam(e1[0] + dir[0] * 0.08, e1[1] + dir[1] * 0.08 + 0.1, vz, e2[0] - dir[0] * 0.08, e2[1] - dir[1] * 0.08 + 0.1, vz, 0.09, '#6b4428', 6); // gunwale
  B.beam(e2[0], e2[1], vz, e2[0] + dir[0] * 0.08 - dir[1] * 0.12, e2[1] + dir[1] * 0.08 + 0.26, vz, 0.035, '#6b4428');   // dragon neck
  B.sphere(0.05, e2[0] + dir[0] * 0.1 - dir[1] * 0.13, e2[1] + dir[1] * 0.1 + 0.29, vz, '#2e8b57');                    // dragon head
  B.beam(e1[0], e1[1], vz, e1[0] - dir[0] * 0.06 - dir[1] * 0.1, e1[1] - dir[1] * 0.06 + 0.2, vz, 0.03, '#6b4428');     // tail
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {                           // shields along both sides
    const t = -0.38 + k * 0.19, x = hc[0] + dir[0] * t, y = hc[1] + dir[1] * t + 0.06;
    B.sphere(0.035, x, y, vz + s * 0.12, k % 2 ? '#f2c43d' : '#d9302a');
  }
  for (const s of [-1, 1]) for (const e of [e1, e2]) B.beam(vx, py, vz + s * 0.3, e[0], e[1] + 0.08, vz + s * 0.1, 0.014, '#9aa3ab'); // arms
  // Swing ride (chair-o-plane), left of the plaza.
  const sx = -2.2, sz = 0.6;
  B.cyl(0.05, 0.06, 0.85, sx, 0, sz, '#e8e8e8', 8);
  B.pyramid(0.4, 0.16, sx, 0.85, sz, pick(BRIGHT, v, 11), 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = 0.5, x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
    B.beam(sx + Math.cos(a) * 0.35, 0.88, sz + Math.sin(a) * 0.35, x, 0.48, z, 0.004, '#bdbdbd');
    B.box('plain', 0.05, 0.03, 0.05, x, 0.46, z, pick(BRIGHT, v + i, 2));
  }
  // Carousel on the central plaza.
  const cx = 0, cz = 0.6;
  B.cyl(0.5, 0.52, 0.07, cx, 0, cz, '#d8cfbe', 16);
  B.cyl(0.05, 0.05, 0.42, cx, 0.07, cz, '#d8b74a', 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, x = cx + Math.cos(a) * 0.38, z = cz + Math.sin(a) * 0.38;
    B.cyl(0.008, 0.008, 0.35, x, 0.07, z, '#d8b74a', 4);
    horse(B, x, z, -a - Math.PI / 2, i % 3 ? '#f6f1e6' : pick(BRIGHT, v + i, 2), undefined, 0.09 + (i % 2) * 0.04); // riding round, up and down
  }
  B.pyramid(0.56, 0.18, cx, 0.42, cz, '#e2574c', 16);
  B.pyramid(0.3, 0.14, cx, 0.54, cz, '#f6f1e6', 16);
  B.box('plain', 0.012, 0.14, 0.012, cx, 0.68, cz, '#6b4a33');
  // Launched loop coaster, front left: a straight track on posts with one upright
  // loop in a steel frame, a station at the end and a train.
  const lz2 = 2.35, ly2 = 0.22, LR = 0.42, lx0 = -3.15, lx1 = -1.05, lmx = -2.2, ltrack = pick(['#f08a3c', '#9b6fd1', '#3a78c2'], v, 14);
  for (const s of [-1, 1]) {
    B.beam(lx0 + 0.3, ly2, lz2 + s * 0.035, lmx, ly2, lz2 + s * 0.035, 0.012, ltrack); // in and out of the loop, side by side
    B.beam(lmx, ly2, lz2 + s * 0.035 + 0.07, lx1, ly2, lz2 + s * 0.035 + 0.07, 0.012, ltrack);
  }
  {                                                                               // the far end curves up into a vertical spike, so the train runs up, stops and rolls back
    const SR = 0.3, sx0 = lx0 + SR, spTop = 1.55;
    for (let i = 0; i < 8; i++) for (const o of [-1, 1]) {
      const a = (i / 8) * Math.PI / 2, a2 = ((i + 1) / 8) * Math.PI / 2;
      B.beam(sx0 - Math.sin(a) * SR, ly2 + SR - Math.cos(a) * SR, lz2 + o * 0.035, sx0 - Math.sin(a2) * SR, ly2 + SR - Math.cos(a2) * SR, lz2 + o * 0.035, 0.012, ltrack);
    }
    for (const o of [-1, 1]) B.beam(lx0, ly2 + SR, lz2 + o * 0.035, lx0, spTop, lz2 + o * 0.035, 0.012, ltrack);
    B.beam(lx0 - 0.08, 0, lz2, lx0 - 0.08, spTop + 0.05, lz2, 0.03, post);            // spike tower
    for (let y = 0.5; y < spTop; y += 0.25) B.beam(lx0 - 0.08, y, lz2, lx0, y, lz2, 0.008, post);
    for (const o of [-1, 1]) B.beam(lx0 - 0.08, 0, lz2 + o * 0.28, lx0 - 0.08, spTop * 0.6, lz2, 0.014, post);
  }
  for (const x of [lx0 + 0.3, -2.85, -2.55, -1.85, -1.55, -1.25]) B.beam(x, 0, lz2 + (x > lmx ? 0.07 : 0), x, ly2 - 0.01, lz2 + (x > lmx ? 0.07 : 0), 0.014, post);
  for (let i = 0; i < 28; i++) {                                                  // the loop, drifting sideways by one track width
    const a = (i / 28) * Math.PI * 2, a2 = ((i + 1) / 28) * Math.PI * 2;
    for (const s of [-1, 1]) B.beam(lmx + Math.sin(a) * LR, ly2 + LR - Math.cos(a) * LR, lz2 + s * 0.035 + a / (Math.PI * 2) * 0.07,
      lmx + Math.sin(a2) * LR, ly2 + LR - Math.cos(a2) * LR, lz2 + s * 0.035 + a2 / (Math.PI * 2) * 0.07, 0.012, ltrack);
  }
  for (const z of [lz2 - 0.16, lz2 + 0.23]) B.beam(lmx, 0, z, lmx, ly2 + LR * 2 + 0.06, z, 0.018, post); // frame posts beside the loop
  B.beam(lmx, ly2 + LR * 2 + 0.06, lz2 - 0.16, lmx, ly2 + LR * 2 + 0.06, lz2 + 0.23, 0.018, post);       // and the bar over the top
  B.box('plain', 0.5, ly2 - 0.02, 0.36, lx1 + 0.05, 0, lz2 + 0.07, '#f6f1e6');        // station
  B.box('plain', 0.56, 0.04, 0.42, lx1 + 0.05, ly2 + 0.14, lz2 + 0.07, ltrack);
  for (let k = 0; k < 3; k++) coasterCar(B, [lx1 - 0.05 - k * 0.17, ly2, lz2 + 0.07], [lx1 - 0.21 - k * 0.17, ly2, lz2 + 0.07], pick(BRIGHT, v + k, 6), k === 2, v + k * 5);
  // Ferris wheel between the swing ride and the loop coaster.
  const fwx = -1.75, fwz = 1.6, fhy = 0.72, FR = 0.55, rim = pick(BRIGHT, v, 15);
  B.box('plain', 0.8, 0.02, 0.4, fwx, 0, fwz, '#9a948a');
  for (const o of [-1, 1]) for (const l of [-1, 1]) B.beam(fwx + l * 0.32, 0.02, fwz + o * 0.14, fwx, fhy, fwz + o * 0.06, 0.018, '#e8e8e8');
  B.beam(fwx, fhy, fwz - 0.09, fwx, fhy, fwz + 0.09, 0.03, '#9aa3ab');
  for (const o of [-1, 1]) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, a2 = ((i + 1) / 16) * Math.PI * 2;
    B.beam(fwx + Math.cos(a) * FR, fhy + Math.sin(a) * FR, fwz + o * 0.05, fwx + Math.cos(a2) * FR, fhy + Math.sin(a2) * FR, fwz + o * 0.05, 0.01, rim);
    if (i % 2 === 0) B.beam(fwx, fhy, fwz + o * 0.05, fwx + Math.cos(a) * FR, fhy + Math.sin(a) * FR, fwz + o * 0.05, 0.004, '#dcdcdc');
  }
  for (let i = 0; i < 8; i++) {                                                   // cabins hanging level
    const a = (i / 8) * Math.PI * 2 + 0.2, x = fwx + Math.cos(a) * FR, y = fhy + Math.sin(a) * FR;
    B.beam(x, y, fwz, x, y - 0.04, fwz, 0.005, '#9aa3ab');
    B.box('plain', 0.08, 0.07, 0.08, x, y - 0.11, fwz, pick(BRIGHT, v + i, 3));
    B.box('plain', 0.09, 0.015, 0.09, x, y - 0.045, fwz, '#f6f1e6');
  }
  hedgeMaze(B, 1.8, -1.95, 6, 0.15, v);                                          // hedge maze, back right
  // Haunted house: a crooked dark mansion with a tower, glowing windows, a dead tree and graves.
  const hx = 2.35, hz = 1.15, hw = '#8f84a0', roofC = '#3a3344';     // pale, weathered walls so the windows show
  B.box('plain', 1.0, 0.014, 0.66, hx, 0, hz, '#6b6255');
  B.box('wall', 0.8, 0.36, 0.42, hx, 0, hz - 0.05, hw, { cell: 0.16, floorH: 0.18 });
  B.gable(0.86, 0.2, 0.48, hx, 0.36, hz - 0.05, roofC);
  B.box('plain', 0.22, 0.62, 0.22, hx + 0.32, 0, hz - 0.12, hw);                    // tower
  B.pyramid(0.19, 0.32, hx + 0.32, 0.62, hz - 0.12, roofC);
  for (const [x, y] of [[-0.25, 0.08], [0.05, 0.08], [-0.25, 0.24], [0.05, 0.24], [0.32 - 0.0, 0.42]]) B.box('plain', 0.07, 0.07, 0.01, hx + x, y, hz + (x > 0.3 ? 0.0 : 0.165), (x * 10 | 0) % 2 ? '#9be36a' : '#f0a23a');
  B.box('plain', 0.12, 0.14, 0.012, hx - 0.1, 0, hz + 0.166, '#1b1820');            // door
  B.beam(hx - 0.42, 0, hz + 0.25, hx - 0.4, 0.3, hz + 0.22, 0.014, '#3a3028');      // dead tree
  for (const [a, l] of [[0.6, 0.12], [2.4, 0.1], [4.0, 0.09]]) B.beam(hx - 0.4, 0.22, hz + 0.22, hx - 0.4 + Math.cos(a) * l, 0.3, hz + 0.22 + Math.sin(a) * l, 0.006, '#3a3028');
  for (let k = 0; k < 4; k++) B.box('plain', 0.05, 0.06, 0.015, hx - 0.25 + k * 0.17, 0.014, hz + 0.27, '#9a9690'); // graves
  for (const s of [-1, 1]) B.box('plain', 1.0, 0.06, 0.008, hx, 0.014, hz + s * 0.33, '#2b2733'); // iron railings
  // Bumper cars, front right, under a striped roof.
  const bx = 2.2, bz = 2.2;
  B.box('plain', 1.3, 0.03, 0.9, bx, 0, bz, '#6f7782');
  for (const [ox, oz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) B.box('plain', 0.03, 0.45, 0.03, bx + ox, 0, bz + oz, '#dcdcdc');
  for (let k = 0; k < 5; k++) B.box('plain', 0.27, 0.03, 0.94, bx - 0.54 + k * 0.27, 0.45, bz, k % 2 ? '#f6f1e6' : pick(BRIGHT, v, 13));
  for (const s of [-1, 1]) { B.box('plain', 1.3, 0.04, 0.03, bx, 0.03, bz + s * 0.44, '#2b2b2b'); B.box('plain', 0.03, 0.04, 0.9, bx + s * 0.64, 0.03, bz, '#2b2b2b'); } // rubber border
  for (let k = 0; k < 12; k++) {                                                   // cars bumping about, each with a driver and a pole
    const x = bx - 0.5 + (k % 4) * 0.33 + ((mix(v + (k) * 7919) % 9) - 4) * 0.012, z = bz - 0.3 + Math.floor(k / 4) * 0.3 + ((mix(v + (k + 20) * 7919) % 9) - 4) * 0.012;
    const r = (mix(v + (k + 40) * 7919) % 628) / 100, c = pick(BRIGHT, v + k * 3, 1);
    B.box('plain', 0.11, 0.035, 0.08, x, 0.03, z, '#2b2b2b', { rot: r });         // rubber skirt
    B.box('plain', 0.09, 0.04, 0.065, x, 0.045, z, c, { rot: r });
    seated(B, x, z, v + k, 0.07);
    B.cyl(0.003, 0.003, 0.33, x, 0.085, z, '#bdbdbd', 3);
  }
  // Food stalls along the promenades.
  for (const [x, z] of [[-0.55, 1.6], [-0.55, 2.2], [0.55, 1.6], [0.55, 2.2], [-1.3, 0.15], [1.3, 0.15], [-0.6, -0.2], [0.75, -0.25]]) {
    B.box('plain', 0.24, 0.14, 0.2, x, 0, z, '#f6f1e6');
    B.pyramid(0.19, 0.15, x, 0.14, z, pick(BRIGHT, v + ((x * 7 + z * 3) | 0), 4));
  }
  // Trees and benches.
  for (const [x, z] of [[-3.2, 3.2], [3.2, 3.2], [-1.0, 3.2], [1.0, 3.2], [-0.9, 1.05], [1.0, -1.6], [-3.25, -0.6]]) {
    B.cyl(0.025, 0.03, 0.16, x, 0, z, '#7a5634', 5);
    B.sphere(0.17, x, 0.3, z, '#5a9a44');
  }
  // Fountains: one on the promenade, one by the drop tower.
  for (const [x, z, r] of [[0, 2.75, 0.26], [2.95, -1.6, 0.22]]) {
    B.cyl(r + 0.12, r + 0.12, 0.018, x, 0, z, path, 18);
    B.cyl(r, r, 0.06, x, 0, z, '#cfcbc3', 18);
    B.cyl(r - 0.03, r - 0.03, 0.064, x, 0, z, '#4fb6e0', 18);
    B.cyl(0.03, 0.05, 0.18, x, 0.06, z, '#cfcbc3', 8);
    B.cyl(0.07, 0.02, 0.06, x, 0.24, z, '#bfe6f5', 8);
  }
  // Benches along both sides of the promenades, facing the walkway.
  for (const [x, z, r] of [[-0.33, 1.25, Math.PI / 2], [0.33, 1.25, -Math.PI / 2], [-0.33, 3.0, Math.PI / 2], [0.33, 3.0, -Math.PI / 2],
    [-1.55, 0.86, Math.PI], [1.55, 0.86, Math.PI], [-1.55, 0.34, 0], [1.55, 0.34, 0]]) {
    B.box('plain', 0.18, 0.02, 0.05, x, 0.03, z, '#8a6a48', { rot: r });
    B.box('plain', 0.18, 0.04, 0.012, x - Math.sin(r) * 0.022, 0.05, z - Math.cos(r) * 0.022, '#8a6a48', { rot: r });
    for (const s of [-1, 1]) B.box('plain', 0.012, 0.03, 0.04, x + Math.cos(r) * s * 0.08, 0, z - Math.sin(r) * s * 0.08, '#4a4f55', { rot: r });
  }
  // More trees inside the fence.
  for (const [x, z] of [[-1.7, 3.2], [-2.5, 3.25], [1.7, 3.2], [2.5, 3.25], [-3.25, -2.6], [3.25, -0.1], [-3.25, 1.6], [3.3, -3.2], [-0.6, -0.5]]) {
    B.cyl(0.025, 0.03, 0.16, x, 0, z, '#7a5634', 5);
    B.sphere(0.15, x, 0.28, z, pick(['#5a9a44', '#4f8f3e', '#68a84c'], v, (x * 3 + z) & 7));
  }
  // A picket fence all round, open at the gate.
  const fence = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), r = Math.atan2(-(z2 - z1), x2 - x1);
    B.box('plain', len, 0.012, 0.012, (x1 + x2) / 2, 0.09, (z1 + z2) / 2, '#f6f1e6', { rot: r });
    B.box('plain', len, 0.012, 0.012, (x1 + x2) / 2, 0.04, (z1 + z2) / 2, '#f6f1e6', { rot: r });
    for (let k = 0, n = Math.round(len / 0.09); k <= n; k++) B.box('plain', 0.016, 0.12, 0.016, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, k % 6 ? '#f6f1e6' : pick(BRIGHT, v, 10));
  };
  const E = 3.45;
  fence(-E, -E, E, -E); fence(-E, -E, -E, E); fence(E, -E, E, E);
  fence(-E, E, -0.55, E); fence(0.55, E, E, E);
  // Entrance gate.
  for (const x of [-0.45, 0.45]) {
    B.box('plain', 0.14, 0.65, 0.14, x, 0, 3.3, '#f6f1e6');
    B.pyramid(0.12, 0.16, x, 0.65, 3.3, pick(BRIGHT, v, 7));
  }
  B.box('plain', 1.0, 0.16, 0.06, 0, 0.5, 3.3, pick(BRIGHT, v, 9));
  B.box('plain', 0.74, 0.07, 0.065, 0, 0.54, 3.3, '#f2c43d');
}

// Water park on 7x3 tiles: wave pool with a beach (left), lazy river round a palm
// island (middle), slide tower with three slides into a splash pool (right),
// a kids' splash pad, sun loungers, changing rooms and a gate in front.
// On 7x7 tiles the 7x3 park above sits at the back, and the front gets a big
// family pool with a pirate ship, a racer slide, a picnic lawn and a car park.
// A sun lounger (head end raised) facing rot, now and then with a sunbather on a towel.
function lounger(B, x, z, rot, v, k) {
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
function parasol(B, x, z, c) {
  B.cyl(0.006, 0.006, 0.22, x, 0, z, '#888', 4);
  B.pyramid(0.14, 0.06, x, 0.22, z, c, 8);
}
// Lifeguard chair: a tall white seat on legs with a red-cross flag.
function lifeguard(B, x, z, rot, v) {
  placed(B, x, z, rot, () => {
    for (const s of [-1, 1]) B.beam(s * 0.04, 0, -0.03, s * 0.03, 0.2, 0, 0.008, '#f2f2ee', 4);
    B.box('plain', 0.08, 0.012, 0.06, 0, 0.2, 0, '#f2f2ee');
    B.box('plain', 0.08, 0.06, 0.01, 0, 0.2, -0.03, '#f2f2ee');
    seated(B, 0, 0.005, v, 0.212, '#d9302a');
    B.cyl(0.004, 0.004, 0.14, 0.045, 0.2, -0.03, '#9aa0a6', 4);
    B.box('plain', 0.004, 0.035, 0.05, 0.045, 0.3, -0.005, '#d9302a');
  });
}

function waterpark(B, b) {
  if (b.h === 7 && b.w === 7 && !b.core) {
    const v = b.v, water = '#4fb6e0';
    B.box('plain', 7, 0.008, 7, 0, 0, 0, '#ece4d2');
    placed(B, 0, -2, 0, () => waterpark(B, { ...b, w: 7, h: 3, core: true }));
    B.box('plain', 3.2, 0.03, 2.0, -1.7, 0, 1.3, '#d6d0c2');                       // family pool
    B.box('plain', 3.0, 0.035, 1.8, -1.7, 0, 1.3, water);
    B.box('plain', 1.0, 0.12, 0.36, -1.8, 0.03, 1.2, '#8a5a3a');                     // pirate ship
    B.cyl(0.02, 0.02, 0.6, -1.8, 0.15, 1.2, '#6b4a33', 5);
    B.box('plain', 0.012, 0.3, 0.36, -1.8, 0.4, 1.2, '#f6f1e6');
    B.box('plain', 0.15, 0.08, 0.008, -1.72, 0.72, 1.2, '#1b2128');
    for (let k = 0; k < 6; k++) B.cyl(0.06, 0.06, 0.03, -3.0 + k * 0.5, 0.03, 0.6 + (k % 2) * 1.3, pick(BRIGHT, v + k, 3), 10);
    const tx = 1.6, tz = 0.5, top = 1.1;                                           // racer slide: six lanes down a hill
    B.box('plain', 0.8, top, 0.6, tx, 0, tz, '#e8e8e8');
    B.box('plain', 0.9, 0.04, 0.7, tx, top, tz, '#d0d4d8');
    for (let k = 0; k < 6; k++) {
      const x = tx - 0.35 + k * 0.14;
      B.beam(x, top, tz + 0.3, x, 0.04, tz + 1.7, 0.05, BRIGHT[(k + v) % BRIGHT.length], 4);
    }
    B.box('plain', 1.0, 0.035, 0.4, tx, 0, tz + 1.85, water);
    B.box('plain', 1.8, 0.01, 1.0, 2.6, 0, 1.0, '#8fbf62');                          // picnic lawn
    for (const [x, z] of [[2.5, 0.7], [2.9, 1.2], [2.8, 0.6]]) { B.cyl(0.02, 0.025, 0.14, x + 0.4, 0, z, '#7a5634', 5); B.sphere(0.14, x + 0.4, 0.24, z, '#5a9a44'); }
    for (let k = 0; k < 3; k++) B.box('plain', 0.2, 0.05, 0.12, 2.5 + k * 0.3, 0.01, 1.25, '#9b6b44');
    for (let k = 0; k < 10; k++) {                                                   // loungers round the family pool
      lounger(B, -3.15 + k * 0.32, 0.18, 0, v, k);
      if (k % 3 === 1) parasol(B, -3.15 + k * 0.32 + 0.16, 0.18, pick(BRIGHT, v + k, 4));
    }
    for (let k = 0; k < 4; k++) lounger(B, 0.08, 0.6 + k * 0.28, -Math.PI / 2, v + 50, k);
    lifeguard(B, 0.1, 1.95, -Math.PI / 2, v);
    B.box('plain', 0.9, 0.012, 0.55, 2.75, 0, 2.05, '#c9a77a');                        // snack bar with a terrace
    B.box('plain', 0.5, 0.25, 0.25, 2.55, 0, 1.9, '#f2efe8');
    for (let k = 0; k < 6; k++) B.box('plain', 0.08, 0.012, 0.25, 2.34 + k * 0.08, 0.25, 1.9, k % 2 ? '#f6f1e6' : pick(BRIGHT, v, 8));
    for (let k = 0; k < 3; k++) cafeTable(B, 2.55 + k * 0.25, 2.2, v + k, 2, pick(BRIGHT, v + k, 5));
    for (const x of [-3.2, -0.25, 0.6]) palmTree(B, x, 2.45, 0.42);
    B.box('plain', 4.6, 0.012, 0.7, -0.8, 0, 3.0, '#8d9198');                        // car park
    for (let k = 0; k < 18; k++) car(B, -2.9 + k * 0.24, 3.0, pick(BRIGHT, v + k, 2));
    B.box('plain', 0.7, 0.4, 0.3, 2.3, 0, 3.0, '#f2efe8');                           // entrance
    B.box('plain', 0.9, 0.12, 0.4, 2.3, 0.4, 3.0, pick(BRIGHT, v, 6));
    return;
  }
  const v = b.v, water = '#4fb6e0', light = '#8fd3ee', deck = '#ece4d2';
  const palm = (x, z, h = 0.45) => {
    B.beam(x, 0, z, x + 0.05, h, z + 0.03, 0.022, '#8a6a48');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.beam(x + 0.05, h, z + 0.03, x + 0.05 + Math.cos(a) * 0.18, h - 0.07, z + 0.03 + Math.sin(a) * 0.18, 0.018, '#4f9a3e');
    }
  };
  B.box('plain', 6.9, 0.012, 2.9, 0, 0, 0, deck);
  // Wave pool with a sandy beach end.
  B.box('plain', 2.1, 0.03, 1.6, -2.3, 0, -0.55, '#d6d0c2');
  B.box('plain', 2.0, 0.035, 1.3, -2.3, 0, -0.65, water);
  for (let k = 0; k < 4; k++) B.box('plain', 1.9, 0.004, 0.04, -2.3, 0.035, -1.1 + k * 0.25, light);
  B.box('plain', 2.0, 0.03, 0.3, -2.3, 0, 0.2, '#ead9a6');                        // beach
  B.box('wall', 2.0, 0.3, 0.12, -2.3, 0, -1.35, '#f2efe8', { cell: 0.25, floorH: 0.3 }); // wave machine house
  // Lazy river round a palm island.
  const rx = -0.1, rz = -0.45;
  B.box('plain', 2.0, 0.03, 1.7, rx, 0, rz, '#d6d0c2');
  for (const [x, z, w, d] of [[0, -0.7, 1.9, 0.3], [0, 0.7, 1.9, 0.3], [-0.8, 0, 0.3, 1.1], [0.8, 0, 0.3, 1.1]]) {
    B.box('plain', w, 0.035, d, rx + x, 0, rz + z, water);
  }
  B.box('plain', 1.3, 0.05, 1.1, rx, 0, rz, '#8fbf62');                          // island
  palm(rx - 0.35, rz - 0.2); palm(rx + 0.3, rz + 0.15, 0.4); palm(rx + 0.05, rz - 0.3, 0.5);
  B.box('plain', 0.2, 0.08, 0.04, rx - 0.35, 0.18, rz + 0.75, '#c9b38a');          // bridge over the river
  for (let k = 0; k < 5; k++) {                                                  // rubber rings floating
    const [x, z] = [[-0.6, -0.7], [0.3, -0.7], [0.8, 0.2], [-0.2, 0.7], [-0.8, -0.3]][k];
    B.cyl(0.06, 0.06, 0.03, rx + x, 0.03, rz + z, pick(BRIGHT, v + k, 3), 10);
  }
  // Slide tower and splash pool.
  const tx = 2.2, tz = -0.85, top = 1.5;
  for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B.box('plain', 0.04, top, 0.04, tx + ox, 0, tz + oz, '#e8e8e8');
  for (let y = 0.4; y < top; y += 0.4) B.box('plain', 0.46, 0.03, 0.46, tx, y, tz, '#d0d4d8');
  B.box('plain', 0.5, 0.04, 0.5, tx, top, tz, '#f2f2ee');
  B.pyramid(0.38, 0.2, tx, top + 0.24, tz, pick(BRIGHT, v, 6));
  for (const [ox, oz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) B.box('plain', 0.02, 0.24, 0.02, tx + ox, top, tz + oz, '#e8e8e8');
  const px = 2.55, pz = 0.4;
  B.box('plain', 1.3, 0.03, 0.9, px, 0, pz, '#d6d0c2');
  B.box('plain', 1.2, 0.035, 0.8, px, 0, pz, water);
  const slide = (pts, col) => pts.forEach(([x, y, z], i) => {
    if (i + 1 >= pts.length) return;
    const [x2, y2, z2] = pts[i + 1];
    B.beam(x, y, z, x2, y2, z2, 0.045, col, 6);
    if (i % 3 === 1 && y > 0.25) B.beam(x, 0, z, x, y - 0.04, z, 0.012, '#dcdcdc');
  });
  const spiral = [];                                                             // spiral slide
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 4.5, r = 0.5;
    spiral.push([tx - 0.15 + Math.cos(a) * r - 0.5, top - (i / 28) * (top - 0.08), tz + 0.15 + Math.sin(a) * r * 0.8 + (i / 28) * 1.0]);
  }
  slide(spiral, pick(['#f2c43d', '#e86a92', '#3aa776'], v));
  slide([[tx + 0.2, top, tz + 0.1], [2.45, 0.9, 0.0], [2.5, 0.3, 0.35], [2.5, 0.06, 0.55]], '#e2574c'); // steep drop
  const wavy = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    wavy.push([tx + 0.25 + t * 0.8, top * 0.8 * (1 - t) + 0.08 + Math.sin(t * Math.PI * 3) * 0.08 * (1 - t), tz + 0.05 + t * 1.1]);
  }
  slide(wavy, '#3a78c2');
  // Kids' splash pad.
  const kx = 1.05, kz = 0.9;
  B.cyl(0.38, 0.4, 0.03, kx, 0, kz, '#7fc6e6', 16);
  B.cyl(0.03, 0.03, 0.3, kx, 0.03, kz, '#e8e8e8', 6);
  B.cyl(0.16, 0.04, 0.06, kx, 0.3, kz, pick(BRIGHT, v, 9), 10);                   // mushroom fountain
  B.cyl(0.05, 0.04, 0.08, kx + 0.22, 0.03, kz - 0.1, '#f2c43d', 8);
  // Sun loungers and umbrellas along the beach and the promenade, a lifeguard at the wave pool.
  for (let i = 0; i < 6; i++) {
    const x = -3.1 + i * 0.32, z = 0.62;
    lounger(B, x, z, Math.PI, v, i);
    if (i % 2 === 0) parasol(B, x + 0.12, z, pick(BRIGHT, v + i, 4));
  }
  for (let i = 0; i < 5; i++) lounger(B, 1.55 + i * 0.2, 1.05, Math.PI, v + 20, i); // by the splash pool
  lifeguard(B, -1.2, 0.2, Math.PI, v + 3);
  // Changing rooms with a gate in front.
  B.box('wall', 1.2, 0.3, 0.35, -0.3, 0, 1.1, '#f6f1e6', { cell: 0.25, floorH: 0.3 });
  B.box('plain', 1.26, 0.04, 0.41, -0.3, 0.3, 1.1, pick(BRIGHT, v, 7));
  for (const x of [0.55, 0.95]) {
    B.box('plain', 0.1, 0.5, 0.1, x, 0, 1.35, '#f6f1e6');
    B.sphere(0.07, x, 0.56, 1.35, '#4fb6e0');
  }
  B.box('plain', 0.52, 0.12, 0.06, 0.75, 0.38, 1.35, '#3a78c2');
  B.box('plain', 0.36, 0.05, 0.065, 0.75, 0.41, 1.35, '#f2f2ee');
  palm(-3.3, 1.2); palm(3.25, 1.25, 0.4); palm(1.6, 1.3, 0.38);
}

// Cathedral on 7x3 tiles. Drawn with the nave along z (west front at +z), then
// turned so the nave runs along the lot and its long north side, with trees and
// benches, faces the street. Latin-cross plan: nave with aisles and flying
// buttresses, a transept, a crossing spire, an apse ringed by chapels, and a
// west front with two spired towers, three portals and a rose window.
function cathedral(B, b) {
  B.turn = Math.PI / 2;                                                          // model +z -> lot +x, model -x -> lot front (+z)
  const stone = pick(['#e6dcc8', '#d9ccb2', '#cfc4b4'], b.v), roof = pick(['#5a4a45', '#4f6470', '#6b6f73'], b.v, 3);
  const trim = '#b9ab92', gold = '#d8b74a', glassC = '#5d7fb3';
  const cx = 0.15, H = 1.9, sp = 3.2, tsp = 2.6;                                                     // body axis (x) and nave wall height
  const n0 = -1.9, n1 = 2.3;                                                     // nave from the crossing end to the west front
  const tz = -0.6;                                                               // transept centre
  // Nave.
  B.box('wall', 1.15, H, n1 - n0, cx, 0, (n0 + n1) / 2, stone, { cell: 0.16, floorH: H / 3 });
  gableRoof(B, { w: 1.25, d: n1 - n0, h: 0.72, ridge: 'z' }, cx, H, (n0 + n1) / 2, roof);
  // Aisles with flying buttresses.
  for (const s of [-1, 1]) {
    B.box('wall', 0.42, H * 0.55, n1 - n0 - 0.1, cx + s * 0.79, 0, (n0 + n1) / 2, stone, { cell: 0.16, floorH: H * 0.55 / 2 });
    B.box('plain', 0.46, 0.05, n1 - n0 - 0.06, cx + s * 0.79, H * 0.55, (n0 + n1) / 2, roof);
    for (let z = n0 + 0.25; z < n1 - 0.2; z += 0.5) {
      if (Math.abs(z - tz) < 0.6) continue;                                      // the transept
      B.box('plain', 0.1, H * 0.8, 0.1, cx + s * 1.08, 0, z, trim);
      B.pyramid(0.07, 0.16, cx + s * 1.08, H * 0.8, z, trim);
      B.beam(cx + s * 1.08, H * 0.72, z, cx + s * 0.6, H * 0.94, z, 0.03, trim);
    }
  }
  // Transept.
  B.box('wall', 2.7, H, 1.0, cx, 0, tz, stone, { cell: 0.16, floorH: H / 3 });
  B.gable(2.7, 0.62, 1.1, cx, H, tz, roof);
  for (const s of [-1, 1]) B.add('plain', new THREE.CircleGeometry(0.2, 18), glassC, cx + s * 1.352, H * 0.6, tz, s * Math.PI / 2);
  // Crossing tower and spire.
  B.box('wall', 0.7, 0.6, 0.7, cx, H + 0.45, tz, stone, { cell: 0.15, floorH: 0.55 });
  for (const s of [-1, 1]) for (const d of [-1, 1]) B.pyramid(0.04, 0.24, cx + s * 0.32, H + 1.05, tz + d * 0.32, trim);
  B.pyramid(0.48, sp, cx, H + 1.05, tz, roof, 8);
  B.box('plain', 0.02, 0.24, 0.02, cx, H + 1.02 + sp, tz, gold);
  B.box('plain', 0.1, 0.02, 0.02, cx, H + 1.17 + sp, tz, gold);
  // Apse and its chapels.
  const az = n0 - 0.3;
  B.drum('wall', 0.62, H, cx, 0, az, stone, { cell: 0.15, floorH: H / 3 });
  B.pyramid(0.68, 0.6, cx, H, az, roof, 14);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + i * 0.14), x = cx + Math.cos(a) * 0.78, z = az + Math.sin(a) * 0.78;
    B.cyl(0.14, 0.14, H * 0.5, x, 0, z, stone, 8);
    B.pyramid(0.15, 0.18, x, H * 0.5, z, roof, 8);
  }
  // West front: two towers, three portals, a rose window.
  const fz = n1, th = 4.0;
  for (const s of [-1, 1]) {
    const x = cx + s * 0.7;
    B.box('wall', 0.56, th, 0.56, x, 0, fz, stone, { cell: 0.14, floorH: th / 7 });
    for (const c of [-1, 1]) B.box('plain', 0.07, th, 0.07, x + c * 0.27, 0, fz + 0.26, trim);   // corner buttresses
    B.box('plain', 0.6, 0.06, 0.6, x, th, fz, trim);
    B.box('wall', 0.4, 0.45, 0.4, x, th + 0.06, fz, stone, { cell: 0.13, floorH: 0.45 });         // belfry
    B.pyramid(0.31, tsp, x, th + 0.51, fz, roof, 8);
    B.box('plain', 0.016, 0.16, 0.016, x, th + 0.5 + tsp, fz, gold);
    for (const c of [-1, 1]) for (const d of [-1, 1]) B.pyramid(0.04, 0.2, x + c * 0.24, th + 0.06, fz + d * 0.24, trim);
    B.box('plain', 0.16, 0.32, 0.03, x, 0, fz + 0.29, '#5a3e2b');                                 // side portal
    gableRoof(B, { w: 0.22, d: 0.06, h: 0.12, ridge: 'z' }, x, 0.32, fz + 0.3, trim);
  }
  B.box('wall', 0.84, H + 0.3, 0.16, cx, 0, fz + 0.12, stone, { cell: 0.2, floorH: (H + 0.3) / 2 });
  gableRoof(B, { w: 0.86, d: 0.18, h: 0.5, ridge: 'z' }, cx, H + 0.3, fz + 0.12, stone);
  B.add('plain', new THREE.CircleGeometry(0.28, 20), glassC, cx, H * 0.78, fz + 0.205);           // rose window
  B.add('plain', new THREE.CircleGeometry(0.09, 12), '#e6c95a', cx, H * 0.78, fz + 0.207);
  B.box('plain', 0.32, 0.46, 0.03, cx, 0, fz + 0.21, '#5a3e2b');                                 // great door
  gableRoof(B, { w: 0.4, d: 0.06, h: 0.16, ridge: 'z' }, cx, 0.46, fz + 0.23, trim);
  B.box('plain', 1.5, 0.05, 0.3, cx, 0, fz + 0.45, trim);                                         // steps
  // Square in front of the west front, with a fountain.
  B.cyl(0.3, 0.32, 0.07, cx, 0, 3.05, '#bdb5a6', 18);
  B.cyl(0.26, 0.26, 0.02, cx, 0.06, 3.05, '#5aa6d6', 18);
  B.cyl(0.04, 0.06, 0.22, cx, 0.07, 3.05, '#cfc8ba', 8);
  // Street side: a row of trees, benches and lamps.
  for (let z = -3.1; z <= 3.2; z += 0.62) {
    B.cyl(0.025, 0.03, 0.16, -1.3, 0, z, '#7a5634', 5);
    B.sphere(0.15, -1.3, 0.28, z, '#5f9a3a');
  }
  for (let z = -2.8; z <= 2.9; z += 1.24) {
    B.box('plain', 0.06, 0.04, 0.3, -1.05, 0.03, z, '#7a5a40');
    B.cyl(0.012, 0.015, 0.38, -1.05, 0, z + 0.31, '#3d4248', 6);
    B.box('plain', 0.05, 0.03, 0.05, -1.05, 0.38, z + 0.31, '#fff1b8');
  }
  B.turn = 0;
}

// Supermarkets, front (+z) on the street: a 2x1 corner shop with a few parking
// spaces, a 3x3 store with a car park in front and a loading dock behind, and a
// 7x3 hypermarket with a big car park, a petrol station and lorries at the dock.
// The chain's colour runs along the fascia and the pylon sign.
const CHAINS = [['#d9302a', '#f2f2ee'], ['#2e8b57', '#f2c43d'], ['#2f6db5', '#f2c43d'], ['#f08a3c', '#2b3440']];
function supermarket(B, b) {
  const v = b.v, [brand, logo] = pick(CHAINS, v, 2), area = layout(b).area;
  const parking = (x0, x1, z0, z1, rows, n) => {                                   // lined bays with some cars
    B.box('plain', x1 - x0, 0.012, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, '#5a5f66');
    const cols = Math.floor((x1 - x0) / 0.18), rz = (z1 - z0) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = x0 + 0.09 + c * 0.18, z = z0 + rz * (r + 0.5);
      B.box('plain', 0.008, 0.004, rz * 0.8, x - 0.09, 0.012, z, '#f2f2ee');
      if (hashN(v, n + r * 31 + c) % 3) car(B, x, z, CAR_COLS[hashN(v, n + r * 7 + c * 3) % CAR_COLS.length], r % 2 ? Math.PI : 0);
    }
  };
  const store = (x, z, w, d, h) => {                                               // the shed with its glass front and fascia
    B.box('wall', w, h, d, x, 0, z, '#e9e5dc', { cell: 0.3, floorH: h });
    B.box('plain', w + 0.04, 0.04, d + 0.04, x, h, z, '#9aa0a6');
    B.box('glass', w * 0.5, h * 0.55, 0.02, x, 0, z + d / 2 + 0.01, '#bfe0ef', { cell: 0.12, floorH: h * 0.55 });
    B.box('plain', w + 0.02, h * 0.22, 0.03, x, h * 0.7, z + d / 2 + 0.015, brand);    // fascia
    B.box('plain', Math.min(0.5, w * 0.3), h * 0.12, 0.01, x, h * 0.75, z + d / 2 + 0.035, logo); // name
    B.box('plain', w * 0.56, 0.02, 0.16, x, h * 0.55, z + d / 2 + 0.08, brand);      // entrance canopy
    for (let k = 0; k < Math.floor(w / 0.6); k++) B.box('plain', 0.12, 0.06, 0.1, x - w / 2 + 0.3 + k * 0.6, h + 0.04, z - d * 0.2, '#b8bcc2'); // roof units
  };
  const trolleys = (x, z) => {
    B.box('plain', 0.2, 0.012, 0.1, x, 0.1, z, '#9aa3ab');                            // shelter roof
    for (let k = 0; k < 4; k++) B.box('plain', 0.03, 0.03, 0.06, x - 0.06 + k * 0.035, 0.012, z, '#c9ced4');
  };
  const pylon = (x, z, h) => {
    B.box('plain', 0.04, h, 0.04, x, 0, z, '#8a8f94');
    B.box('plain', 0.2, 0.16, 0.03, x, h, z, brand);
    B.box('plain', 0.12, 0.06, 0.035, x, h + 0.05, z, logo);
  };
  if (area <= 2) {
    B.box('plain', 2, 0.01, 1, 0, 0, 0, '#cfcbc3');
    store(-0.35, -0.12, 1.15, 0.62, 0.34);
    parking(0.3, 0.96, -0.4, 0.44, 2, 0);
    trolleys(-0.85, 0.32);
    pylon(0.9, 0.44, 0.4);
    return;
  }
  if (area <= 9) {
    B.box('plain', 3, 0.01, 3, 0, 0, 0, '#cfcbc3');
    store(-0.2, -0.75, 2.3, 1.2, 0.45);
    parking(-1.4, 1.4, 0.15, 1.35, 4, 5);
    B.box('plain', 0.5, 0.012, 0.8, 1.2, 0, -0.75, '#6c7077');                      // loading dock
    truck(B, 1.2, -0.7, 0, pick(['#f2f2ee', brand], v, 5));
    trolleys(-1.2, 0.0);
    trolleys(0.9, 0.0);
    pylon(1.35, 1.38, 0.55);
    return;
  }
  // 7x3 hypermarket.
  B.box('plain', 7, 0.01, 3, 0, 0, 0, '#cfcbc3');
  store(-1.5, -0.7, 3.8, 1.4, 0.55);
  B.box('wall', 1.2, 0.35, 0.6, -2.7, 0, 0.35, '#e9e5dc', { cell: 0.25, floorH: 0.35 }); // garden centre and café wing
  B.box('glass', 1.2, 0.2, 0.6, -2.7, 0.35, 0.35, '#cfe6f2', { cell: 0.2, floorH: 0.2 });
  parking(-2.0, 2.0, 0.2, 1.4, 4, 11);
  parking(0.6, 2.0, -1.4, 0.0, 3, 23);
  B.box('plain', 0.8, 0.012, 1.0, 0.1, 0, -0.95, '#6c7077');                       // loading dock
  for (let k = 0; k < 2; k++) truck(B, -0.1 + k * 0.4, -0.95, 0, k ? brand : '#f2f2ee');
  for (const x of [-1.6, -0.3, 1.0]) trolleys(x, 0.08);
  // Petrol station on the corner.
  B.box('plain', 1.3, 0.012, 2.6, 2.75, 0, 0, '#8d9198');
  B.box('plain', 0.9, 0.04, 0.9, 2.75, 0.3, 0.45, brand);                          // canopy
  B.box('plain', 0.9, 0.012, 0.9, 2.75, 0.34, 0.45, '#f2f2ee');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('plain', 0.03, 0.3, 0.03, 2.75 + sx * 0.35, 0, 0.45 + sz * 0.35, '#d8d8d8');
  for (const x of [2.55, 2.95]) { B.box('plain', 0.06, 0.1, 0.12, x, 0.012, 0.45, '#e8e6e1'); B.box('plain', 0.062, 0.03, 0.04, x, 0.08, 0.45, brand); } // pumps
  car(B, 2.4, 0.45, CAR_COLS[v % CAR_COLS.length]);
  car(B, 3.1, 0.3, CAR_COLS[(v >> 3) % CAR_COLS.length], Math.PI);
  B.box('wall', 0.6, 0.22, 0.4, 2.75, 0, -0.6, '#e9e5dc', { cell: 0.2, floorH: 0.22 }); // kiosk
  B.box('plain', 0.62, 0.05, 0.03, 2.75, 0.16, -0.39, brand);
  pylon(3.35, 1.4, 0.7);
  pylon(-3.3, 1.4, 0.55);
}

// Spa hotel on 7x3 tiles, front (+z) on the street: a white hotel with balconies
// and a glass spa wing, an outdoor pool with loungers, a tennis court, a small
// football pitch and a mini golf course among palms and lawns.
function spahotel(B, b) {
  const v = b.v, accent = pick(['#2f8f9d', '#c9a227', '#9b6fd1', '#3a78c2'], v, 2);
  B.box('plain', 7, 0.01, 3, 0, 0, 0, '#79b35a');
  B.box('plain', 0.5, 0.012, 1.4, -1.55, 0, 0.8, '#cfcbc3');                      // driveway to the door
  carPark(B, -2.5, 0.85, 1.2, 0.9, v);                                              // guests' car park beside the driveway
  // Hotel: a long block with a stepped top, balconies on the front.
  const hx = -2.15, hz = -0.75, floors = 6, H = FLOOR_H * floors;
  B.box('wall', 2.4, H, 0.8, hx, 0, hz, '#f4f1ea', { cell: 0.2 });
  B.box('plain', 2.44, 0.05, 0.84, hx, H, hz, '#9aa0a6');
  B.box('wall', 1.2, FLOOR_H * 2, 0.6, hx, H + 0.05, hz - 0.05, '#f4f1ea', { cell: 0.2 });
  B.box('plain', 1.24, 0.04, 0.64, hx, H + 0.05 + FLOOR_H * 2, hz - 0.05, accent);
  for (let f = 1; f < floors; f++) B.box('plain', 2.3, 0.012, 0.08, hx, f * FLOOR_H, hz + 0.44, '#d8d4cc');   // balconies
  for (let f = 1; f < floors; f++) B.box('glass', 2.3, 0.04, 0.005, hx, f * FLOOR_H + 0.012, hz + 0.48, '#cfe6f2');
  B.box('plain', 0.9, 0.12, 0.05, hx, H - 0.2, hz + 0.43, accent);                 // name board
  B.box('plain', 0.7, 0.03, 0.3, hx + 0.6, FLOOR_H, hz + 0.55, accent);           // entrance canopy
  // Spa wing: glass hall with a dome, an indoor pool inside.
  B.box('glass', 1.3, 0.3, 0.9, -0.3, 0, -0.95, '#cfe6f2', { cell: 0.2, floorH: 0.3 });
  B.box('plain', 1.1, 0.02, 0.6, -0.3, 0.012, -0.95, '#4fc0e8');
  B.sphere(0.32, -0.3, 0.26, -0.95, '#d8eef7');
  // Outdoor pool with a deck, loungers and umbrellas.
  B.box('plain', 1.9, 0.014, 1.2, -0.45, 0, 0.6, '#d9c7a4');
  B.box('plain', 1.4, 0.02, 0.7, -0.45, 0.004, 0.55, '#e8e4da');
  B.box('plain', 1.3, 0.024, 0.6, -0.45, 0.004, 0.55, '#3fb7e8');
  for (let k = 0; k < 6; k++) {
    const x = -1.25 + k * 0.32;
    B.box('plain', 0.06, 0.015, 0.12, x, 0.014, 1.05, '#f2f2ee');
    if (k % 2 === 0) { B.cyl(0.004, 0.004, 0.16, x + 0.16, 0.014, 1.05, '#8a8f94', 4); B.cyl(0.0, 0.11, 0.04, x + 0.16, 0.16, 1.05, k % 4 ? accent : '#f2f2ee', 8); }
  }
  // Tennis court with its fence.
  const tx = 1.05, tz = -0.8;
  B.box('plain', 1.3, 0.012, 0.75, tx, 0, tz, '#b24c34');
  B.box('plain', 1.1, 0.016, 0.55, tx, 0, tz, '#3a7fbf');
  for (const z of [-0.26, 0.26]) B.box('plain', 1.1, 0.004, 0.01, tx, 0.016, tz + z, '#f2f2ee');
  for (const x of [-0.54, 0.54]) B.box('plain', 0.01, 0.004, 0.55, tx + x, 0.016, tz, '#f2f2ee');
  B.box('plain', 0.01, 0.004, 0.27, tx - 0.3, 0.016, tz, '#f2f2ee'); B.box('plain', 0.01, 0.004, 0.27, tx + 0.3, 0.016, tz, '#f2f2ee');
  B.box('plain', 0.6, 0.004, 0.01, tx, 0.016, tz, '#f2f2ee');
  B.box('plain', 0.012, 0.04, 0.6, tx, 0.012, tz, '#f2f2ee');                    // net
  for (const s of [-1, 1]) B.box('glass', 1.3, 0.14, 0.006, tx, 0.012, tz + s * 0.375, '#5d6b78', { cell: 0.1, floorH: 0.14 });
  person(B, tx - 0.35, tz + 0.1, v + 3, 0.016); person(B, tx + 0.4, tz - 0.12, v + 9, 0.016);
  // Football pitch.
  const fx = 2.7, fz = 0;
  B.box('plain', 1.1, 0.012, 2.4, fx, 0, fz, '#4f9a44');
  for (let k = 0; k < 6; k++) B.box('plain', 1.0, 0.002, 0.38, fx, 0.012, fz - 0.95 + k * 0.38, k % 2 ? '#58a54c' : '#4f9a44');
  for (const z of [-1.1, 0, 1.1]) B.box('plain', 1.0, 0.004, 0.012, fx, 0.014, fz + z, '#f2f2ee');
  for (const x of [-0.5, 0.5]) B.box('plain', 0.012, 0.004, 2.2, fx + x, 0.014, fz, '#f2f2ee');
  B.cyl(0.12, 0.12, 0.004, fx, 0.012, fz, '#f2f2ee', 14); B.cyl(0.11, 0.11, 0.005, fx, 0.012, fz, '#4f9a44', 14);
  for (const s of [-1, 1]) { B.box('plain', 0.24, 0.07, 0.012, fx, 0.012, fz + s * 1.1, '#f2f2ee'); }   // goals
  for (let k = 0; k < 6; k++) person(B, fx - 0.35 + (hashN(v, k) % 70) / 100, fz - 0.9 + (hashN(v, k + 9) % 180) / 100, v + k * 5, 0.012, k % 2 ? accent : '#f2f2ee');
  // Mini golf: little greens with obstacles, a windmill and flags.
  const gx = 1.05, gz = 0.6;
  B.box('plain', 1.4, 0.01, 1.3, gx, 0, gz, '#cdbf9a');
  for (let k = 0; k < 6; k++) {
    const x = gx - 0.45 + (k % 3) * 0.45, z = gz - 0.32 + Math.floor(k / 3) * 0.62;
    B.box('plain', 0.36, 0.02, 0.18, x, 0, z, '#3f9a3a');
    B.box('plain', 0.38, 0.03, 0.2, x, 0, z, '#8a6a48');
    B.box('plain', 0.34, 0.034, 0.16, x, 0, z, '#3f9a3a');
    B.box('plain', 0.012, 0.004, 0.012, x + 0.13, 0.034, z, '#1b1b1b');            // hole
    B.cyl(0.002, 0.002, 0.07, x + 0.13, 0.034, z, '#f2f2ee', 3);
    B.box('plain', 0.025, 0.016, 0.002, x + 0.143, 0.09, z, k % 2 ? '#d9302a' : '#f2c43d');
    if (k === 1) { B.box('plain', 0.06, 0.1, 0.06, x, 0.034, z, '#d9302a'); for (const r of [0.4, 2.0]) B.box('plain', 0.004, 0.12, 0.02, x, 0.1, z + 0.035, '#f2f2ee', { rot: r }); } // windmill
    if (k === 4) B.cyl(0.03, 0.03, 0.03, x - 0.05, 0.034, z, '#f2c43d', 8);         // bump
  }
  person(B, gx - 0.5, gz - 0.2, v + 31, 0.01); person(B, gx + 0.3, gz + 0.45, v + 37, 0.01);
  // Palms and hedges.
  for (const [x, z] of [[-3.3, 0.3], [-3.3, 1.2], [-0.85, 1.4], [0.3, 1.4], [-1.7, -1.35], [0.5, -1.35]]) {
    B.cyl(0.012, 0.018, 0.3, x, 0, z, '#8a6a48', 5);
    for (let k = 0; k < 5; k++) { const a = k * 1.26; B.beam(x, 0.3, z, x + Math.cos(a) * 0.14, 0.24, z + Math.sin(a) * 0.14, 0.02, '#3f8f3a', 3); }
  }
  B.box('plain', 7, 0.08, 0.06, 0, 0, 1.47, '#4f8f3e');                          // hedge along the street
}

// High-street shops, front (+z) on the street, in 1x1, 2x1 and 2x2 sizes: clothes
// shops, car dealers, restaurants and bars. Each has a shopfront with a sign and,
// depending on the trade, a terrace, a beer garden or a forecourt of cars.
// Shop sign symbols, flat on a sign and facing +z (y is their centre): what the
// shop sells at a glance. dumbbell3D stands on a gym's roof, along x.
const ICON_D = 0.006;
function dumbbellIcon(B, x, y, z, len, col) {
  const pw = len * 0.16, h1 = len * 0.7, h2 = len * 0.5;
  B.box('plain', len - 2 * pw, len * 0.14, ICON_D, x, y - len * 0.07, z, col);
  for (const s of [-1, 1]) {
    B.box('plain', pw, h1, ICON_D, x + s * (len / 2 - pw / 2), y - h1 / 2, z, col);
    B.box('plain', pw * 0.8, h2, ICON_D, x + s * (len / 2 + pw * 0.4), y - h2 / 2, z, col);
  }
}
function dumbbell3D(B, x, y, z, len, bar, plate) {
  B.beam(x - len / 2, y, z, x + len / 2, y, z, len * 0.035, bar, 8);
  for (const s of [-1, 1]) for (const [o, r, t] of [[0.3, 0.17, 0.1], [0.42, 0.13, 0.07]]) {
    const cx = x + s * len * o;
    B.beam(cx - len * t / 2, y, z, cx + len * t / 2, y, z, len * r, plate, 14);
  }
}
function shirtIcon(B, x, y, z, h, col) {
  B.box('plain', h * 0.5, h * 0.62, ICON_D, x, y - h / 2, z, col);                         // body
  B.box('plain', h * 0.9, h * 0.22, ICON_D, x, y + h * 0.12, z, col);                      // shoulders
  for (const s of [-1, 1]) B.box('plain', h * 0.2, h * 0.22, ICON_D, x + s * h * 0.35, y - h * 0.1, z, col); // sleeves
}
function pantsIcon(B, x, y, z, h, col) {
  B.box('plain', h * 0.62, h * 0.14, ICON_D, x, y + h * 0.36, z, col);                     // waist
  for (const s of [-1, 1]) B.box('plain', h * 0.24, h * 0.86, ICON_D, x + s * h * 0.19, y - h * 0.5, z, col); // legs
}
function bottleIcon(B, x, y, z, h, col, cap) {
  B.box('plain', h * 0.34, h * 0.6, ICON_D, x, y - h * 0.5, z, col);                      // body
  B.box('plain', h * 0.22, h * 0.1, ICON_D, x, y + h * 0.1, z, col);                       // shoulder
  B.box('plain', h * 0.12, h * 0.22, ICON_D, x, y + h * 0.2, z, col);                      // neck
  B.box('plain', h * 0.16, h * 0.08, ICON_D, x, y + h * 0.42, z, cap);                     // cap
}
// A dark board on a wall with a lit bottle on it (bars).
function bottleBoard(B, x, y, z, col) {
  B.box('plain', 0.12, 0.2, 0.012, x, y, z + 0.006, '#1b1b1b');
  bottleIcon(B, x, y + 0.1, z + 0.0155, 0.15, col, '#f2f2ee');
}
// A board in the shop's colour with a T-shirt and trousers on it (clothes shops).
function clothesBoard(B, x, y, z, col) {
  B.box('plain', 0.24, 0.15, 0.012, x, y, z + 0.006, col);
  shirtIcon(B, x - 0.055, y + 0.075, z + 0.0155, 0.11, '#f2f2ee');
  pantsIcon(B, x + 0.06, y + 0.075, z + 0.0155, 0.11, '#f2f2ee');
}
// Bottles standing on a table top at height y.
function tableBottles(B, x, y, z, n, v) {
  for (let k = 0; k < n; k++) {
    const bx = x - (n - 1) * 0.015 + k * 0.03, c = pick(['#3a7a3a', '#7a4a1e', '#2f5fa8'], v, k);
    B.cyl(0.008, 0.008, 0.028, bx, y, z, c, 6);
    B.cyl(0.003, 0.005, 0.014, bx, y + 0.028, z, c, 6);
  }
}

function shopFront(B, x, z, w, d, h, wall, sign, opt = {}) {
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
function cafeTable(B, x, z, v, n, umbrella) {
  B.cyl(0.035, 0.035, 0.008, x, 0.04, z, '#f2f2ee', 10);
  B.cyl(0.004, 0.004, 0.04, x, 0, z, '#5d646b', 4);
  for (let k = 0; k < n; k++) { const a = k * Math.PI; seated(B, x + Math.cos(a) * 0.045, z + Math.sin(a) * 0.045, v + k, 0.02); }
  if (umbrella) { B.cyl(0.003, 0.003, 0.13, x, 0.04, z, '#8a8f94', 4); B.cyl(0, 0.08, 0.035, x, 0.15, z, umbrella, 8); }
}

function restaurant(B, b) {
  const v = b.v, area = layout(b).area, wall = pick(['#f1e4cf', '#e9d6c0', '#f4efe6', '#d8c4a8'], v), red = pick(['#b8322a', '#2e7d4f', '#2f5fa8', '#c47a2a'], v, 3);
  if (area === 1) {
    B.box('plain', 1, 0.01, 1, 0, 0, 0, '#cfcbc3');
    shopFront(B, 0, -0.18, 0.74, 0.5, FLOOR_H * 2, wall, red, { awning: red });
    for (const x of [-0.25, 0.05, 0.3]) cafeTable(B, x, 0.3, v + x * 10, 2, x > 0 ? pick(['#f6f1e6', red], v, 5) : null);
    B.box('plain', 0.04, 0.12, 0.08, 0.42, 0, 0.12, '#3a2a20');                                 // menu board
    return;
  }
  if (area === 2) {
    B.box('plain', 2, 0.01, 1, 0, 0, 0, '#cfcbc3');
    shopFront(B, -0.35, -0.2, 1.1, 0.5, FLOOR_H * 2, wall, red, { awning: red });
    B.box('plain', 0.8, 0.012, 0.8, 0.55, 0, 0, '#c9a77a');                                    // terrace deck
    for (let k = 0; k < 6; k++) cafeTable(B, 0.3 + (k % 3) * 0.25, -0.2 + Math.floor(k / 3) * 0.38, v + k * 5, 2, k % 2 ? null : pick(['#f6f1e6', red, '#f2c43d'], v + k, 5));
    for (const x of [0.17, 0.93]) { B.cyl(0.03, 0.03, 0.06, x, 0, 0.38, '#8a6a48', 8); B.sphere(0.05, x, 0.09, 0.38, '#4f8f3e'); } // planters
    for (let k = 0; k < 8; k++) B.box('plain', 0.07, 0.003, 0.003, 0.2 + k * 0.08, 0.23, -0.4 + (k % 2) * 0.02, '#fff1b8'); // string lights
    return;
  }
  // 2x2: a two-storey restaurant with a garden terrace and its own car park.
  B.box('plain', 2, 0.01, 2, 0, 0, 0, '#cfcbc3');
  shopFront(B, -0.35, -0.45, 1.2, 0.9, FLOOR_H * 2.6, wall, red, { awning: red });
  B.box('plain', 1.24, 0.06, 0.94, -0.35, FLOOR_H * 2.6, -0.45, red);
  B.box('plain', 1.3, 0.012, 0.9, -0.35, 0, 0.5, '#7fae4f');                                    // garden
  for (let k = 0; k < 8; k++) cafeTable(B, -0.85 + (k % 4) * 0.33, 0.32 + Math.floor(k / 4) * 0.35, v + k * 3, 2, pick(['#f6f1e6', red], v + k, 2));
  B.box('plain', 0.62, 0.012, 1.8, 0.66, 0, 0, '#5a5f66');                                    // car park
  for (let k = 0; k < 6; k++) if (mix(v + (k) * 7919) % 3) car(B, 0.66, -0.75 + k * 0.3, CAR_COLS[mix(v + (k + 9) * 7919) % CAR_COLS.length], Math.PI / 2);
}

// Suspension bridge: two tall towers out in the water near each bank, main cables
// sagging between them and running down to anchorages on land, hangers down to the
// deck. Built along local x over the whole lot; the deck itself is the road bridge
// (drawn with the roads).
function suspensionbridge(B, b) {
  const v = b.v, L = layout(b).long, col = pick(['#c8432f', '#e8e6e1', '#3f6f8f'], v), Z = 0.47;
  const tx = Math.max(0.3, L / 2 - 1.6), top = 2.4, sag = 0.5, deck = 0.18;
  for (const sx of [-1, 1]) {
    const x = sx * tx;
    for (const z of [-Z, Z]) B.box('plain', 0.14, top + 0.35, 0.14, x, -0.35, z, col);  // tower legs, from the river bed
    for (const y of [0.75, 1.6, top - 0.12]) B.box('plain', 0.12, 0.12, Z * 2 + 0.14, x, y, 0, col); // cross beams
    B.box('plain', 0.22, 0.12, 0.22, x, -0.35, -Z, '#8d949b');                       // footings
    B.box('plain', 0.22, 0.12, 0.22, x, -0.35, Z, '#8d949b');
    for (const z of [-Z, Z]) B.box('plain', 0.18, 0.08, 0.18, x, top, z, col);          // saddles
    for (const z of [-Z, Z]) {                                                          // back spans down to the anchorages
      B.beam(x, top + 0.05, z, sx * (L / 2 - 0.15), deck + 0.05, z, 0.022, col, 6);
      B.box('plain', 0.3, 0.2, 0.2, sx * (L / 2 - 0.15), 0, z, '#9a958c');
      for (let k = 1; k < 4; k++) {                                                    // hangers on the back spans
        const t = k / 4, hx = x + (sx * (L / 2 - 0.15) - x) * t, hy = top + 0.05 + (deck + 0.05 - top - 0.05) * t;
        if (hy > deck + 0.08) B.box('plain', 0.01, hy - deck, 0.01, hx, deck, z, '#3a3f45');
      }
    }
  }
  const cable = (x) => deck + sag + (top + 0.05 - deck - sag) * (x / tx) ** 2;             // the main span, a parabola
  const n = Math.max(8, Math.round(tx * 8));
  for (const z of [-Z, Z]) for (let i = 0; i < n; i++) {
    const x1 = -tx + (2 * tx * i) / n, x2 = -tx + (2 * tx * (i + 1)) / n;
    B.beam(x1, cable(x1), z, x2, cable(x2), z, 0.022, col, 6);
    if (i && (cable(x1) - deck > 0.05)) B.box('plain', 0.01, cable(x1) - deck, 0.01, x1, deck, z, '#3a3f45'); // hangers
  }
}

// Gyms: a 1x1 studio with big windows and bikes inside; a 2x1 fitness centre
// with a weights floor, an outdoor workout corner and a running lane.
function gym(B, b) {
  const v = b.v, wall = pick(['#2f3a4a', '#e9e6e1', '#3a3f45', '#c8cdd2'], v), brand = pick(['#e2574c', '#f2c43d', '#3aa776', '#3a78c2', '#ff4fa3'], v, 3);
  const machines = (x0, z0, n, cols) => {
    for (let k = 0; k < n; k++) {
      const x = x0 + (k % cols) * 0.14, z = z0 + Math.floor(k / cols) * 0.16;
      B.box('plain', 0.04, 0.05, 0.1, x, 0.01, z, '#2b2b2b');                         // treadmills and bikes
      B.box('plain', 0.04, 0.06, 0.012, x, 0.01, z - 0.05, '#5d646b');
      if (mix(v + k * 13) % 3) person(B, x, z + 0.01, v + k, 0.03, brand);
    }
  };
  if (layout(b).area === 1) {
    B.box('plain', 1, 0.01, 1, 0, 0, 0, '#cfcbc3');
    B.box('plain', 0.78, 0.01, 0.6, 0, 0, -0.12, '#3a3f45');                          // rubber floor
    machines(-0.28, -0.3, 8, 4);
    B.box('glass', 0.8, FLOOR_H * 1.4, 0.62, 0, 0.01, -0.12, '#bfe0ef', { cell: 0.2, floorH: FLOOR_H * 1.4 });
    B.box('wall', 0.8, FLOOR_H, 0.62, 0, 0.01 + FLOOR_H * 1.4, -0.12, wall, { cell: 0.2, floorH: FLOOR_H });
    B.box('plain', 0.84, 0.03, 0.66, 0, 0.01 + FLOOR_H * 2.4, -0.12, '#5d646b');
    B.box('plain', 0.6, 0.08, 0.02, 0, FLOOR_H * 1.6, 0.2, brand);                      // sign
    B.box('plain', 0.3, 0.025, 0.006, 0, FLOOR_H * 1.62, 0.212, '#f2f2ee');
    for (const x of [-0.22, 0.22]) dumbbellIcon(B, x, FLOOR_H * 1.6 + 0.04, 0.2135, 0.07, '#f2f2ee');
    for (const x of [-0.12, 0.12]) B.box('plain', 0.02, 0.1, 0.02, x, 0.01 + FLOOR_H * 2.4 + 0.03, -0.12, '#5d646b'); // roof stand
    dumbbell3D(B, 0, 0.01 + FLOOR_H * 2.4 + 0.03 + 0.12, -0.12, 0.34, '#c8cdd2', brand);
    for (const x of [-0.3, 0.3]) { B.cyl(0.03, 0.03, 0.06, x, 0, 0.36, '#8a6a48', 8); B.sphere(0.05, x, 0.09, 0.36, '#4f8f3e'); }
    return;
  }
  B.box('plain', 2, 0.01, 1, 0, 0, 0, '#cfcbc3');
  B.box('plain', 1.3, 0.01, 0.62, -0.3, 0, -0.16, '#3a3f45');
  machines(-0.85, -0.38, 12, 6);
  for (let k = 0; k < 4; k++) {                                                    // weight racks
    B.box('plain', 0.12, 0.012, 0.05, 0.1 + (k % 2) * 0.2, 0.06, 0.0 + Math.floor(k / 2) * 0.1 - 0.05, '#8a8f94');
    for (const s of [-1, 1]) B.box('plain', 0.012, 0.04, 0.04, 0.1 + (k % 2) * 0.2 + s * 0.06, 0.04, Math.floor(k / 2) * 0.1 - 0.05, '#1b1b1b');
  }
  B.box('glass', 1.32, FLOOR_H * 1.4, 0.64, -0.3, 0.01, -0.16, '#bfe0ef', { cell: 0.2, floorH: FLOOR_H * 1.4 });
  B.box('wall', 1.32, FLOOR_H * 1.4, 0.64, -0.3, 0.01 + FLOOR_H * 1.4, -0.16, wall, { cell: 0.2, floorH: FLOOR_H * 1.4 });
  B.box('plain', 1.36, 0.03, 0.68, -0.3, 0.01 + FLOOR_H * 2.8, -0.16, '#5d646b');
  B.box('plain', 0.9, 0.12, 0.02, -0.3, FLOOR_H * 1.9, 0.17, brand);                    // big sign
  B.box('plain', 0.5, 0.04, 0.006, -0.3, FLOOR_H * 1.94, 0.182, '#f2f2ee');
  for (const x of [-0.66, 0.06]) dumbbellIcon(B, x, FLOOR_H * 1.9 + 0.06, 0.183, 0.1, '#f2f2ee');
  for (const x of [-0.55, -0.05]) B.box('plain', 0.025, 0.14, 0.025, x, 0.01 + FLOOR_H * 2.8 + 0.03, -0.16, '#5d646b'); // roof stand
  dumbbell3D(B, -0.3, 0.01 + FLOOR_H * 2.8 + 0.03 + 0.17, -0.16, 0.6, '#c8cdd2', brand);
  B.box('plain', 0.6, 0.012, 0.86, 0.68, 0, 0, '#5f9a3f');                             // outdoor workout corner
  for (const [x, z] of [[0.55, -0.25], [0.8, -0.25]]) {                                // pull-up bars
    for (const s of [-1, 1]) B.box('plain', 0.012, 0.22, 0.012, x + s * 0.08, 0, z, '#5d646b');
    B.box('plain', 0.17, 0.012, 0.012, x, 0.22, z, '#5d646b');
  }
  person(B, 0.55, -0.22, v + 3, 0.012, brand);
  B.box('plain', 0.5, 0.004, 0.08, 0.68, 0.012, 0.25, '#c8553d');                     // a short running lane
  for (const x of [0.5, 0.85]) person(B, x, 0.25, v + x * 9, 0.016);
  for (let k = 0; k < 3; k++) B.box('plain', 0.08, 0.004, 0.04, 0.55 + k * 0.12, 0.012, 0.05, pick(BRIGHT, v + k, 2)); // mats
}

// Timber in the early days: a lumber camp of log cabins with stacks of logs and
// stumps, and a sawmill with a waterwheel shed, a log pond and planks drying.
function lumbercamp(B, b) {
  const v = b.v;
  B.box('plain', 2, 0.008, 1, 0, 0, 0, '#9a8a62');                                 // trodden earth
  const cabin = (x, z, w, d) => {
    for (let k = 0; k < 5; k++) B.box('plain', w, 0.04, d, x, k * 0.04, z, k % 2 ? '#8a5a34' : '#7a4c2a'); // log courses
    B.gable(w + 0.06, 0.12, d + 0.06, x, 0.2, z, '#5a4a3a');
    B.box('plain', 0.07, 0.12, 0.01, x, 0, z + d / 2 + 0.005, '#3a2a20');
    B.box('plain', 0.04, 0.12, 0.04, x + w / 2 - 0.06, 0.2, z - d / 4, '#6b6f75');  // stove pipe
  };
  cabin(-0.6, -0.15, 0.4, 0.3);
  cabin(-0.1, -0.25, 0.3, 0.26);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++)                        // log pile
    B.beam(0.35, 0.025 + r * 0.045, -0.3 + k * 0.05 + r * 0.025, 0.85, 0.025 + r * 0.045, -0.3 + k * 0.05 + r * 0.025, 0.022, '#9a6a3a', 6);
  for (const [x, z] of [[0.3, 0.25], [0.55, 0.15], [0.8, 0.3], [-0.85, 0.3], [0.05, 0.3]]) B.cyl(0.035, 0.04, 0.04, x, 0, z, '#b08a5a', 7); // stumps
  B.box('plain', 0.03, 0.08, 0.03, 0.55, 0.04, 0.15, '#7a4c2a');                   // an axe in a stump
  B.box('plain', 0.04, 0.03, 0.01, 0.57, 0.1, 0.15, '#9aa0a6');
  for (const x of [0.2, 0.7]) person(B, x, 0.05, v + x * 13, 0, '#c8372d');         // lumberjacks in red check
  B.box('plain', 0.3, 0.06, 0.14, -0.55, 0, 0.3, '#6b4a33');                         // a cart
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.06, 0.06, -0.55 + s * 0.12, 0, 0.38, '#2b2b2b');
  horse(B, -0.2, 0.32, Math.PI / 2, '#8a5a3a', false, 0);
}
function sawmill(B, b) {
  const v = b.v;
  B.box('plain', 2, 0.008, 1, 0, 0, 0, '#a09878');
  B.box('plain', 0.8, 0.35, 0.5, -0.45, 0, -0.18, '#9b6a3c');                         // mill shed
  B.gable(0.86, 0.18, 0.56, -0.45, 0.35, -0.18, '#5a4f48');
  B.box('plain', 0.3, 0.28, 0.4, -0.45, 0, 0.14, '#8a5a34');                         // open saw bay
  B.box('plain', 0.36, 0.03, 0.46, -0.45, 0.28, 0.14, '#5a4f48');
  B.box('plain', 0.24, 0.04, 0.06, -0.45, 0.06, 0.25, '#9aa0a6');                     // the saw table
  B.cyl(0.05, 0.05, 0.004, -0.45, 0.1, 0.25, '#d0d4d8', 12);
  B.box('plain', 0.06, 0.4, 0.06, -0.1, 0, -0.35, '#6b6f75');                         // chimney
  B.sphere(0.05, -0.1, 0.47, -0.35, '#e8e8e8');
  B.box('plain', 0.5, 0.012, 0.45, 0.35, 0, -0.18, '#4f8aa8');                       // log pond
  for (let k = 0; k < 5; k++) { const z = -0.33 + k * 0.07; B.beam(0.15, 0.02, z, 0.55, 0.02, z + (k % 2) * 0.04 - 0.02, 0.02, '#8a5a34', 6); }
  for (let r = 0; r < 2; r++) {                                                      // planks drying, in stacks
    B.box('plain', 0.3, 0.06 + r * 0.03, 0.1, 0.25 + r * 0.38, 0, 0.12, '#d6b07a');
    B.box('plain', 0.3, 0.008, 0.1, 0.25 + r * 0.38, 0.06 + r * 0.03, 0.12, '#c49a62');
  }
  for (let k = 0; k < 3; k++) B.box('plain', 0.08, 0.04, 0.3, 0.2 + k * 0.25, 0, 0.36, '#b08a5a');
  person(B, -0.3, 0.3, v, 0, '#3a78c2');
  person(B, 0.8, 0.3, v + 1, 0, '#c8372d');
  truck(B, 0.85, -0.05, 0, '#7a4c2a');
}
// Coal mine (2x2, early industry, retired as the town grows): a steel headframe with
// two sheave wheels over the shaft, its brick winding house and chimney, a conveyor up
// to a loading bunker over a siding of coal wagons, and coal heaps.
function coalmine(B, b) {
  const v = b.v;
  B.box('plain', 2, 0.008, 2, 0, 0, 0, '#6a645c');                                   // cinder yard
  const hx = -0.45, hz = -0.4, H = 0.95, steel = pick(['#8c3b2e', '#3f5566', '#5a5f66'], v);
  B.box('plain', 0.36, 0.05, 0.36, hx, 0.01, hz, '#7d776f');                          // shaft collar
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.beam(hx + sx * 0.15, 0.06, hz + sz * 0.15, hx + sx * 0.06, H, hz + sz * 0.06, 0.014, steel);
  for (const y of [0.35, 0.65]) B.box('plain', 0.27 - y * 0.12, 0.02, 0.27 - y * 0.12, hx, y, hz, steel);   // bracing rings
  B.beam(hx + 0.06, H, hz, hx + 0.42, 0.06, hz, 0.018, steel);                         // back leg
  B.box('plain', 0.2, 0.03, 0.2, hx, H, hz, '#2f2f33');                                // sheave platform
  for (const s of [-1, 1]) {
    const z = hz + s * 0.05;
    B.beam(hx, H + 0.11, z - 0.008, hx, H + 0.11, z + 0.008, 0.08, '#3b3f45', 12);     // sheave wheel
    B.beam(hx + 0.08, H + 0.17, z, 0.12, 0.27, z, 0.004, '#202124', 3);                // winding rope
  }
  B.box('plain', 0.5, 0.3, 0.42, 0.37, 0.008, -0.55, '#9b5a43');                       // winding house
  B.gable(0.56, 0.14, 0.48, 0.37, 0.308, -0.55, '#4a4643');
  B.cyl(0.04, 0.055, 0.85, 0.78, 0.008, -0.82, '#8a4a36', 10);                         // chimney
  // Siding along the front: ballast, rails, three wagons, one under the bunker.
  B.box('plain', 2, 0.006, 0.22, 0, 0.01, 0.7, '#8a8178');
  for (const z of [0.66, 0.74]) B.box('plain', 2, 0.01, 0.012, 0, 0.016, z, '#4a4a4f');
  for (const x of [-0.7, -0.25, 0.2]) {
    for (const dx of [-0.12, 0.12]) B.beam(x + dx, 0.034, 0.635, x + dx, 0.034, 0.765, 0.018, '#222', 8);
    B.box('plain', 0.4, 0.12, 0.15, x, 0.046, 0.7, '#4b3a2e');
    B.box('plain', 0.36, 0.03, 0.12, x, 0.166, 0.7, '#1d1c1b');                         // coal on top
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.beam(0.2 + dx * 0.14, 0.016, 0.7 + dz * 0.13, 0.2 + dx * 0.14, 0.3, 0.7 + dz * 0.13, 0.012, steel);
  B.box('plain', 0.32, 0.18, 0.32, 0.2, 0.3, 0.7, '#55595e');                          // loading bunker
  B.beam(hx + 0.16, 0.12, hz + 0.18, 0.2, 0.46, 0.56, 0.03, '#7a7f86');               // covered conveyor
  B.pyramid(0.24, 0.2, -0.65, 0.008, 0.2, '#1f1e1d', 8);                              // coal heaps
  B.pyramid(0.16, 0.14, -0.3, 0.008, 0.28, '#262422', 8);
  B.pyramid(0.2, 0.16, 0.72, 0.008, 0.08, '#1f1e1d', 8);
  person(B, 0.0, 0.12, v, 0, '#f2c43d');
  person(B, 0.5, 0.35, v + 1, 0, '#f08a3c');
}
// Stone quarry (2x2, early industry, retired as the town grows): rock benches cut in
// steps at the back, an excavator on the lowest, a crusher feeding a gravel heap by
// conveyor, blocks of stone and dump trucks on the quarry floor.
function quarry(B, b) {
  const v = b.v;
  B.box('plain', 2, 0.008, 2, 0, 0, 0, '#a39c8f');                                   // quarry floor
  const rock = pick([['#b8b0a2', '#a89f90', '#c3bbad'], ['#c9b38f', '#b89f7a', '#d4c19f'], ['#9a9a96', '#8a8a86', '#a9a9a4']], v);
  [[1.8, 0.12, -0.92, 0.02], [1.74, 0.24, -0.91, -0.3], [1.68, 0.38, -0.9, -0.6]].forEach(([w, h, back, front], i) =>
    B.box('plain', w, h, front - back, 0, 0.008, (back + front) / 2, rock[i]));       // benches, highest at the back
  // Excavator on the lowest bench, reaching for the face.
  const ex = -0.35, ez = -0.12, ey = 0.128;
  B.box('plain', 0.2, 0.03, 0.16, ex, ey, ez, '#2b2b2b');                              // tracks
  B.box('plain', 0.16, 0.09, 0.14, ex, ey + 0.03, ez, '#e0b13c');                      // cab
  B.beam(ex + 0.06, ey + 0.1, ez - 0.02, ex + 0.12, ey + 0.26, ez - 0.16, 0.014, '#e0b13c');
  B.beam(ex + 0.12, ey + 0.26, ez - 0.16, ex + 0.16, ey + 0.14, ez - 0.24, 0.012, '#e0b13c');
  B.box('plain', 0.07, 0.05, 0.05, ex + 0.16, ey + 0.1, ez - 0.25, '#55595e');           // bucket
  // Crusher and conveyor to the gravel heap.
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.beam(0.45 + dx * 0.11, 0.008, 0.3 + dz * 0.11, 0.45 + dx * 0.11, 0.2, 0.3 + dz * 0.11, 0.012, '#6b6f75');
  B.box('plain', 0.28, 0.14, 0.28, 0.45, 0.2, 0.3, '#7a7f86');                         // crusher housing
  B.pyramid(0.17, 0.1, 0.45, 0.34, 0.3, '#5a5f66');
  B.beam(0.52, 0.24, 0.42, 0.78, 0.18, 0.72, 0.02, '#4a4f55');                          // conveyor
  B.pyramid(0.2, 0.18, 0.76, 0.008, 0.76, '#cfc8bb', 8);                               // gravel heap
  for (let k = 0; k < 4; k++) {                                                        // cut blocks
    const x = -0.85 + k * 0.17, s = 0.08 + (mix(v + k * 7919) % 4) * 0.012;
    B.box('plain', s, s * 0.8, s, x, 0.008, 0.25 + (k % 2) * 0.12, rock[k % 3]);
  }
  truck(B, -0.3, 0.6, Math.PI / 2, pick(['#e0b13c', '#d65a3a', '#3b82c4'], v, 3));
  truck(B, 0.15, 0.78, -Math.PI / 2, pick(['#e0b13c', '#d65a3a', '#3b82c4'], v, 5));
  person(B, 0.15, 0.3, v, 0, '#f08a3c');
}

// The market hall grown up. 2x2: a brick hall with a glass roof lantern, stalls
// under awnings on the square in front. 3x3: an iron-and-glass hall with a clock
// gable, rows of stalls inside, flower stalls and a café on the square.
function marketHall(B, b) {
  const v = b.v, big = b.w === 3, S2 = b.w / 2;
  B.box('plain', b.w, 0.01, b.h, 0, 0, 0, '#d9d1c2');
  const hw = big ? 2.4 : 1.6, hd = big ? 1.8 : 1.0, hz = big ? -0.45 : -0.35, H = big ? 0.6 : 0.45;
  B.box('wall', hw, H, hd, 0, 0, hz, big ? '#c9b49a' : '#b4553a', { cell: 0.2, floorH: H / 2 });
  B.box('plain', hw + 0.04, 0.04, hd + 0.04, 0, H, hz, '#6b5a4a');
  if (big) {
    for (let k = 0; k < 3; k++) B.beam(-hw / 2, H + 0.04, hz - hd / 3 + k * hd / 3, hw / 2, H + 0.04, hz - hd / 3 + k * hd / 3, 0.22, '#b8d4e6', 10); // barrel-vaulted glass roofs
    for (let k = -3; k <= 3; k++) B.beam(k * hw / 7, H + 0.04, hz - hd / 2, k * hw / 7, H + 0.04, hz + hd / 2, 0.012, '#3a4a5a', 4); // iron ribs
    B.box('plain', 0.6, 0.35, 0.06, 0, H, hz + hd / 2, '#c9b49a');                   // clock gable
    B.pyramid(0.36, 0.2, 0, H + 0.35, hz + hd / 2, '#5c6e6a', 4);
    B.cyl(0.11, 0.11, 0.01, 0, H + 0.18, hz + hd / 2 + 0.035, '#f4f4f4', 14);
    B.box('plain', 0.008, 0.09, 0.008, 0, H + 0.18, hz + hd / 2 + 0.042, '#222');
  } else {
    B.gable(hw + 0.08, 0.25, hd + 0.08, 0, H + 0.04, hz, '#5a4f48');
    B.box('glass', hw * 0.6, 0.12, 0.3, 0, H + 0.2, hz, '#cfe2ef', { cell: 0.15 }); // roof lantern on the ridge
    B.gable(hw * 0.62, 0.08, 0.34, 0, H + 0.32, hz, '#3a4a5a');
  }
  B.box('plain', 0.4, 0.3, 0.02, 0, 0, hz + hd / 2 + 0.01, '#3a2a20');               // big doors
  B.box('plain', hw * 0.5, 0.06, 0.02, 0, H * 0.8, hz + hd / 2 + 0.012, '#f2c43d');     // MARKET sign
  // Stalls on the square in front.
  const n = big ? 6 : 4, row = hz + hd / 2 + (S2 - hz - hd / 2) / 2;
  for (let k = 0; k < n; k++) {
    const x = -S2 + 0.25 + k * ((b.w - 0.5) / (n - 1)), c = pick(BRIGHT, v + k * 5, 2);
    B.box('plain', 0.2, 0.1, 0.12, x, 0, row, '#c9a77a');
    B.box('plain', 0.04, 0.05, 0.04, x - 0.05, 0.1, row, k % 2 ? '#d8433a' : '#7fbf4f');
    B.box('plain', 0.04, 0.04, 0.04, x + 0.05, 0.1, row, '#e9a23b');
    for (const s of [-1, 1]) B.box('plain', 0.012, 0.22, 0.012, x + s * 0.11, 0, row - 0.07, '#6b4a33');
    B.box('plain', 0.26, 0.012, 0.2, x, 0.22, row, c);
    person(B, x, row + 0.12, v + k * 3, 0);
  }
  crowd(B, big ? 10 : 6, v + 9, 0, row + 0.1, b.w - 0.4, 0.15, 0.01);
}

function bar(B, b) {
  const v = b.v, area = layout(b).area, wall = pick(['#5a3a2a', '#3a4a3a', '#2f3a4a', '#6a2a2a'], v), neon = pick(['#ff4fa3', '#3fd4ff', '#ffd23f', '#7dff6a'], v, 3);
  const neonSign = (x, y, z, w) => { B.box('plain', w, 0.05, 0.012, x, y, z, '#1b1b1b'); B.box('plain', w * 0.8, 0.02, 0.016, x, y + 0.015, z, neon); };
  if (area === 1) {
    B.box('plain', 1, 0.01, 1, 0, 0, 0, '#9a948a');
    shopFront(B, 0, -0.12, 0.7, 0.62, FLOOR_H * 2, wall, '#1b1b1b', { glass: false, letters: neon });
    neonSign(0.18, FLOOR_H * 1.3, 0.2, 0.22);
    bottleBoard(B, -0.2, FLOOR_H * 1.05, 0.19, neon);
    for (let k = 0; k < 3; k++) person(B, -0.25 + k * 0.17, 0.33, v + k * 7, 0.01);           // out front with a drink
    B.box('plain', 0.12, 0.08, 0.12, 0.35, 0, 0.32, '#5a3a2a');                                 // barrel table
    tableBottles(B, 0.35, 0.08, 0.32, 2, v);
    return;
  }
  if (area === 2) {
    B.box('plain', 2, 0.01, 1, 0, 0, 0, '#9a948a');
    shopFront(B, -0.45, -0.15, 0.95, 0.6, FLOOR_H * 2, wall, '#1b1b1b', { glass: false, letters: neon });
    neonSign(-0.45, FLOOR_H * 1.3, 0.16, 0.4);
    for (const x of [-0.8, -0.1]) bottleBoard(B, x, FLOOR_H * 1.05, 0.15, neon);
    B.box('plain', 0.9, 0.012, 0.85, 0.5, 0, 0, '#7fae4f');                                     // beer garden
    for (let k = 0; k < 4; k++) {
      const x = 0.25 + (k % 2) * 0.45, z = -0.2 + Math.floor(k / 2) * 0.4;
      B.box('plain', 0.3, 0.012, 0.08, x, 0.045, z, '#8a6a48');
      for (const lx of [-0.12, 0.12]) B.box('plain', 0.012, 0.033, 0.06, x + lx, 0.012, z, '#6e5238'); // table legs, on the lawn
      tableBottles(B, x, 0.057, z, 1 + (k % 3), v + k);
      for (const s of [-1, 1]) {
        B.box('plain', 0.3, 0.012, 0.03, x, 0.025, z + s * 0.07, '#8a6a48');
        for (const lx of [-0.12, 0.12]) B.box('plain', 0.012, 0.013, 0.02, x + lx, 0.012, z + s * 0.07, '#6e5238'); // bench legs
        seated(B, x - 0.08 + (s > 0 ? 0.14 : 0), z + s * 0.07, v + k * 3 + s, 0.035);
      }
    }
    for (const px of [0.06, 0.46, 0.86]) B.box('plain', 0.016, 0.26, 0.016, px, 0.012, -0.41, '#3a3a3a'); // poles for the lights
    for (let k = 0; k < 10; k++) B.box('plain', 0.08, 0.003, 0.003, 0.1 + k * 0.08, 0.25, -0.42 + (k % 2) * 0.02, '#fff1b8'); // string lights
    return;
  }
}

function clothes(B, b) {
  const v = b.v, area = layout(b).area, wall = pick(['#f4efe6', '#e8e2ea', '#efe6dc', '#dfe7ee'], v), brand = pick(['#1b1b1b', '#b8325a', '#2f5fa8', '#c9a227'], v, 3);
  const window = (x, z, w) => {                                                                // mannequins in the window
    for (let k = 0; k < Math.max(2, Math.round(w / 0.16)); k++) person(B, x - w / 2 + 0.08 + k * 0.16, z, v + k * 13, 0.012, pick(['#b8325a', '#f2c43d', '#2f5fa8', '#f6f1e6', '#3aa776'], v + k, 4));
  };
  if (area === 1) {
    B.box('plain', 1, 0.01, 1, 0, 0, 0, '#cfcbc3');
    shopFront(B, 0, -0.1, 0.76, 0.6, FLOOR_H * 2.2, wall, brand);
    window(0, 0.13, 0.5);
    B.beam(0.36, FLOOR_H * 1.2, 0.21, 0.36, FLOOR_H * 1.2, 0.3, 0.006, '#5d646b');               // hanging sign
    B.box('plain', 0.012, 0.08, 0.08, 0.36, FLOOR_H * 1.05, 0.28, brand);
    placed(B, 0.369, 0.28, Math.PI / 2, () => shirtIcon(B, 0, FLOOR_H * 1.05 + 0.04, 0, 0.055, '#f2f2ee'));   // on both faces
    placed(B, 0.351, 0.28, -Math.PI / 2, () => shirtIcon(B, 0, FLOOR_H * 1.05 + 0.04, 0, 0.055, '#f2f2ee'));
    clothesBoard(B, -0.18, FLOOR_H * 1.07, 0.2, brand);
    for (let k = 0; k < 2; k++) person(B, -0.2 + k * 0.4, 0.38, v + k * 31, 0.01);            // shoppers
    return;
  }
  if (area === 2) {
    B.box('plain', 2, 0.01, 1, 0, 0, 0, '#cfcbc3');
    shopFront(B, 0, -0.1, 1.8, 0.62, FLOOR_H * 2.2, wall, brand);
    window(-0.45, 0.13, 0.7); window(0.45, 0.13, 0.7);
    for (const x of [-0.55, 0.55]) clothesBoard(B, x, FLOOR_H * 1.07, 0.21, brand);
    for (let k = 0; k < 5; k++) person(B, -0.8 + k * 0.4, 0.38, v + k * 17, 0.01);
    for (const x of [-0.95, 0.95]) { B.cyl(0.04, 0.04, 0.07, x, 0, 0.34, '#8a8f94', 8); B.sphere(0.06, x, 0.1, 0.34, '#4f8f3e'); }
    return;
  }
}

function cardealer(B, b) {
  const v = b.v, area = layout(b).area, brand = pick(['#d9302a', '#2f5fa8', '#1b1b1b', '#2e8b57'], v, 3);
  const flags = (x0, x1, z) => {                                                              // bunting on a line
    B.beam(x0, 0.2, z, x1, 0.2, z, 0.003, '#bdbdbd');
    for (let x = x0 + 0.04; x < x1; x += 0.07) B.box('plain', 0.03, 0.035, 0.003, x, 0.165, z, pick(BRIGHT, v + Math.round(x * 20), 2));
    for (const x of [x0, x1]) B.box('plain', 0.012, 0.22, 0.012, x, 0, z, '#8a8f94');
  };
  const showroom = (x, z, w, d) => {
    B.box('glass', w, FLOOR_H * 1.6, d, x, 0, z, '#cfe6f2', { cell: 0.25, floorH: FLOOR_H * 1.6 });
    B.box('plain', w + 0.04, 0.05, d + 0.04, x, FLOOR_H * 1.6, z, '#e8e6e1');
    B.box('plain', w * 0.6, 0.07, 0.02, x, FLOOR_H * 1.6 - 0.02, z + d / 2 + 0.02, brand);
    for (let k = 0; k < Math.floor(w / 0.32); k++) car(B, x - w / 2 + 0.2 + k * 0.32, z, CAR_COLS[mix(v + (k + 50) * 7919) % CAR_COLS.length], 0.6, 0.012); // cars on show inside
  };
  const lot = (x0, x1, z0, z1) => {                                                           // rows of cars for sale
    B.box('plain', x1 - x0, 0.012, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, '#8d9198');
    for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.19) for (let z = z0 + 0.16; z < z1 - 0.1; z += 0.32) {
      car(B, x, z, CAR_COLS[mix(v + (Math.round(x * 31 + z * 17) * 7919)) % CAR_COLS.length]);
      B.box('plain', 0.05, 0.03, 0.003, x, 0.11, z + 0.12, '#f2f2ee');                      // price card
    }
  };
  if (area === 1) {                                                                             // a used car lot with a cabin
    B.box('plain', 1, 0.01, 1, 0, 0, 0, '#cfcbc3');
    lot(-0.45, 0.45, -0.1, 0.45);
    B.box('wall', 0.4, FLOOR_H, 0.25, -0.2, 0, -0.32, '#f2f2ee', { cell: 0.15, floorH: FLOOR_H });
    B.box('plain', 0.3, 0.06, 0.012, -0.2, FLOOR_H * 0.9, -0.19, brand);
    flags(-0.45, 0.45, 0.47);
    return;
  }
  if (area === 2) {
    B.box('plain', 2, 0.01, 1, 0, 0, 0, '#cfcbc3');
    showroom(-0.45, -0.15, 1.0, 0.55);
    lot(0.1, 0.95, -0.45, 0.45);
    flags(-0.95, 0.95, 0.47);
    B.box('plain', 0.03, 0.45, 0.03, -0.9, 0, 0.35, '#8a8f94'); B.box('plain', 0.22, 0.14, 0.03, -0.9, 0.45, 0.35, brand); // pylon
    return;
  }
  // 2x2: a big showroom with a service workshop and a forecourt full of cars.
  B.box('plain', 2, 0.01, 2, 0, 0, 0, '#cfcbc3');
  showroom(-0.3, -0.5, 1.3, 0.8);
  B.box('plain', 0.5, FLOOR_H * 1.4, 0.8, 0.72, 0, -0.5, '#b8bcc2');                         // workshop
  B.box('plain', 0.34, FLOOR_H * 1.1, 0.012, 0.72, 0, -0.095, '#4a4f55');
  lot(-0.95, 0.95, 0.05, 0.9);
  flags(-0.95, 0.95, 0.95);
  B.box('plain', 0.03, 0.6, 0.03, 0.92, 0, -0.95, '#8a8f94'); B.box('plain', 0.26, 0.18, 0.03, 0.92, 0.6, -0.95, brand);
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
const rnd01 = (v, k) => (hashN(v, k) % 1000) / 1000;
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

// Pets and gardens, to scale with a person (0.09): a dog about a third as tall.
function dogHouse(B, x, z, rot, c) {
  placed(B, x, z, rot, () => {
    B.box('plain', 0.07, 0.045, 0.06, 0, 0, 0, c);
    gableRoof(B, { w: 0.07, d: 0.08, h: 0.03, ridge: 'z' }, 0, 0.045, 0, '#7a3a2a');
    B.box('plain', 0.002, 0.03, 0.024, 0.036, 0, 0, '#2b2420');                             // door
  });
}
function bush(B, x, z, s = 1, c = '#4f8f3e') { B.sphere(0.045 * s, x, 0.03 * s, z, c); }
function flowerPot(B, x, z, c) { B.cyl(0.012, 0.009, 0.02, x, 0, z, '#b0603a', 6); B.sphere(0.014, x, 0.03, z, c); }
// A low picket fence from (x1, z1) to (x2, z2).
function lowFence(B, x1, z1, x2, z2, c = '#efe8da') {
  const len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(-(z2 - z1), x2 - x1), n = Math.max(1, Math.round(len / 0.07));
  B.box('plain', len, 0.008, 0.006, (x1 + x2) / 2, 0.03, (z1 + z2) / 2, c, { rot });
  for (let k = 0; k <= n; k++) B.box('plain', 0.008, 0.045, 0.008, x1 + (x2 - x1) * k / n, 0, z1 + (z2 - z1) * k / n, c);
}
// A few things in a yard [x0..x1, z0..z1], chosen from v: a dog (maybe with its
// house), a cat, someone outside, bushes and flower pots.
function yardLife(B, v, x0, x1, z0, z1) {
  const at = (k) => [x0 + rnd01(v, k) * (x1 - x0), z0 + rnd01(v, k + 1) * (z1 - z0)];
  if (hashN(v, 41) % 3 === 0) {
    const [x, z] = at(42);
    dog(B, x, z, rnd01(v, 44) * 6, pick(['#8a5a3a', '#f2e6cf', '#2b2b2b', '#c9a06a'], v, 5));
    if (hashN(v, 45) % 2) { const [hx, hz] = at(46); dogHouse(B, hx, hz, rnd01(v, 48) * 6, pick(['#c9a77a', '#a8452f', '#e8e2d4'], v, 6)); }
  }
  if (hashN(v, 49) % 5 === 0) { const [x, z] = at(50); cat(B, x, z, rnd01(v, 52) * 6, pick(['#d9852f', '#2b2b2b', '#f2f2ee', '#8a8a8e'], v, 7)); }
  if (hashN(v, 53) % 3 === 0) { const [x, z] = at(54); person(B, x, z, v + 55, 0); }
  const nb = hashN(v, 56) % 4;
  for (let k = 0; k < nb; k++) { const [x, z] = at(60 + k * 2); bush(B, x, z, 0.7 + rnd01(v, 70 + k) * 0.5, k % 2 ? '#4f8f3e' : '#5f9a3a'); }
  if (hashN(v, 57) % 2) for (let k = 0; k < 2; k++) { const [x, z] = at(80 + k * 2); flowerPot(B, x, z, pick(['#e2574c', '#f2c43d', '#9b6fd1', '#f08aa8'], v, 8 + k)); }
}

// A family house on 2x1 tiles, front +z towards the street. Wide (local x along the
// lot, a long side on the street): the house, an attached garage with a driveway,
// a front yard, sometimes a pool and a fence. Deep (local z along the lot, a short
// end on the street): see house2Deep.
const house2Deep = (b) => (b.w > b.h) === (b.rot % 2 === 1);   // the lot's long side runs away from the front
function house2(B, b) {
  const v = b.v, f = b.floors, h = f * FLOOR_H + 0.05, wall = pick(HOUSE_WALLS, v), roof = pick(ROOFS, v, 4);
  if (mix(v + 6007) % 3 === 0) { look(B, 'Bungalow'); return bungalow(B, b, v, wall, roof); }
  look(B, 'Family house');
  if (house2Deep(b)) return house2Long(B, b, v, h, wall, roof);
  const s = (v >>> 3) & 1 ? 1 : -1;                                                   // garage side
  B.box('plain', 2, 0.01, 1, 0, 0, 0, '#79b45a');                                     // lawn
  B.box('wall', 0.85, h, 0.46, -s * 0.3, 0, -0.18, wall, { cell: 0.24 });
  B.gable(0.93, 0.24, 0.54, -s * 0.3, h, -0.18, roof);
  B.box('plain', 0.1, 0.18, 0.02, -s * 0.3, 0, 0.055, '#6b4a33');                     // door
  B.box('plain', 0.07, 0.2, 0.07, -s * 0.55, h + 0.05, -0.28, '#8a6f62');             // chimney
  B.box('plain', 0.38, 0.24, 0.42, s * 0.5, 0, -0.18, pick(HOUSE_WALLS, v, 2));       // garage
  B.box('plain', 0.42, 0.03, 0.46, s * 0.5, 0.24, -0.18, '#6d6a66');
  B.box('plain', 0.28, 0.18, 0.01, s * 0.5, 0, 0.035, '#e8e6e1');                     // garage door
  B.box('plain', 0.3, 0.012, 0.46, s * 0.5, 0, 0.27, '#c9c4b8');                      // driveway
  if (hashN(v, 9) % 2) car(B, s * 0.5, 0.3, pick(CAR_COLS, v, 3));
  if (hashN(v, 11) % 4 === 0) {                                                       // a pool in the yard, now and then
    B.box('plain', 0.5, 0.012, 0.3, -s * 0.45, 0, 0.3, '#c9a77a');
    B.box('plain', 0.4, 0.018, 0.2, -s * 0.45, 0, 0.3, '#e4e0d6');
    B.box('plain', 0.36, 0.022, 0.16, -s * 0.45, 0, 0.3, '#4fc0e8');
    yardLife(B, v, s > 0 ? -0.95 : 0.75, s > 0 ? -0.75 : 0.95, 0.12, 0.42);
  } else yardLife(B, v, s > 0 ? -0.9 : 0.05, s > 0 ? -0.05 : 0.9, 0.12, 0.42);
  if (hashN(v, 13) % 2) {                                                             // a picket fence, open at the gate and the drive
    for (const [a, c] of [[-0.97, -0.37], [-0.23, 0.33], [0.67, 0.97]]) lowFence(B, s * a, 0.47, s * c, 0.47);
  }
}

// An L-shaped family house on three tiles of a 2x2 corner: two wings meet at the
// corner tile; the far ends of the arms hold a garage, the garden, maybe a pool.
// The fourth tile belongs to another building, so nothing is drawn there.
// The deep 2x1 house (local x across, z from -1 at the back to +1 at the street):
// the house at the front, the driveway down one side to a garage at the back, a
// back garden behind the house with now and then a pool, a fence along the street.
function house2Long(B, b, v, h, wall, roof) {
  const s = (v >>> 3) & 1 ? 1 : -1;                                                   // driveway side
  B.box('plain', 1, 0.01, 2, 0, 0, 0, '#79b45a');                                     // lawn
  B.box('wall', 0.56, h, 0.62, -s * 0.19, 0, 0.3, wall, { cell: 0.24 });             // the house, gable to the street
  gableRoof(B, { w: 0.64, d: 0.7, h: 0.24, ridge: 'z' }, -s * 0.19, h, 0.3, roof);             // ridge runs back from the street
  B.box('plain', 0.1, 0.18, 0.02, -s * 0.19, 0, 0.615, '#6b4a33');                    // front door
  B.box('plain', 0.14, 0.012, 0.28, -s * 0.19, 0, 0.78, '#c9c4b8');                   // path to it
  B.box('plain', 0.07, 0.2, 0.07, -s * 0.36, h + 0.05, 0.1, '#8a6f62');               // chimney
  B.box('plain', 0.28, 0.012, 1.55, s * 0.33, 0, 0.2, '#c9c4b8');                     // driveway down the side
  B.box('plain', 0.42, 0.24, 0.4, s * 0.27, 0, -0.75, pick(HOUSE_WALLS, v, 2));       // garage at the back
  B.box('plain', 0.46, 0.03, 0.44, s * 0.27, 0.24, -0.75, '#6d6a66');
  B.box('plain', 0.26, 0.18, 0.01, s * 0.33, 0, -0.545, '#e8e6e1');                   // garage door, to the drive
  if (hashN(v, 9) % 2) car(B, s * 0.33, 0.55, pick(CAR_COLS, v, 3));
  if (hashN(v, 11) % 4 === 0) {                                                       // a pool in the back garden
    B.box('plain', 0.36, 0.012, 0.44, -s * 0.24, 0, -0.5, '#c9a77a');
    B.box('plain', 0.28, 0.022, 0.34, -s * 0.24, 0, -0.5, '#4fc0e8');
    yardLife(B, v, s > 0 ? -0.45 : 0.05, s > 0 ? -0.05 : 0.45, -0.95, -0.78);
  } else yardLife(B, v, s > 0 ? -0.45 : 0.05, s > 0 ? -0.05 : 0.45, -0.95, -0.1);
  if (hashN(v, 13) % 2) lowFence(B, s > 0 ? -0.47 : -0.12, 0.97, s > 0 ? 0.12 : 0.47, 0.97); // fence along the street, open at the drive
}

// Hotel (spread, 2x1 or 2x2), front +z on the street. Its height comes from the
// variant: 4-8 floors on 2x1, 6-13 on 2x2 (hotelFloors; modelHeight knows it).
const hotelFloors = (b) => (layout(b).area >= 4 ? 6 + mix(b.v + 811) % 8 : 4 + mix(b.v + 811) % 5);
function hotel(B, b) {
  const v = b.v, big = layout(b).area >= 4, F = hotelFloors(b), fh = FLOOR_H;
  const wall = pick(['#f2efe8', '#e8dccb', '#d9e2ea', '#efe2d4'], v, 1), accent = pick(['#b8322a', '#1f4fa8', '#2e7d5b', '#c9a227', '#6b3fa0'], v, 2);
  const D = big ? 2 : 1, sw = big ? 1.7 : 1.7, sd = big ? 0.72 : 0.56, sz = big ? -0.48 : -0.1;
  B.box('plain', 2, 0.01, D, 0, 0, 0, '#c9c4b8');                                     // forecourt paving
  // Lobby: a glass ground floor, a little wider than the tower.
  B.box('glass', sw + 0.1, fh + 0.02, sd + 0.08, 0, 0, sz, '#bcd6ea', { cell: 0.2, floorH: fh + 0.02 });
  B.box('plain', sw + 0.14, 0.03, sd + 0.12, 0, fh + 0.02, sz, accent);
  // Rooms: a slab with windows and a balcony band on the front of every floor.
  const H = (F - 1) * fh;
  B.box('wall', sw, H, sd, 0, fh + 0.05, sz, wall, { cell: 0.18, floorH: fh });
  for (let f = 1; f < F; f++) {
    B.box('plain', sw - 0.06, 0.012, 0.06, 0, fh + 0.05 + (f - 1) * fh, sz + sd / 2 + 0.03, '#e6e2da');
    B.box('glass', sw - 0.06, 0.035, 0.004, 0, fh + 0.062 + (f - 1) * fh, sz + sd / 2 + 0.058, '#cfe6f2');
  }
  const top = fh + 0.05 + H;
  B.box('plain', sw + 0.04, 0.04, sd + 0.04, 0, top, sz, '#8d949b');                   // roof
  B.box('plain', 0.3, 0.1, 0.22, -sw / 4, top + 0.04, sz - 0.05, '#a9adb3');              // plant room
  // Roof sign: HOTEL in lights on a frame along the front edge.
  const sy = top + 0.06, swd = Math.min(1.1, sw * 0.7), sh = 0.16;
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.06, 0.02, s * swd * 0.4, top + 0.04, sz + sd / 2 - 0.05, '#5d646b');
  B.box('plain', swd, sh, 0.02, 0, sy, sz + sd / 2 - 0.05, '#2b2f35');
  pixelText(['HOTEL'], swd, sh, (dx, dy, pw, ph) => B.box('plain', pw, ph, 0.01, dx, sy + dy, sz + sd / 2 - 0.035, '#ffe08a'));
  // Entrance: a canopy on two posts out to the kerb, the name board above the doors.
  const ez = sz + sd / 2 + 0.04, cd = Math.min(0.36, D / 2 - ez - 0.03);              // canopy depth, inside the lot
  B.box('plain', 0.5, 0.025, cd, 0.3, fh * 0.9, ez + cd / 2, accent);
  for (const s of [-1, 1]) B.box('plain', 0.02, fh * 0.9, 0.02, 0.3 + s * 0.22, 0, ez + cd - 0.02, '#d8d6d0');
  B.box('plain', 0.24, 0.16, 0.01, 0.3, 0, ez, '#3a2a20');                               // doors
  B.box('plain', 0.08, 0.004, cd - 0.02, 0.3, 0.01, ez + cd / 2, '#a33a32');               // red carpet
  for (const s of [-1, 1]) { B.cyl(0.006, 0.006, 0.36, s * 0.85, 0, D / 2 - 0.08, '#c9ced4', 4); B.box('plain', 0.004, 0.08, 0.1, s * 0.85, 0.27, D / 2 - 0.13, pick(['#d9302a', '#1f4fa8', '#f2f2ee'], v + (s > 0), 3)); } // flags
  car(B, big ? 0.72 : -0.4, D / 2 - 0.16, pick(['#f2c43d', '#2b2b2b', '#f2f2ee'], v, 4), Math.PI / 2); // a taxi at the door
  if (!big) return;
  // 2x2: a terrace with a pool and loungers in front of the tower.
  B.box('plain', 1.1, 0.02, 0.8, -0.35, 0, 0.45, '#d9c7a4');
  B.box('plain', 0.8, 0.026, 0.42, -0.35, 0.002, 0.42, '#3fb7e8');
  for (let k = 0; k < 4; k++) B.box('plain', 0.06, 0.015, 0.12, -0.75 + k * 0.27, 0.02, 0.74, '#f2f2ee');
  for (const x of [-0.85, 0.15]) { B.cyl(0.004, 0.004, 0.16, x, 0.02, 0.2, '#8a8f94', 4); B.cyl(0, 0.1, 0.04, x, 0.18, 0.2, accent, 8); }
}

// A pavilion roof: four slopes up to one point over a w x d footprint, eaves at y.
function hipRoof(B, w, d, rise, x, y, z, color) {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, rise, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w, 1, d);
  B.add('plain', g, color, x, y + rise / 2, z);
}
// The 2x1 "Bungalow" style: one low storey under a hipped roof, a porch along the
// front, a carport (posts and a flat roof) instead of a garage. Wide or deep, like
// house2 (front +z on the street).
function bungalow(B, b, v, wall, roof) {
  const deep = house2Deep(b), s = (v >>> 3) & 1 ? 1 : -1, h = FLOOR_H + 0.03;
  const W = deep ? 1 : 2, D = deep ? 2 : 1;
  B.box('plain', W, 0.01, D, 0, 0, 0, '#79b45a');                                     // lawn
  // The house: along the street when wide, gable-less block at the front when deep.
  const [hw, hd, hx, hz] = deep ? [0.62, 0.95, -s * 0.16, 0.2] : [1.25, 0.5, -s * 0.3, -0.15];
  B.box('wall', hw, h, hd, hx, 0, hz, wall, { cell: 0.24 });
  hipRoof(B, hw + 0.12, hd + 0.12, 0.2, hx, h, hz, roof);
  // Porch along the front: a deck, three posts and a lean-to roof.
  const pz = hz + hd / 2, pw = deep ? hw - 0.04 : hw * 0.7;
  B.box('plain', pw, 0.025, 0.16, hx, 0, pz + 0.08, '#b08a62');
  for (const k of [-1, 0, 1]) B.box('plain', 0.02, h - 0.03, 0.02, hx + k * (pw / 2 - 0.02), 0.025, pz + 0.15, '#f2efe8');
  B.box('plain', pw + 0.04, 0.02, 0.2, hx, h - 0.01, pz + 0.08, roof);
  B.box('plain', 0.1, 0.16, 0.012, hx, 0.025, pz + 0.006, '#6b4a33');                 // front door
  for (const k of [-1, 1]) B.sphere(0.035, hx + k * (pw / 2 + 0.06), 0.03, pz + 0.12, '#4f8f3e'); // shrubs by the porch
  // Carport beside the house (wide) or behind it down the side (deep), with the drive.
  const [cx, cz, cw, cd] = deep ? [s * 0.3, -0.55, 0.32, 0.42] : [s * 0.62, -0.15, 0.34, 0.46];
  for (const a of [-1, 1]) for (const c of [-1, 1]) B.box('plain', 0.02, 0.22, 0.02, cx + a * (cw / 2 - 0.02), 0, cz + c * (cd / 2 - 0.02), '#9aa0a6');
  B.box('plain', cw + 0.04, 0.02, cd + 0.04, cx, 0.22, cz, '#7d8287');
  if (deep) B.box('plain', 0.26, 0.012, 1.55, cx, 0, 0.2, '#c9c4b8');                // drive down the side
  else B.box('plain', 0.3, 0.012, 0.98, cx, 0, 0, '#c9c4b8');                         // drive under it to the street
  if (hashN(v, 9) % 3) car(B, cx, cz, pick(CAR_COLS, v, 3));
  // The yard behind (wide: beside, deep: behind the carport) with a bit of life.
  if (deep) yardLife(B, v, s > 0 ? -0.45 : 0.05, s > 0 ? -0.05 : 0.45, -0.95, -0.4);
  else yardLife(B, v, s > 0 ? -0.95 : 0.4, s > 0 ? -0.4 : 0.95, 0.2, 0.45);
  if (hashN(v, 13) % 2) {                                                            // fence along the street, open at the drive
    const [a, c] = s > 0 ? [-W / 2 + 0.03, cx - 0.18] : [cx + 0.18, W / 2 - 0.03];
    lowFence(B, a, D / 2 - 0.03, c, D / 2 - 0.03);
  }
}

export function lhouseCut(b) {                       // the missing corner, in the model's own frame (signs)
  const ox = (b.cut & 1) - 0.5, oz = (b.cut >> 1) - 0.5, a = (b.rot * Math.PI) / 2;
  return [Math.sign(Math.round((ox * Math.cos(a) - oz * Math.sin(a)) * 2)), Math.sign(Math.round((ox * Math.sin(a) + oz * Math.cos(a)) * 2))];
}
// The L house's garden on its fourth tile, centred at (gx, gz): a lawn edged with
// a hedge on the two outer sides, flower beds, and from the variant a table with
// chairs, a dog with its house, a vegetable patch or a little pool.
function lhouseGarden(B, v, gx, gz, pool) {
  const sx = Math.sign(gx), sz = Math.sign(gz), o = (k) => [gx + sx * k, gz + sz * k];
  B.box('plain', 1, 0.01, 1, gx, 0, gz, '#79b45a');
  B.box('plain', 0.96, 0.08, 0.06, gx, 0, gz + sz * 0.45, '#3f7d3a');                       // hedge along the outer edges
  B.box('plain', 0.06, 0.08, 0.9, gx + sx * 0.45, 0, gz - sz * 0.03, '#3f7d3a');
  flowerBed(B, ...o(0.3), 0.11, v);
  B.box('plain', 0.14, 0.012, 0.6, gx - sx * 0.3, 0.01, gz, '#c9c4b8');                       // stepping-stone path
  const kind = mix(v + 9137) % (pool ? 3 : 4);                                          // one pool per house
  if (kind === 0) {
    B.box('plain', 0.34, 0.008, 0.3, gx + sx * 0.05, 0.01, gz - sz * 0.15, '#c9a77a');            // deck, table and chairs
    cafeTable(B, gx + sx * 0.05, gz - sz * 0.15, v, 2, pick(['#e2574c', '#f2f2ee', '#2f6db5'], v, 9));
  } else if (kind === 1) {
    dogHouse(B, gx + sx * 0.25, gz - sz * 0.2, rnd01(v, 91) * 6, pick(['#c9a77a', '#a8452f', '#e8e2d4'], v, 6));
    dog(B, gx, gz - sz * 0.05, rnd01(v, 92) * 6, pick(['#8a5a3a', '#f2e6cf', '#2b2b2b', '#c9a06a'], v, 5));
  } else if (kind === 2) {
    for (let k = 0; k < 3; k++) {                                                            // vegetable rows
      B.box('plain', 0.36, 0.02, 0.07, gx + sx * 0.05, 0.01, gz - sz * (0.3 - k * 0.12), '#6b4f3a');
      for (let i = 0; i < 4; i++) B.sphere(0.02, gx + sx * 0.05 + (i - 1.5) * 0.08, 0.035, gz - sz * (0.3 - k * 0.12), '#4f9a3a');
    }
  } else {
    B.box('plain', 0.4, 0.012, 0.32, gx + sx * 0.02, 0.01, gz - sz * 0.15, '#c9a77a');            // a little pool
    B.box('plain', 0.32, 0.024, 0.22, gx + sx * 0.02, 0.01, gz - sz * 0.15, '#4fc0e8');
  }
}

function lhouse(B, b) {
  const v = b.v, f = b.floors, h = f * FLOOR_H + 0.05, wall = pick(HOUSE_WALLS, v), roof = pick(ROOFS, v, 4);
  const [sx, sz] = lhouseCut(b);                                                      // the empty corner is at (sx/2, sz/2)
  for (const [tx, tz] of [[-sx, -sz], [sx, -sz], [-sx, sz]]) B.box('plain', 1, 0.01, 1, tx * 0.5, 0, tz * 0.5, '#79b45a'); // lawns
  // Wing along x on the row away from the gap, wing along z on the column away from it.
  B.box('wall', 1.3, h, 0.48, -sx * 0.2, 0, -sz * 0.55, wall, { cell: 0.24 });
  B.gable(1.38, 0.26, 0.56, -sx * 0.2, h, -sz * 0.55, roof);
  B.box('wall', 0.48, h, 0.82, -sx * 0.55, 0, sz * 0.12, wall, { cell: 0.24 });
  // Its roof runs from its far end into the main roof, up to the main ridge (lower,
  // so the overlap hides inside and the two meet in a valley).
  gableRoof(B, { w: 0.56, d: 1.12, h: 0.24, ridge: 'z' }, -sx * 0.55, h, sz * 0.01, roof);
  B.box('plain', 0.07, 0.2, 0.07, -sx * 0.7, h + 0.07, -sz * 0.6, '#8a6f62');         // chimney
  const pool = hashN(v, 11) % 3 === 0;
  lhouseGarden(B, v, sx * 0.5, sz * 0.5, pool);
  if (sz < 0) {
    // The garage wing is the front row: the garage at its end, the drive out to the
    // street; the garden at the back, beyond the other wing, a pool now and then.
    B.box('plain', 0.36, 0.24, 0.4, sx * 0.62, 0, -sz * 0.55, pick(HOUSE_WALLS, v, 2));
    B.box('plain', 0.4, 0.03, 0.44, sx * 0.62, 0.24, -sz * 0.55, '#6d6a66');
    B.box('plain', 0.3, 0.012, 0.24, sx * 0.62, 0, 0.86, '#c9c4b8');
    if (hashN(v, 9) % 2) car(B, sx * 0.62, 0.86, pick(CAR_COLS, v, 3));
    if (pool) {
      B.box('plain', 0.4, 0.012, 0.32, -sx * 0.23, 0, sz * 0.76, '#c9a77a');
      B.box('plain', 0.32, 0.022, 0.22, -sx * 0.23, 0, sz * 0.76, '#4fc0e8');
    }
    const xa = -sx * 0.92, xb = pool ? -sx * 0.48 : -sx * 0.1, za = sz * 0.6, zb = sz * 0.93;
    yardLife(B, v, Math.min(xa, xb), Math.max(xa, xb), Math.min(za, zb), Math.max(za, zb));
  } else {
    // The missing corner is in front: the garage at the front end of the other
    // wing, opening on the street; the garden at the back, past the garage wing's end.
    B.box('plain', 0.4, 0.24, 0.34, -sx * 0.55, 0, 0.74, pick(HOUSE_WALLS, v, 2));
    B.box('plain', 0.44, 0.03, 0.38, -sx * 0.55, 0.24, 0.74, '#6d6a66');
    B.box('plain', 0.28, 0.18, 0.01, -sx * 0.55, 0, 0.915, '#e8e6e1');                 // garage door, on the street
    B.box('plain', 0.3, 0.012, 0.06, -sx * 0.55, 0, 0.95, '#c9c4b8');
    if (pool) {
      B.box('plain', 0.38, 0.012, 0.32, sx * 0.72, 0, -0.55, '#c9a77a');
      B.box('plain', 0.3, 0.022, 0.22, sx * 0.72, 0, -0.55, '#4fc0e8');
    }
    const xa = sx * 0.5, xb = sx * 0.96;
    yardLife(B, v, Math.min(xa, xb), Math.max(xa, xb), pool ? -0.3 : -0.95, -0.1);
    return;
  }
  if (hashN(v, 13) % 2) { lowFence(B, -sx * 0.97, sz * 0.97, -sx * 0.03, sz * 0.97); lowFence(B, -sx * 0.97, sz * 0.03, -sx * 0.97, sz * 0.97); }
}

// Zoo animals for the big zoo's front row.

// Beach: a cruise ship on 4x1 tiles, bow to +x: a long white hull, decks of cabins
// with balconies, a pool deck, funnels and lifeboats.
function cruise(B, b) {
  const v = b.v, line = pick(['#2f6db5', '#c22f2f', '#1b2a44'], v, 1);
  B.box('plain', 3.4, 0.18, 0.62, -0.12, -0.12, 0, '#f4f4f4');                          // hull
  B.box('plain', 3.4, 0.05, 0.62, -0.12, -0.17, 0, line);                               // waterline band
  for (let k = 0; k < 5; k++) B.box('plain', 0.12, 0.18 - k * 0.025, 0.56 - k * 0.11, 1.62 + k * 0.08, -0.12 + k * 0.012, 0, '#f4f4f4'); // bow
  for (let d = 0; d < 4; d++) {                                                        // cabin decks, each a little shorter
    const len = 2.8 - d * 0.35, y = 0.06 + d * 0.11;
    B.box('wall', len, 0.11, 0.56 - d * 0.04, -0.25 + d * 0.05, y, 0, '#f6f6f2', { cell: 0.08, floorH: 0.11 });
    B.box('plain', len + 0.02, 0.012, 0.58 - d * 0.04, -0.25 + d * 0.05, y + 0.1, 0, '#2b3440');   // balcony rail line
  }
  B.box('plain', 0.6, 0.01, 0.4, 0.2, 0.505, 0, '#c9a77a');                              // pool deck
  B.box('plain', 0.3, 0.02, 0.2, 0.2, 0.51, 0, '#4fc0e8');
  for (const x of [-0.6, -1.0]) B.cyl(0.08, 0.1, 0.3, x, 0.5, 0, line, 10);              // funnels
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) B.box('plain', 0.14, 0.04, 0.05, -1.4 + k * 0.33, 0.12, s * 0.31, '#f08a3c'); // lifeboats
  B.box('plain', 0.12, 0.004, 0.1, -1.9, -0.06, 0, '#e8f4fa');                           // wake
}

// Zoo animals, to scale with the standard person (0.09 tall, about 1.7 m), each
// facing +x in its own frame and standing on y.

// Zoo on 7x3 tiles, front (+z) on the street. Back row of big enclosures:
// elephants, a savanna with giraffes and zebras, lions, gorillas.
// Front row: penguins, an aviary, an alligator pool, the gate and a fountain
// plaza, a reptile house, a monkey island. A promenade runs between the rows.
// On 7x7 tiles the 7x3 zoo above sits at the back; the front adds rhinos,
// leopards, an alligator lake, sea lions and the aquarium, a tropical house
// with a glass dome, a café and the entrance with a car park. Each animal is
// in one enclosure only.
// Trees of several kinds for the zoo grounds and enclosures.
function zooTree(B, kind, x, z, s = 1) {
  const trunk = '#7a5634';
  if (kind === 'acacia') { B.cyl(0.015 * s, 0.02 * s, 0.28 * s, x, 0, z, trunk, 5); B.cyl(0.17 * s, 0.13 * s, 0.04 * s, x, 0.28 * s, z, '#6a9a3a', 10); }
  else if (kind === 'conifer') { B.cyl(0.02 * s, 0.025 * s, 0.08 * s, x, 0, z, trunk, 5); B.pyramid(0.14 * s, 0.22 * s, x, 0.08 * s, z, '#2f6b3a', 8); B.pyramid(0.1 * s, 0.16 * s, x, 0.22 * s, z, '#3a7a42', 8); }
  else if (kind === 'palm') {
    B.beam(x, 0, z, x + 0.04 * s, 0.34 * s, z, 0.018 * s, '#8a6a48', 5);
    for (let k = 0; k < 6; k++) { const a = k * 1.05; B.beam(x + 0.04 * s, 0.34 * s, z, x + 0.04 * s + Math.cos(a) * 0.16 * s, 0.28 * s, z + Math.sin(a) * 0.16 * s, 0.022 * s, '#4f9a3f', 4); }
  } else { B.cyl(0.02 * s, 0.025 * s, 0.16 * s, x, 0, z, trunk, 5); B.sphere(0.14 * s, x, 0.26 * s, z, kind === 'dark' ? '#3f7d3a' : '#5f9a3a'); }
}
// A grand zoo entrance at (0, z): stone pillars, an arch sign with an elephant on top,
// ticket booths, turnstiles and flags.
function zooEntrance(B, z, v) {
  for (const s of [-1, 1]) {
    B.box('plain', 0.18, 0.72, 0.18, s * 0.5, 0, z, '#b8a07a');
    B.pyramid(0.13, 0.14, s * 0.5, 0.72, z, '#3f7d3a', 4);
    B.box('plain', 0.3, 0.26, 0.26, s * 0.95, 0, z + 0.05, '#f2ede2');              // ticket booths
    B.box('plain', 0.36, 0.04, 0.32, s * 0.95, 0.26, z + 0.05, '#3f7d3a');
    B.box('glass', 0.2, 0.08, 0.01, s * 0.95, 0.12, z + 0.185, '#cfe2ef');
    B.cyl(0.008, 0.008, 0.7, s * 1.3, 0, z + 0.1, '#9aa3ab', 4);                    // flags
    B.box('plain', 0.005, 0.1, 0.16, s * 1.3, 0.58, z + 0.18, pick(BRIGHT, v, s > 0 ? 3 : 5));
  }
  B.box('plain', 1.18, 0.18, 0.1, 0, 0.6, z, '#3f7d3a');                            // the arch sign
  B.box('plain', 0.8, 0.06, 0.105, 0, 0.66, z, '#f2c43d');
  elephant(B, 0, z, 0, 0.7, 0.78);                                                  // statue on top
  for (let k = 0; k < 3; k++) B.box('plain', 0.03, 0.08, 0.12, -0.24 + k * 0.24, 0, z - 0.15, '#9aa3ab'); // turnstiles
}
const ZOO_FENCE = { gate: 0.82, picket: true, color: '#7a5634' };

function zoo(B, b) {
  if (layout(b).size === '7x7' && !b.core) {
    const v = b.v, path = '#e4d6b0', fence = '#8a6a48', water = '#4fb6e0';
    B.box('plain', 7, 0.008, 7, 0, 0, 0, '#8fbf62');
    placed(B, 0, -2, 0, () => zoo(B, { ...b, w: 7, h: 3, core: true }));
    const pen = (x, z, w, d, ground) => {
      B.box('plain', w, 0.015, d, x, 0, z, ground);
      for (const sd of [-1, 1]) { B.box('plain', w, 0.07, 0.015, x, 0, z + sd * d / 2, fence); B.box('plain', 0.015, 0.07, d, x + sd * w / 2, 0, z, fence); }
    };
    drawPath(B, [[-3.3, 1.0], [3.3, 1.0]], 0.3, path, 0.004);                       // main avenue
    drawPath(B, [[0.0, -0.6], [0.0, 3.0]], 0.26, path, 0.004);
    // Rhinos with a mud wallow.
    pen(-2.2, 0.2, 2.2, 1.2, '#c9b38a');
    B.box('plain', 0.7, 0.02, 0.45, -1.6, 0, 0.0, '#7a5a3a');
    for (const [x, z, r] of [[-2.8, 0.3, 0.4], [-2.4, -0.15, -0.6], [-2.0, 0.5, 2.6]]) rhino(B, x, z, r, 0.015);
    // Leopards: rocks and trees to climb, behind a high fence.
    pen(1.9, 0.2, 2.6, 1.2, '#b9a27a');
    for (const sd of [-1, 1]) B.box('plain', 2.6, 0.2, 0.01, 1.9, 0, 0.2 + sd * 0.6, '#5d6b78');
    B.box('plain', 0.5, 0.18, 0.35, 1.4, 0, 0.0, '#9a9286');
    B.box('plain', 0.3, 0.1, 0.25, 1.45, 0.18, 0.0, '#a8a094');
    for (const [x, z] of [[2.9, 0.45], [2.2, -0.15]]) { B.cyl(0.02, 0.025, 0.3, x, 0, z, '#7a5634', 5); B.box('plain', 0.4, 0.06, 0.3, x, 0.3, z, '#5a9a44'); }
    B.beam(2.9, 0.22, 0.45, 2.65, 0.22, 0.45, 0.012, '#7a5634', 5);                      // a branch to lie on
    leopard(B, 2.75, 0.45, 0.2, 0.234);
    leopard(B, 1.45, 0.0, 2.6, 0.28);
    leopard(B, 2.3, 0.5, -0.8, 0.015);
    // Alligator lake, behind a low wall, with reeds and a sandbank.
    B.cyl(0.8, 0.8, 0.06, -2.3, 0, 2.1, '#a39a8c', 20);
    B.cyl(0.75, 0.75, 0.065, -2.3, 0, 2.1, '#4f8a7a', 20);
    B.cyl(0.25, 0.28, 0.08, -2.55, 0, 1.85, '#cdb98a', 10);
    for (const [x, z, r] of [[-2.0, 2.3, 0.4], [-2.4, 2.5, 2.2], [-1.9, 1.85, -1.2], [-2.6, 2.15, 1.0]]) alligator(B, x, z, r, 0.065);
    alligator(B, -2.55, 1.85, 0.8, 0.09);                                             // basking on the sandbank
    for (let k = 0; k < 8; k++) { const a = k * 0.8; B.box('plain', 0.012, 0.1, 0.012, -2.3 + Math.cos(a) * 0.68, 0.06, 2.1 + Math.sin(a) * 0.68, '#6a8a3a'); }
    // Sea lions: a pool with rocks, some basking, some swimming; then the aquarium.
    pen(-0.9, 2.2, 1.0, 0.8, '#d8d2c4');
    B.box('plain', 0.7, 0.03, 0.5, -0.9, 0, 2.25, '#3f8fc9');
    for (const [x, z, w] of [[-1.2, 1.95, 0.22], [-0.6, 2.5, 0.18]]) B.box('plain', w, 0.06, 0.16, x, 0, z, '#8a8278');
    seaLion(B, -1.2, 1.95, 0.4, 0.06); seaLion(B, -0.6, 2.5, 2.8, 0.06);
    seaLion(B, -0.85, 2.15, 1.2, 0.03, true); seaLion(B, -1.0, 2.4, -0.5, 0.03, true);
    B.box('glass', 1.1, 0.45, 0.7, 0.9, 0, 2.1, '#5aa6d6', { cell: 0.2, floorH: 0.45 });   // aquarium
    B.box('plain', 1.14, 0.05, 0.74, 0.9, 0.45, 2.1, '#2d5d80');
    B.box('plain', 0.5, 0.1, 0.012, 0.9, 0.3, 2.455, '#f2c43d');
    // Tropical house with a glass dome.
    B.cyl(0.6, 0.6, 0.2, 2.5, 0, 2.0, '#d8d4cc', 18);
    B.sphere(0.58, 2.5, 0.2, 2.0, '#bfe0c8');
    for (const [x, z] of [[2.3, 1.9], [2.65, 2.15]]) B.sphere(0.15, x, 0.35, z, '#3f8a3a');
    // Café, entrance gate and car park on the street side.
    B.box('plain', 0.6, 0.25, 0.35, 0.9, 0, 1.45, '#f2ede2');
    B.box('plain', 0.7, 0.05, 0.45, 0.9, 0.25, 1.45, pick(BRIGHT, v, 2));
    zooEntrance(B, 2.9, v);
    placed(B, 0, -0.26, 0, () => perimeterFence(B, 7, 6.44, ZOO_FENCE));          // round the zoo; the car parks stay outside
    carPark(B, -2.0, 3.22, 2.4, 0.46, v);
    carPark(B, 2.0, 3.22, 2.4, 0.46, v + 5);
    for (const [k, x, z, sc] of [['round', -1.35, 0.65, 1], ['conifer', -3.15, -0.25, 1], ['acacia', 1.0, 0.6, 1], ['palm', 2.0, 2.65, 1],
      ['palm', 3.15, 1.5, 1], ['conifer', -3.3, 1.35, 1.1], ['dark', 3.3, 1.3, 1], ['round', -0.4, 1.5, 0.9], ['palm', -1.4, 1.5, 0.9]]) zooTree(B, k, x, z, sc);
    crowd(B, 14, v, 0, 1.0, 6.4, 0.2, 0.004);                                        // visitors on the paths only
    crowd(B, 5, v + 3, 0, 2.0, 0.16, 1.6, 0.004);
    return;
  }
  const v = b.v, path = '#e4d6b0', fence = '#8a6a48';
  const pen = (x, z, w, d, ground) => {
    B.box('plain', w, 0.015, d, x, 0, z, ground);
    for (const s of [-1, 1]) {
      B.box('plain', w, 0.06, 0.015, x, 0, z + s * d / 2, fence);
      B.box('plain', 0.015, 0.06, d, x + s * w / 2, 0, z, fence);
    }
  };
  const tree = (x, z, s = 1, col = '#5f9a3a') => { B.cyl(0.02 * s, 0.025 * s, 0.16 * s, x, 0, z, '#7a5634', 5); B.sphere(0.14 * s, x, 0.26 * s, z, col); };
  B.box('plain', 6.9, 0.012, 0.3, 0, 0, 0.0, path);                                // promenade
  B.box('plain', 0.3, 0.012, 1.2, 0, 0, 0.85, path);                               // entrance path
  // Elephants.
  pen(-2.65, -0.85, 1.5, 1.1, '#c9b48a');
  B.cyl(0.25, 0.27, 0.03, -2.2, 0, -0.6, '#5aa6d6', 14);
  for (const [x, z, s, r] of [[-3.0, -1.0, 1, Math.PI], [-2.75, -1.2, 0.6, 0.5], [-2.5, -0.8, 1, -0.4]]) elephant(B, x, z, r, s, 0.015);
  // Savanna: giraffes and zebras under acacias.
  pen(-0.85, -0.85, 1.9, 1.1, '#d8c48f');
  for (const [x, z, r] of [[-1.4, -1.05, Math.PI], [-1.1, -0.7, 0.5], [-0.6, -1.1, -2.6]]) giraffe(B, x, z, r, 0.015);
  for (const [x, z, r] of [[-0.3, -0.7, 0.3], [-0.15, -0.95, 2.9], [0.05, -0.75, 1.4]]) zebra(B, x, z, r, 0.015);
  for (const [x, z] of [[-1.7, -0.45], [-0.6, -0.5], [0.0, -1.25]]) { B.cyl(0.015, 0.02, 0.28, x, 0, z, '#7a5634', 5); B.cyl(0.16, 0.12, 0.04, x, 0.28, z, '#6a9a3a', 10); }
  // Lions on rocks.
  pen(0.9, -0.85, 1.4, 1.1, '#d6c08a');
  B.box('plain', 0.4, 0.16, 0.3, 0.7, 0, -1.0, '#a39a8c');
  B.box('plain', 0.24, 0.1, 0.2, 0.8, 0.16, -1.02, '#b3aa9c');
  for (const [x, z, y, r, m] of [[0.8, -1.02, 0.26, Math.PI, 1], [1.2, -0.65, 0.015, 0.6, 0], [1.4, -0.9, 0.015, 2.2, 0], [1.05, -1.2, 0.015, -0.3, 0]]) lion(B, x, z, r, m, y);
  // Gorillas: a jungle enclosure with a pool, a rock cave and a climbing frame.
  pen(2.65, -0.85, 1.5, 1.1, '#7f9a5a');
  B.cyl(0.26, 0.28, 0.03, 2.95, 0, -0.65, '#4f9fd0', 14);
  B.box('plain', 0.5, 0.25, 0.35, 2.4, 0, -1.15, '#7d7466');
  B.box('plain', 0.18, 0.14, 0.02, 2.4, 0, -0.97, '#3a342c');
  for (const x of [2.95, 3.2]) B.box('plain', 0.02, 0.3, 0.02, x, 0, -1.2, '#7a5634');
  B.box('plain', 0.3, 0.02, 0.15, 3.07, 0.28, -1.2, '#8a6a48');
  for (const [x, z, r] of [[2.3, -0.7, 0.4], [2.7, -0.95, 2.5], [2.6, -0.6, -1.0]]) gorilla(B, x, z, r, 0.015);
  gorilla(B, 3.07, -1.2, 1.6, 0.3);                                                  // up on the platform
  for (const x of [2.0, 3.25]) tree(x, -0.4, 1, '#3f7d3a');
  // Front row: penguins.
  B.box('plain', 0.9, 0.06, 0.62, -2.85, 0, 0.75, '#e8eef2');
  B.box('plain', 0.8, 0.065, 0.52, -2.85, 0, 0.75, '#4fb6e0');
  B.box('plain', 0.3, 0.14, 0.2, -3.1, 0, 0.6, '#f4f6f8');                          // ice rock
  for (let k = 0; k < 6; k++) {
    const x = -3.2 + (k % 3) * 0.08, z = 0.52 + Math.floor(k / 3) * 0.06;
    penguin(B, x, z, 0.14);
  }
  // Aviary dome.
  const ax = -1.7, az = 0.7;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    for (let k = 0; k < 6; k++) {
      const t1 = (k / 6) * Math.PI / 2, t2 = ((k + 1) / 6) * Math.PI / 2, r = 0.42;
      for (const s of [-1, 1]) B.beam(ax + s * Math.cos(a) * Math.cos(t1) * r, Math.sin(t1) * r, az + s * Math.sin(a) * Math.cos(t1) * r,
        ax + s * Math.cos(a) * Math.cos(t2) * r, Math.sin(t2) * r, az + s * Math.sin(a) * Math.cos(t2) * r, 0.006, '#e8e8e8');
    }
  }
  tree(ax, az, 1.1);
  for (const [x, z, c] of [[0.1, 0.05, '#e2574c'], [-0.08, -0.06, '#3a78c2'], [0.02, 0.12, '#f2c43d'], [-0.12, 0.1, '#3aa776']]) B.box('plain', 0.035, 0.025, 0.035, ax + x, 0.3, az + z, c);
  if (b.core) {                                                                      // the big zoo has its alligator lake: flamingos here
    B.box('plain', 0.75, 0.03, 0.62, -0.75, 0, 0.75, '#cdb98a');
    B.box('plain', 0.6, 0.035, 0.46, -0.75, 0, 0.75, '#6fc3d8');
    for (const [x, z] of [[-0.95, 0.62], [-0.8, 0.8], [-0.6, 0.66], [-0.55, 0.9], [-0.9, 0.9]]) {
      B.box('plain', 0.004, 0.06, 0.004, x, 0.035, z, '#e58aa0');                         // leg
      B.box('plain', 0.05, 0.025, 0.025, x, 0.095, z, '#f29ab0');                         // body
      B.beam(x + 0.02, 0.11, z, x + 0.03, 0.16, z, 0.005, '#f29ab0', 4);                  // neck
      B.box('plain', 0.016, 0.012, 0.012, x + 0.035, 0.16, z, '#2b2b2b');
    }
  } else {                                                                           // alligator pool behind a low wall
    B.box('plain', 0.75, 0.06, 0.62, -0.75, 0, 0.75, '#a39a8c');
    B.box('plain', 0.66, 0.065, 0.53, -0.75, 0, 0.75, '#4f8a7a');
    for (const [x, z, r] of [[-0.9, 0.65, 0.3], [-0.6, 0.85, 2.6], [-0.65, 0.6, -0.4]]) alligator(B, x, z, r, 0.065);
  }
  // Gate and fountain plaza in the middle.
  B.cyl(0.24, 0.26, 0.06, 0, 0, 0.55, '#bdb5a6', 16);
  B.cyl(0.2, 0.2, 0.02, 0, 0.05, 0.55, '#5aa6d6', 16);
  B.cyl(0.03, 0.04, 0.16, 0, 0.06, 0.55, '#cfc8ba', 8);
  for (const s of [-1, 1]) {
    B.box('plain', 0.1, 0.48, 0.1, s * 0.28, 0, 1.38, '#8a6a48');
    B.pyramid(0.08, 0.12, s * 0.28, 0.48, 1.38, '#3f7d3a');
  }
  B.box('plain', 0.66, 0.12, 0.05, 0, 0.38, 1.38, '#3f7d3a');
  B.box('plain', 0.42, 0.05, 0.055, 0, 0.42, 1.38, '#f2c43d');
  B.box('plain', 0.22, 0.16, 0.18, 0.55, 0, 1.2, '#f6f1e6');                         // kiosk
  B.pyramid(0.17, 0.12, 0.55, 0.16, 1.2, pick(BRIGHT, v, 3));
  // Reptile house.
  B.box('wall', 0.8, 0.3, 0.5, 1.35, 0, 0.75, '#7a9a5a', { cell: 0.2, floorH: 0.3 });
  B.drum('glass', 0.22, 0.12, 1.35, 0.3, 0.75, '#bfe0d4', { cell: 0.12, floorH: 0.12 });
  B.box('plain', 0.14, 0.2, 0.012, 1.35, 0, 1.006, '#3a342c');
  // Monkey island.
  B.cyl(0.45, 0.47, 0.03, 2.75, 0, 0.75, '#4f9fd0', 16);
  B.cyl(0.32, 0.34, 0.07, 2.75, 0, 0.75, '#8fbf62', 14);
  B.beam(2.6, 0.07, 0.75, 2.6, 0.45, 0.75, 0.02, '#7a5634');
  B.beam(2.9, 0.07, 0.7, 2.9, 0.4, 0.7, 0.02, '#7a5634');
  B.beam(2.6, 0.42, 0.75, 2.9, 0.38, 0.7, 0.008, '#6b4a33');                          // rope
  for (const [x, y, z] of [[2.6, 0.45, 0.75], [2.72, 0.07, 0.88], [2.9, 0.4, 0.7], [2.85, 0.07, 0.6], [2.55, 0.07, 0.62]]) monkey(B, x, z, y);
  tree(2.95, 0.9, 0.9);
  // Trees along the promenade, and inside the enclosures.
  for (const [k, x] of [['round', -3.3], ['conifer', -2.0], ['palm', -1.2], ['dark', 1.9], ['conifer', 3.35]]) zooTree(B, k, x, 1.3, 0.9);
  for (const [k, x, z] of [['round', -2.05, -1.25], ['dark', -3.3, -0.4], ['acacia', 1.45, -0.42], ['conifer', 0.3, -1.3]]) zooTree(B, k, x, z, 0.9);
  if (!b.core) {
    elephant(B, 0, 1.38, 0, 0.5, 0.5);                                              // statue on the gate
    perimeterFence(B, 7, 3, { ...ZOO_FENCE, gate: 0.5 });
  }
  crowd(B, 12, v + 1, 0, 0, 6.6, 0.2, 0.012);                                       // visitors on the promenade
  crowd(B, 3, v + 2, 0, 1.0, 0.18, 0.6, 0.012);
}

// Racecourse on 7x3 tiles: an oval dirt track with white rails round a grass
// infield, horses with jockeys, a roofed grandstand along the home straight
// (facing the street), a finish post, a scoreboard and stables.
function racecourse(B, b) {
  const v = b.v, dirt = '#b88a5a', rail = '#f4f4f4';
  const R = 0.95, X = 2.2, W = 0.36;                                             // bend radius, straight half-length, track width
  const loop = [];                                                               // centreline, anticlockwise
  for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (i / 20) * Math.PI; loop.push([X + Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 0; i <= 20; i++) { const a = Math.PI / 2 + (i / 20) * Math.PI; loop.push([-X + Math.cos(a) * R, Math.sin(a) * R]); }
  for (const z of [-R, R]) B.box('plain', 2 * X, 0.02, W, 0, 0, z, dirt);          // straights
  for (let i = 0; i < loop.length - 1; i++) {                                    // bends, in short pieces
    const [x1, z1] = loop[i], [x2, z2] = loop[i + 1];
    if (Math.abs(x1) < X - 0.01 && Math.abs(x2) < X - 0.01) continue;
    if (Math.hypot(x2 - x1, z2 - z1) > 0.5) continue;
    B.box('plain', Math.hypot(x2 - x1, z2 - z1) + 0.02, 0.02, W, (x1 + x2) / 2, 0, (z1 + z2) / 2, dirt, { rot: Math.atan2(-(z2 - z1), x2 - x1) });
  }
  const ring = (r) => {                                                          // a rail at radius r from the bend centres
    const pts = [];
    for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (i / 20) * Math.PI; pts.push([X + Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = 0; i <= 20; i++) { const a = Math.PI / 2 + (i / 20) * Math.PI; pts.push([-X + Math.cos(a) * r, Math.sin(a) * r]); }
    pts.push(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      B.beam(x1, 0.07, z1, x2, 0.07, z2, 0.008, rail);
      if (i % 2 === 0) B.beam(x1, 0.02, z1, x1, 0.07, z1, 0.006, rail);
    }
  };
  ring(R - W / 2); ring(R + W / 2);
  // Horses with jockeys on the far straight, galloping towards -x.
  const silks = ['#e2574c', '#3a78c2', '#f2c43d', '#3aa776', '#8e5bb5', '#f08a3c'];
  for (let k = 0; k < 6; k++) {
    const x = -0.6 + k * 0.17 + ((v >>> k) & 1) * 0.06, z = -R + (k % 3 - 1) * 0.1;
    const coat = pick(['#6b4a33', '#3b2a20', '#8a5a3a', '#d9c7a8'], v, k * 2);
    B.box('plain', 0.12, 0.05, 0.04, x, 0.06, z, coat);
    B.box('plain', 0.03, 0.05, 0.03, x - 0.07, 0.09, z, coat);                      // neck and head
    B.box('plain', 0.04, 0.02, 0.025, x - 0.09, 0.12, z, coat);
    for (const lx of [-0.04, 0.04]) for (const s of [-1, 1]) B.box('plain', 0.012, 0.06, 0.012, x + lx + s * 0.012, 0, z + s * 0.012, coat);
    B.box('plain', 0.03, 0.04, 0.025, x + 0.01, 0.11, z, pick(silks, v, k * 3));     // jockey
    B.box('plain', 0.02, 0.015, 0.02, x + 0.01, 0.15, z, '#f2f2ee');
  }
  // Infield: a pond, the scoreboard and a few trees.
  B.cyl(0.32, 0.34, 0.02, -1.4, 0, 0, '#5aa6d6', 16);
  B.box('plain', 0.8, 0.3, 0.05, 1.2, 0.08, -0.2, '#2f3a33');                      // scoreboard
  for (const x of [0.88, 1.52]) B.box('plain', 0.03, 0.08, 0.03, x, 0, -0.2, '#5d6b78');
  for (let k = 0; k < 3; k++) B.box('plain', 0.18, 0.04, 0.052, 1.0 + k * 0.2, 0.25, -0.2, '#f2c43d');
  for (const [x, z] of [[-0.3, 0.2], [0.2, -0.25], [-2.2, 0.3], [2.4, 0.2]]) {
    B.cyl(0.02, 0.025, 0.14, x, 0, z, '#7a5634', 5);
    B.sphere(0.12, x, 0.24, z, '#5f9a3a');
  }
  // Grandstand along the home straight, facing the track.
  const gz = 1.32;
  for (let k = 0; k < 5; k++) B.box('plain', 2.4, 0.07 + k * 0.07, 0.06, 0, 0, gz - 0.12 + k * 0.06, k % 2 ? '#cfd3d8' : '#bfc4ca'); // tiers, rising away from the track
  for (let k = 0; k < 5; k++) for (let i = 0; i < 26; i++) {                      // the crowd, looking at the race
    if (hashN(v, k * 31 + i) % 4 === 0) continue;
    seated(B, -1.12 + i * 0.09, gz - 0.12 + k * 0.06, v + k * 29 + i, 0.07 + k * 0.07);
  }
  for (const x of [-1.15, -0.4, 0.4, 1.15]) B.box('plain', 0.03, 0.55, 0.03, x, 0, gz - 0.12, '#e8e8e8');
  B.box('plain', 2.5, 0.03, 0.42, 0, 0.55, gz + 0.02, pick(['#2e6b4a', '#2f5d8a', '#8a2e2e'], v));  // roof
  B.box('wall', 0.6, 0.45, 0.28, 1.65, 0, gz + 0.02, '#f2efe8', { cell: 0.15, floorH: 0.22 });     // club house
  B.box('plain', 0.64, 0.04, 0.32, 1.65, 0.45, gz + 0.02, '#7d8792');
  // Finish post and stables.
  B.cyl(0.012, 0.012, 0.3, 0.6, 0, R + W / 2 + 0.02, rail, 6);
  B.cyl(0.04, 0.04, 0.02, 0.6, 0.3, R + W / 2 + 0.02, '#d9302a', 10);
  B.box('wall', 0.9, 0.16, 0.22, -2.1, 0, -1.32, '#a8583a', { cell: 0.15, floorH: 0.16 });
  B.gable(0.94, 0.12, 0.26, -2.1, 0.16, -1.32, '#5a4a45');
}

// Soccer pitch on 2x1 tiles: striped grass, white lines, goals, benches, players.
// Tennis courts on 2x1 tiles: two hard courts side by side, fenced, with a bench.
function tennis(B, b) {
  const v = b.v, surf = pick(['#3f7fb5', '#c9673f', '#4f8f5a'], v), line = '#f4f4f4';
  B.box('plain', 1.9, 0.012, 0.9, 0, 0, 0, '#5f8f4a');
  for (const x of [-0.47, 0.47]) {
    B.box('plain', 0.86, 0.016, 0.8, x, 0, 0, surf);
    for (const s of [-1, 1]) {
      B.box('plain', 0.012, 0.004, 0.66, x + s * 0.35, 0.016, 0, line);
      B.box('plain', 0.012, 0.004, 0.5, x + s * 0.2, 0.016, 0, line);
    }
    B.box('plain', 0.7, 0.004, 0.012, x, 0.016, -0.33, line);
    B.box('plain', 0.7, 0.004, 0.012, x, 0.016, 0.33, line);
    B.box('plain', 0.4, 0.004, 0.012, x, 0.016, 0, line);
    B.box('plain', 0.012, 0.05, 0.72, x, 0.016, 0, '#f4f4f4');                       // net (across the court's width)
  }
  for (const [x, z, w, d] of [[0, -0.43, 1.86, 0.01], [0, 0.43, 1.86, 0.01], [-0.93, 0, 0.01, 0.86], [0.93, 0, 0.01, 0.86]])
    B.box('plain', w, 0.12, d, x, 0, z, '#3f6b4a');                                   // fence
  B.box('plain', 0.18, 0.04, 0.05, 0, 0, 0.38, '#7a5a40');
  for (const x of [-0.47, 0.47]) for (const s of [-1, 1]) if (hashN(v, x * 10 + s) % 4) person(B, x + s * 0.25, (hashN(v, s + 5) % 100) / 400 - 0.12, v + x * 7 + s, 0.016, '#f2f2ee');
}

function soccer(B, b) {
  const v = b.v, line = '#f4f4f4', L = 1.76, Dp = 0.8;
  for (let k = 0; k < 8; k++) B.box('plain', L / 8, 0.014, Dp, -L / 2 + L / 16 + k * (L / 8), 0, 0, k % 2 ? '#5fa83f' : '#6cb548');
  const ln = (x, z, w, d) => B.box('plain', w, 0.004, d, x, 0.014, z, line);
  ln(0, -Dp / 2 + 0.02, L - 0.04, 0.015); ln(0, Dp / 2 - 0.02, L - 0.04, 0.015);  // touchlines
  for (const s of [-1, 1]) {
    ln(s * (L / 2 - 0.02), 0, 0.015, Dp - 0.04);                                // goal lines
    ln(s * (L / 2 - 0.17), 0, 0.015, 0.44);                                     // penalty boxes
    for (const d of [-1, 1]) ln(s * (L / 2 - 0.095), d * 0.22, 0.15, 0.015);
    B.box('plain', 0.012, 0.08, 0.012, s * (L / 2 - 0.01), 0.014, -0.1, line);     // goal posts and bar
    B.box('plain', 0.012, 0.08, 0.012, s * (L / 2 - 0.01), 0.014, 0.1, line);
    B.box('plain', 0.012, 0.012, 0.21, s * (L / 2 - 0.01), 0.094, 0, line);
    B.box('plain', 0.05, 0.004, 0.2, s * (L / 2 + 0.015), 0.05, 0, '#dcdcdc');     // net
  }
  ln(0, 0, 0.015, Dp - 0.04);                                                    // halfway line
  for (let i = 0; i < 16; i++) {                                                 // centre circle
    const a = (i / 16) * Math.PI * 2, a2 = ((i + 1) / 16) * Math.PI * 2, r = 0.13;
    B.beam(Math.cos(a) * r, 0.018, Math.sin(a) * r, Math.cos(a2) * r, 0.018, Math.sin(a2) * r, 0.006, line);
  }
  for (const s of [-1, 1]) B.box('plain', 0.24, 0.05, 0.05, s * 0.3, 0, Dp / 2 + 0.05, '#3a78c2'); // benches
  const kits = [pick(BRIGHT, v, 1), pick(BRIGHT, v, 6)];
  const rnd = (k, s) => ((Math.imul(v ^ Math.imul(k + 1, 2654435761), 40503 + s * 2) >>> 8) % 1000) / 1000;
  for (let k = 0; k < 10; k++) {
    const x = (rnd(k, 1) - 0.5) * (L - 0.3), z = (rnd(k, 2) - 0.5) * (Dp - 0.2);
    person(B, x, z, v + k, 0.014, kits[k % 2]);
  }
  B.sphere(0.012, 0.05, 0.026, 0.02, '#f4f4f4');                                 // ball
  for (let k = 0; k < 12; k++) if (mix(v + k) % 3) person(B, -0.8 + k * 0.145, -Dp / 2 - 0.06, v + k * 23, 0.004); // watching from the touchline
}

// Baseball field on 2x2 tiles: home plate at the front corner of a dirt
// diamond, grass outfield inside a fence, a backstop, dugouts and bleachers.
function baseball(B, b) {
  const v = b.v, hz = 0.75, line = '#f4f4f4', dirt = '#c79b6a';
  B.box('plain', 1.86, 0.012, 1.86, 0, 0, 0, '#68b246');                           // outfield grass
  for (let k = 0; k < 6; k++) B.box('plain', 1.86, 0.002, 0.15, 0, 0.012, -0.85 + k * 0.3, '#5fa83f'); // mowing stripes
  B.box('plain', 0.62, 0.016, 0.62, 0, 0, hz - 0.44, dirt, { rot: Math.PI / 4 });  // infield dirt
  B.box('plain', 0.4, 0.018, 0.4, 0, 0, hz - 0.44, '#68b246', { rot: Math.PI / 4 }); // infield grass
  const base = (x, z) => B.box('plain', 0.04, 0.012, 0.04, x, 0.018, z, line);
  base(0.31, hz - 0.31); base(0, hz - 0.62); base(-0.31, hz - 0.31);
  B.box('plain', 0.04, 0.012, 0.04, 0, 0.018, hz, line);                           // home plate
  B.cyl(0.05, 0.06, 0.025, 0, 0.012, hz - 0.31, dirt, 10);                          // pitcher's mound
  B.cyl(0.12, 0.12, 0.016, 0, 0, hz, dirt, 12);                                     // batter's circle
  for (const s of [-1, 1]) {                                                       // foul lines
    B.beam(0, 0.02, hz, s * 0.9, 0.02, hz - 0.9, 0.005, line);
  }
  const R = 1.3;                                                                   // outfield fence
  for (let i = 0; i < 12; i++) {
    const t1 = -Math.PI / 4 + (i / 12) * (Math.PI / 2), t2 = -Math.PI / 4 + ((i + 1) / 12) * (Math.PI / 2);
    const x1 = Math.sin(t1) * R, z1 = hz - Math.cos(t1) * R, x2 = Math.sin(t2) * R, z2 = hz - Math.cos(t2) * R;
    B.beam(x1, 0.04, z1, x2, 0.04, z2, 0.02, '#2e6b4a');
  }
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.2, 0.02, s * 0.88, 0, hz - 0.87, '#f2c43d'); // foul poles
  B.box('plain', 0.5, 0.18, 0.012, 0, 0, hz + 0.15, '#5d6b78');                      // backstop
  for (const s of [-1, 1]) {
    B.box('plain', 0.3, 0.06, 0.1, s * 0.45, 0, hz + 0.05, '#7a8590');               // dugouts
    B.box('plain', 0.32, 0.015, 0.12, s * 0.45, 0.06, hz + 0.05, pick(BRIGHT, v, 3));
    for (let k = 0; k < 3; k++) {                                                   // bleachers rising away from the diamond, with fans
      B.box('plain', 0.3, 0.03 + k * 0.03, 0.05, s * 0.68, 0, hz + 0.08 + k * 0.05, '#bfc4ca');
      for (let j = 0; j < 3; j++) if (mix(v + k * 3 + j + (s > 0 ? 40 : 0)) % 3) seated(B, s * 0.68 - 0.1 + j * 0.1, hz + 0.08 + k * 0.05, v + k * 7 + j, 0.03 + k * 0.03);
    }
  }
  const team = pick(BRIGHT, v, 5);
  for (const [x, z] of [[0, hz - 0.31], [0.31, hz - 0.36], [-0.31, hz - 0.36], [0.12, hz - 0.58], [0, hz - 1.0], [0.45, hz - 0.85], [-0.45, hz - 0.85]]) {
    person(B, x, z, v + x * 77 + z * 13, 0.014, team);
  }
  person(B, 0.05, hz + 0.02, v + 3, 0.014, '#f4f4f4');                              // batter
}

// Racing circuit on 7x7 tiles (as big as the central park): a long main
// straight with big grandstands and the pit building, then a twisty lap with a
// hairpin, esses and a long back straight; kerbs on every corner, gravel traps,
// tyre walls, a paddock with team trucks, a lake in the infield, a footbridge,
// a big screen and race cars.
function circuit(B, b) {
  const v = b.v, asphalt = '#43474e', W = 0.34;
  const pts = [[-2.6, 2.35], [2.5, 2.35], [3.05, 2.0], [3.15, 1.2], [2.9, 0.5], [2.2, 0.3], [1.6, 0.6], [1.1, 1.2], [0.5, 1.25],
    [0.1, 0.8], [0.3, 0.1], [1.2, -0.4], [2.6, -0.6], [3.1, -1.2], [3.0, -2.4], [2.4, -3.0], [0.8, -3.05], [-0.2, -2.6], [-1.0, -3.0],
    [-2.4, -3.05], [-3.05, -2.5], [-3.1, -1.0], [-2.6, -0.5], [-2.0, -0.9], [-1.4, -0.5], [-1.8, 0.2], [-2.6, 0.5], [-3.1, 1.0], [-3.1, 1.9]];
  const n = pts.length, P = (i) => pts[((i % n) + n) % n];
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#79a957');
  // Gravel traps on the outside of the sharpest corners.
  for (let i = 0; i < n; i++) {
    const [ax, az] = P(i - 1), [bx, bz] = P(i), [cx, cz] = P(i + 1);
    const a1 = Math.atan2(bz - az, bx - ax), a2 = Math.atan2(cz - bz, cx - bx);
    let turn = a2 - a1; while (turn > Math.PI) turn -= 2 * Math.PI; while (turn < -Math.PI) turn += 2 * Math.PI;
    if (Math.abs(turn) < 0.9) continue;
    const ox = bx - (Math.cos(a1) - Math.cos(a2)) * 0.25, oz = bz - (Math.sin(a1) - Math.sin(a2)) * 0.25;
    const gx = Math.max(-3.2, Math.min(3.2, ox)), gz = Math.max(-3.2, Math.min(3.2, oz));
    B.cyl(0.32, 0.32, 0.012, gx, 0, gz, '#d9c79a', 14);
    for (let k = 0; k < 4; k++) B.cyl(0.03, 0.03, 0.045, gx + (k - 1.5) * 0.07, 0.012, gz + (gz > bz ? 0.3 : -0.3), '#222', 8); // tyre wall
  }
  for (let i = 0; i < n; i++) {
    const [x1, z1] = P(i), [x2, z2] = P(i + 1), len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(-(z2 - z1), x2 - x1);
    B.box('plain', len, 0.02, W, (x1 + x2) / 2, 0, (z1 + z2) / 2, asphalt, { rot });
    B.cyl(W / 2, W / 2, 0.02, x1, 0, z1, asphalt, 14);
    if (len > 2) continue;                                                        // no kerbs on the straights
    const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const t = 0.06 + k * 0.07;
      B.box('plain', 0.07, 0.026, 0.04, x1 + (x2 - x1) * t + s * nx * (W / 2 + 0.02), 0, z1 + (z2 - z1) * t + s * nz * (W / 2 + 0.02), k % 2 ? '#f4f4f4' : '#d9302a', { rot });
    }
  }
  for (let k = 0; k < 14; k++) B.box('plain', 0.16, 0.004, 0.014, -2.3 + k * 0.36, 0.022, 2.35, '#f4f4f4'); // centre dashes
  for (let k = 0; k < 7; k++) for (let r = 0; r < 2; r++) B.box('plain', 0.042, 0.005, 0.042, 0.6 + r * 0.042, 0.022, 2.2 + k * 0.048 + (r ? 0.024 : 0), '#222'); // chequered line
  for (const z of [2.12, 2.58]) B.box('plain', 0.035, 0.42, 0.035, 0.62, 0, z, '#5d6b78');   // start gantry
  B.box('plain', 0.06, 0.1, 0.5, 0.62, 0.4, 2.35, '#2b3440');
  for (const z of [2.22, 2.35, 2.48]) B.box('plain', 0.062, 0.035, 0.035, 0.62, 0.43, z, '#ff3b30');
  // Pit lane and pit building inside the main straight, race control on top.
  B.box('plain', 3.6, 0.016, 0.18, -0.6, 0, 2.0, '#5a5f66');
  B.box('wall', 2.7, 0.26, 0.36, -1.0, 0, 1.66, '#e8ecef', { cell: 0.18, floorH: 0.26 });
  B.box('plain', 2.74, 0.04, 0.4, -1.0, 0.26, 1.66, '#c22f2f');
  for (let k = 0; k < 10; k++) B.box('plain', 0.2, 0.16, 0.01, -2.2 + k * 0.265, 0, 1.845, '#2b3440');    // garages
  B.box('glass', 0.9, 0.18, 0.3, -1.0, 0.3, 1.66, '#bcd6ea', { cell: 0.15, floorH: 0.18 });
  B.box('plain', 0.94, 0.03, 0.34, -1.0, 0.48, 1.66, '#e8ecef');
  // Grandstands along the front straight, roofed.
  for (const [x, w] of [[-1.7, 2.6], [1.5, 2.6]]) {
    for (let k = 0; k < 6; k++) B.box('plain', w, 0.06 + k * 0.06, 0.07, x, 0, 2.72 + k * 0.07, k % 2 ? '#cfd3d8' : '#bfc4ca');
    for (let k = 0; k < 40; k++) B.box('plain', 0.03, 0.03, 0.03, x - w / 2 + 0.06 + (k % 20) * (w - 0.12) / 19, 0.07 + ((k * 7) % 6) * 0.06, 2.72 + ((k * 7) % 6) * 0.07, pick(BRIGHT, v + k, 1));
    B.box('plain', w + 0.06, 0.03, 0.5, x, 0.55, 2.9, pick(['#c22f2f', '#2f6db5', '#2b3440'], v, 2));
    for (const s of [-1, 0, 1]) B.box('plain', 0.03, 0.55, 0.03, x + s * w / 2, 0, 3.12, '#9aa3ab');
  }
  // Grandstand at the hairpin and a big screen at turn one.
  for (let k = 0; k < 4; k++) B.box('plain', 0.9, 0.05 + k * 0.05, 0.06, -2.4, 0, -3.25 + k * 0.06, k % 2 ? '#cfd3d8' : '#bfc4ca');
  B.box('plain', 0.03, 0.5, 0.03, 3.35, 0, 1.6, '#5d6b78');
  B.box('plain', 0.03, 0.26, 0.5, 3.35, 0.45, 1.6, '#1b2128');
  B.box('plain', 0.032, 0.2, 0.42, 3.35, 0.48, 1.6, '#3a78c2');
  // Footbridge over the straight with an advert.
  for (const z of [2.05, 2.68]) B.box('plain', 0.08, 0.34, 0.08, 1.9, 0, z, '#9aa3ab');
  B.box('plain', 0.14, 0.04, 0.7, 1.9, 0.34, 2.36, '#d8d4cc');
  B.box('plain', 0.02, 0.09, 0.66, 1.83, 0.38, 2.36, pick(['#f2c43d', '#d9302a', '#2e8b57'], v, 4));
  // Paddock: team trucks and motorhomes in the infield.
  for (let k = 0; k < 5; k++) {
    const x = -2.3 + k * 0.42, c = pick(['#d9302a', '#2f6db5', '#f2c43d', '#2e8b57', '#f08a3c', '#f4f4f4'], v + k, 6);
    truck(B, x, 0.9, Math.PI, c);
  }
  // Lake in the infield with trees.
  for (const [x, z, r] of [[0.7, -1.7, 0.55], [1.3, -1.5, 0.4], [0.2, -1.4, 0.35]]) { B.cyl(r + 0.06, r + 0.06, 0.02, x, 0, z, '#cbb98c', 18); B.cyl(r, r, 0.025, x, 0, z, '#3f8fb9', 18); }
  for (const [x, z] of [[-0.6, -1.6], [-0.4, -2.1], [1.9, -2.2], [2.3, -1.5], [-1.1, -1.3], [0.9, -0.95], [2.0, 1.35], [2.5, 1.0], [-0.4, 0.3], [-2.6, -1.6], [-2.4, -2.2], [-2.0, -1.8]]) {
    B.cyl(0.025, 0.03, 0.16, x, 0, z, '#7a5634', 5);
    B.sphere(0.16, x, 0.28, z, '#5a9a44');
  }
  // Race cars around the lap.
  const cars = ['#d9302a', '#2f6db5', '#f2c43d', '#2e8b57', '#f08a3c', '#f4f4f4', '#9b6fd1', '#1b2128'];
  for (let k = 0; k < 10; k++) {
    const i = [0, 0, 2, 5, 9, 11, 13, 16, 19, 23][k], [x1, z1] = P(i), [x2, z2] = P(i + 1), t = [0.25, 0.4, 0.5, 0.5, 0.5, 0.4, 0.5, 0.5, 0.45, 0.5][k];
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, rot = Math.atan2(-(z2 - z1), x2 - x1);
    raceCar(B, x, z, rot + Math.PI / 2, cars[(k + v) % cars.length], 0.026);
  }
}

// Kart track on 7x3 tiles: a winding track (main straight along the front,
// a hairpin and a chicane at the back), kerbs, pits, grandstands, a start
// gantry and karts.
function karttrack(B, b) {
  const v = b.v, asphalt = '#4a4e55', W = 0.28;
  const pts = [[-2.6, 0.95], [2.6, 0.95], [3.1, 0.75], [3.25, 0.2], [3.15, -0.6], [2.7, -1.05], [1.6, -1.1], [1.15, -0.7],
    [0.55, -0.7], [0.1, -1.1], [-1.5, -1.1], [-2.3, -1.05], [-2.85, -0.7], [-2.6, -0.3], [-2.0, -0.05], [-2.4, 0.3], [-3.05, 0.5], [-3.05, 0.8]];
  const seg = (i) => [pts[i], pts[(i + 1) % pts.length]];
  for (let i = 0; i < pts.length; i++) {
    const [[x1, z1], [x2, z2]] = seg(i), len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(-(z2 - z1), x2 - x1);
    B.box('plain', len, 0.02, W, (x1 + x2) / 2, 0, (z1 + z2) / 2, asphalt, { rot });
    B.cyl(W / 2, W / 2, 0.02, x1, 0, z1, asphalt, 12);                             // rounds off the joint
    // Red and white kerbs on both edges of each corner.
    const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const t = k / 3 + 0.08, cx = x1 + (x2 - x1) * t * 0.35 + s * nx * (W / 2 + 0.02), cz = z1 + (z2 - z1) * t * 0.35 + s * nz * (W / 2 + 0.02);
      B.box('plain', 0.06, 0.024, 0.035, cx, 0, cz, k % 2 ? '#f4f4f4' : '#d9302a', { rot });
    }
  }
  for (let k = 0; k < 12; k++) B.box('plain', 0.14, 0.004, 0.012, -2.2 + k * 0.4, 0.022, 0.95, '#f4f4f4'); // centre dashes
  for (let k = 0; k < 6; k++) for (let r = 0; r < 2; r++) B.box('plain', 0.035, 0.005, 0.035, -0.02 + r * 0.035, 0.022, 0.84 + k * 0.045 + (r ? 0.022 : 0), '#222'); // chequered line
  // Start gantry.
  for (const z of [0.78, 1.12]) B.box('plain', 0.03, 0.34, 0.03, 0, 0, z, '#5d6b78');
  B.box('plain', 0.05, 0.08, 0.38, 0, 0.32, 0.95, '#2b3440');
  for (const z of [0.86, 0.95, 1.04]) B.box('plain', 0.052, 0.03, 0.03, 0, 0.35, z, '#ff3b30');
  // Pit lane and pit building inside the main straight.
  B.box('plain', 3.0, 0.016, 0.16, 0, 0, 0.66, '#5a5f66');
  B.box('wall', 2.4, 0.22, 0.32, 0, 0, 0.38, '#e8ecef', { cell: 0.16, floorH: 0.22 });
  B.box('plain', 2.44, 0.04, 0.36, 0, 0.22, 0.38, '#3a78c2');
  for (let k = 0; k < 8; k++) B.box('plain', 0.22, 0.14, 0.01, -1.05 + k * 0.3, 0, 0.545, '#2b3440');   // garage doors
  B.box('wall', 0.4, 0.3, 0.3, 0, 0.26, 0.38, '#e8ecef', { cell: 0.13, floorH: 0.15 });                  // race control
  B.box('glass', 0.42, 0.1, 0.32, 0, 0.56, 0.38, '#bcd6ea', { cell: 0.1, floorH: 0.1 });
  // Grandstands along the front.
  for (const [x, w] of [[-1.5, 1.6], [1.5, 1.6]]) {
    for (let k = 0; k < 4; k++) B.box('plain', w, 0.06 + k * 0.06, 0.06, x, 0, 1.2 + k * 0.06, k % 2 ? '#cfd3d8' : '#bfc4ca');
    for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++)                       // seated fans on every step, like the stadiums
      if (mix(v + k * 3 + r * 71 + (x > 0 ? 7 : 0)) % 3) seated(B, x - w / 2 + 0.08 + k * (w - 0.16) / 13, 1.2 + r * 0.06, v + k * 5 + r, 0.06 + r * 0.06);
    B.box('plain', w + 0.06, 0.025, 0.3, x, 0.4, 1.3, pick(['#d9302a', '#3a78c2', '#2b3440'], v, 2));
    for (const s of [-1, 1]) B.box('plain', 0.025, 0.4, 0.025, x + s * w / 2, 0, 1.42, '#9aa3ab');
  }
  // Karts along the track: a low frame, four wheels and a driver in a helmet.
  const karts = ['#d9302a', '#2f6db5', '#f2c43d', '#2e8b57', '#f08a3c', '#f4f4f4', '#9b6fd1'];
  for (let k = 0; k < 8; k++) {
    const [[x1, z1], [x2, z2]] = seg([0, 0, 0, 3, 6, 10, 14, 16][k]), t = [0.2, 0.45, 0.7, 0.5, 0.4, 0.6, 0.5, 0.5][k];
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, rot = Math.atan2(-(z2 - z1), x2 - x1);
    kart(B, x, z, rot + Math.PI / 2, karts[(k + v) % karts.length], karts[(k + v + 3) % karts.length], 0.012);
  }
  // Infield trees and a tyre wall at the hairpin.
  for (const [x, z] of [[-0.8, -0.35], [1.9, -0.45], [2.6, 0.25], [-1.3, 0.0]]) { B.cyl(0.02, 0.025, 0.14, x, 0, z, '#7a5634', 5); B.sphere(0.12, x, 0.24, z, '#5f9a3a'); }
  for (let k = 0; k < 6; k++) B.cyl(0.035, 0.035, 0.05, -3.25, 0.02, -0.3 + k * 0.08, '#222', 8);
}

// Club on 3x3 tiles: a clubhouse, a pool with loungers, a kids' pool, two
// tennis courts, a five-a-side court, palms and a gate.
function club(B, b) {
  const v = b.v, deck = '#ece4d2';
  const palm = (x, z, h = 0.42) => {
    B.beam(x, 0, z, x + 0.04, h, z + 0.02, 0.02, '#8a6a48');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.beam(x + 0.04, h, z + 0.02, x + 0.04 + Math.cos(a) * 0.16, h - 0.06, z + 0.02 + Math.sin(a) * 0.16, 0.016, '#4f9a3e'); }
  };
  // Clubhouse along the back.
  B.box('wall', 2.2, 0.5, 0.5, -0.2, 0, -1.1, '#f2ede2', { cell: 0.2, floorH: 0.25 });
  B.gable(2.3, 0.22, 0.6, -0.2, 0.5, -1.1, pick(['#a8452f', '#5d7a4a', '#4f6b8a'], v));
  B.box('plain', 1.2, 0.03, 0.24, -0.2, 0.25, -0.75, '#f2ede2');                    // terrace roof
  for (const x of [-0.75, -0.2, 0.35]) B.box('plain', 0.03, 0.25, 0.03, x, 0, -0.65, '#c9bfa8');
  // Pool deck, main pool and kids' pool.
  B.box('plain', 1.5, 0.014, 1.1, -0.65, 0, -0.05, deck);
  B.box('plain', 1.1, 0.03, 0.55, -0.7, 0, -0.15, '#d6d0c2');
  B.box('plain', 1.0, 0.035, 0.45, -0.7, 0, -0.15, '#4fb6e0');
  for (let k = 0; k < 4; k++) B.box('plain', 0.95, 0.004, 0.012, -0.7, 0.036, -0.32 + k * 0.11, '#8fd3ee');   // lane lines
  B.box('plain', 0.05, 0.06, 0.1, -1.18, 0.03, -0.15, '#f4f4f4');                     // diving block
  B.cyl(0.18, 0.2, 0.03, -0.1, 0, 0.3, '#d6d0c2', 14);
  B.cyl(0.15, 0.15, 0.035, -0.1, 0, 0.3, '#7fc6e6', 14);
  for (let i = 0; i < 5; i++) {                                                        // loungers and umbrellas
    const x = -1.3 + i * 0.22, z = 0.32;
    B.box('plain', 0.08, 0.025, 0.16, x, 0.02, z, '#f6f1e6');
    if (i % 2 === 0) { B.cyl(0.006, 0.006, 0.2, x + 0.08, 0, z, '#888', 4); B.pyramid(0.12, 0.05, x + 0.08, 0.2, z, pick(BRIGHT, v + i, 4), 8); }
  }
  // Two tennis courts on the right.
  for (const z of [-0.55, 0.1]) {
    B.box('plain', 1.0, 0.016, 0.56, 0.9, 0, z, '#c9673f');
    B.box('plain', 0.84, 0.004, 0.012, 0.9, 0.017, z - 0.22, '#f4f4f4');
    B.box('plain', 0.84, 0.004, 0.012, 0.9, 0.017, z + 0.22, '#f4f4f4');
    B.box('plain', 0.012, 0.004, 0.44, 0.48, 0.017, z, '#f4f4f4');
    B.box('plain', 0.012, 0.004, 0.44, 1.32, 0.017, z, '#f4f4f4');
    B.box('plain', 0.012, 0.06, 0.5, 0.9, 0.016, z, '#f4f4f4');                       // net
    for (const s of [-1, 1]) B.box('plain', 1.0, 0.12, 0.008, 0.9, 0, z + s * 0.28, '#3f6b4a'); // fence
  }
  // Five-a-side court at the front right.
  B.box('plain', 0.9, 0.016, 0.5, 0.85, 0, 0.85, '#3f8f5a');
  B.box('plain', 0.012, 0.004, 0.46, 0.85, 0.017, 0.85, '#f4f4f4');
  for (const s of [-1, 1]) { B.box('plain', 0.012, 0.06, 0.14, 0.85 + s * 0.43, 0.016, 0.85, '#f4f4f4'); }
  // Gate, kiosk and palms.
  for (const s of [-1, 1]) { B.box('plain', 0.08, 0.36, 0.08, -0.4 + s * 0.2, 0, 1.4, '#f2ede2'); }
  B.box('plain', 0.5, 0.1, 0.04, -0.4, 0.3, 1.4, pick(['#2f6db5', '#2e8b57', '#d9302a'], v, 5));
  B.box('plain', 0.2, 0.15, 0.15, -1.1, 0, 1.05, '#f6f1e6');
  B.pyramid(0.15, 0.1, -1.1, 0.15, 1.05, pick(BRIGHT, v, 6));
  for (const [x, z] of [[-1.35, -0.6], [-1.35, 0.7], [0.2, 0.75], [0.2, -0.55], [-0.4, 0.95]]) palm(x, z);
}

// Shared helpers for the two big parks: a seeded random, distance to a path,
// and a mixed broadleaf / pine tree.
function parkRnd(v) {
  return (k, s = 0) => ((Math.imul(v ^ Math.imul(k + 1, 2654435761), 40503 + s * 2) >>> 8) % 1000) / 1000;
}
function distToPath(px, pz, path) {
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const [x1, z1] = path[i], [x2, z2] = path[i + 1], dx = x2 - x1, dz = z2 - z1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(px - x1 - dx * t, pz - z1 - dz * t));
  }
  return best;
}
function drawPath(B, path, w, color, y = 0) {
  for (let i = 0; i + 1 < path.length; i++) {
    const [x1, z1] = path[i], [x2, z2] = path[i + 1];
    B.box('plain', Math.hypot(x2 - x1, z2 - z1) + w * 0.6, 0.014, w, (x1 + x2) / 2, y, (z1 + z2) / 2, color, { rot: Math.atan2(-(z2 - z1), x2 - x1) });
  }
}
function parkTree(B, x, z, r, s, pine) {
  if (pine) {
    B.cyl(0.02 * s, 0.025 * s, 0.12 * s, x, 0, z, '#6e4c2e', 5);
    B.pyramid(0.17 * s, 0.42 * s, x, 0.08 * s, z, r < 0.5 ? '#2f6b3a' : '#3b7a44', 7);
  } else {
    B.cyl(0.02 * s, 0.026 * s, 0.16 * s, x, 0, z, '#7a5634', 5);
    const c = ['#4f8f3e', '#5a9a44', '#447f37', '#679f45', '#3f7a3a'][(r * 5) | 0];
    B.sphere(0.17 * s, x, 0.26 * s, z, c);
  }
}
// Fills the park with trees on a jittered grid wherever `free(x, z)` allows.
function plantWoods(B, rnd, free, step, pineShare, half = 3.35) {
  let i = 0;
  for (let gz = -half; gz <= half; gz += step) for (let gx = -half; gx <= half; gx += step) {
    i++;
    const x = gx + (rnd(i, 1) - 0.5) * step * 0.8, z = gz + (rnd(i, 2) - 0.5) * step * 0.8;
    const s = 0.85 + rnd(i, 4) * 0.55, edge = Math.min(half, 3.5 - 0.17 * s);      // the whole crown inside the lot
    if (Math.abs(x) > edge || Math.abs(z) > edge || !free(x, z)) continue;
    parkTree(B, x, z, rnd(i, 3), s, rnd(i, 5) < pineShare);
  }
}

// Forest park on 7x7 tiles (as big as the central park): dense mixed woods
// crossed by winding paths that meet at a meadow with a picnic area, a
// wooden pavilion and an observation tower.
function forestpark(B, b) {
  const rnd = parkRnd(b.v), dirt = '#cdb88e';
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#5e8f45');                                // woodland floor
  B.cyl(1.45, 1.5, 0.014, 0.1, 0, 0.1, '#8fc261', 28);                           // meadow
  const paths = [
    [[0, 3.44], [0, 3.1], [0.35, 2.7], [-0.25, 2.0], [0.05, 1.45]],            // entrances run straight in and stop at the edge
    [[0, -3.44], [0, -3.1], [-0.45, -2.6], [0.3, -1.9], [0.1, -1.3]],
    [[3.44, 0], [3.1, 0], [2.7, 0.45], [2.1, -0.2], [1.5, 0.05]],
    [[-3.44, 0], [-3.1, 0], [-2.6, -0.4], [-1.9, 0.35], [-1.35, 0.1]],
    [[-2.6, -0.4], [-2.4, -1.6], [-1.6, -2.5], [-0.45, -2.6]],                  // a loop through the woods
    [[2.7, 0.45], [2.5, 1.7], [1.5, 2.5], [0.35, 2.7]],
  ];
  for (const p of paths) drawPath(B, p, 0.2, dirt, 0.004);
  B.cyl(0.45, 0.45, 0.016, 0.1, 0, 0.1, dirt, 16);
  // Meadow: pavilion, picnic tables, a tower to look over the trees.
  B.cyl(0.32, 0.34, 0.04, -0.6, 0, -0.5, '#d8cfbe', 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.cyl(0.018, 0.018, 0.3, -0.6 + Math.cos(a) * 0.27, 0.04, -0.5 + Math.sin(a) * 0.27, '#8a6a48', 5); }
  B.pyramid(0.4, 0.2, -0.6, 0.34, -0.5, '#7a4a32', 8);
  for (const [x, z] of [[0.7, -0.6], [0.9, 0.0], [0.65, 0.65], [-0.5, 0.75]]) {
    B.box('plain', 0.22, 0.012, 0.12, x, 0.07, z, '#9b7b5a');
    for (const s of [-1, 1]) B.box('plain', 0.22, 0.012, 0.04, x, 0.04, z + s * 0.11, '#8a6a48');
    B.box('plain', 0.03, 0.07, 0.03, x, 0, z, '#7a5a40');
  }
  const tx = -2.0, tz = 1.9;                                                      // observation tower
  for (const dx of [-0.12, 0.12]) for (const dz of [-0.12, 0.12]) B.beam(tx + dx * 1.5, 0, tz + dz * 1.5, tx + dx, 1.0, tz + dz, 0.025, '#8a6a48');
  for (const y of [0.33, 0.66]) B.box('plain', 0.3, 0.02, 0.3, tx, y, tz, '#9b7b5a');
  B.box('plain', 0.34, 0.03, 0.34, tx, 1.0, tz, '#9b7b5a');
  for (const [dx, dz, w, d] of [[0, 0.16, 0.34, 0.02], [0, -0.16, 0.34, 0.02], [0.16, 0, 0.02, 0.34], [-0.16, 0, 0.02, 0.34]]) B.box('plain', w, 0.08, d, tx + dx, 1.03, tz + dz, '#8a6a48');
  B.pyramid(0.28, 0.16, tx, 1.12, tz, '#7a4a32', 4);
  B.box('plain', 0.18, 0.1, 0.012, 0.4, 0, 3.3, '#7a5a40');                      // entrance sign
  B.box('plain', 0.2, 0.05, 0.015, 0.4, 0.1, 3.3, '#3f6b4a');
  const free = (x, z) => Math.hypot(x - 0.1, z - 0.1) > 1.55 && paths.every((p) => distToPath(x, z, p) > 0.22) &&
    Math.hypot(x - tx, z - tz) > 0.35;
  plantWoods(B, rnd, free, 0.36, 0.3);
  for (let i = 0; i < 5; i++) {                                                   // a few trees out on the meadow
    const a = rnd(i, 7) * Math.PI * 2, r = 0.9 + rnd(i, 8) * 0.4, x = 0.1 + Math.cos(a) * r, z = 0.1 + Math.sin(a) * r;
    if (Math.hypot(x + 0.6, z + 0.5) > 0.5 && distToPath(x, z, [[0.1, 0.1], [0.05, 1.45]]) > 0.2) parkTree(B, x, z, rnd(i, 9), 1.3, false);
  }
}

// Botanical garden on 7x7 tiles: a Victorian glass palm house with a dome, rows
// of greenhouses, formal flower beds, a rose garden, a Japanese garden round the
// lily pond (arched red bridge, torii, pagoda, tea house, pines, cherry trees,
// lanterns), a grass maze, a giant tree, a cactus garden, benches, paths and trees.
function botanicgarden(B, b) {
  const v = b.v, rnd = parkRnd(v), path = '#e4d6b0';
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#74a852');
  drawPath(B, [[0, 3.41], [0, -0.6]], 0.3, path, 0.004);                           // main avenue, to the lot edge
  drawPath(B, [[-3.3, 0.9], [3.3, 0.9]], 0.24, path, 0.004);
  B.cyl(0.55, 0.55, 0.014, 0, 0, 0.9, path, 20);
  B.cyl(0.25, 0.28, 0.08, 0, 0, 0.9, '#bdb5a6', 14);                                // fountain
  B.cyl(0.22, 0.22, 0.02, 0, 0.07, 0.9, '#5aa6d6', 14);
  B.cyl(0.03, 0.04, 0.22, 0, 0.08, 0.9, '#cfc8ba', 6);
  // Palm house at the back: a long glass hall with a central dome.
  B.box('plain', 3.4, 0.06, 1.1, 0, 0, -2.3, '#cfc8ba');
  B.box('glass', 3.2, 0.42, 0.9, 0, 0.06, -2.3, '#cfe6ee', { cell: 0.2, floorH: 0.21 });
  B.beam(-1.6, 0.48, -2.3, 1.6, 0.48, -2.3, 0.44, '#d9eef4', 10);                     // barrel roof
  B.cyl(0.6, 0.6, 0.42, 0, 0.06, -2.3, '#cfe6ee', 20, 'glass');
  B.sphere(0.62, 0, 0.62, -2.3, '#d9eef4');
  B.cyl(0.02, 0.02, 0.2, 0, 1.2, -2.3, '#5d6b78', 6);
  for (let k = 0; k < 9; k++) B.box('plain', 0.015, 0.5, 0.92, -1.6 + k * 0.4, 0.06, -2.3, '#f4f4f4'); // white ribs
  // Greenhouse rows at the back corners.
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = s * 2.75, z = -3.0 + k * 0.42;
    B.box('glass', 0.9, 0.18, 0.3, x, 0, z, '#d9eef4', { cell: 0.15, floorH: 0.18 });
    B.gable(0.92, 0.1, 0.32, x, 0.18, z, '#e8f4f8');
  }
  // Formal flower beds either side of the avenue.
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const x = s * (0.65 + c * 0.6), z = 1.65 + r * 0.55;
    B.box('plain', 0.45, 0.03, 0.35, x, 0, z, '#5f8f3e');
    for (let i = 0; i < 6; i++) B.box('plain', 0.05, 0.05, 0.25, x - 0.18 + i * 0.07, 0.02, z, pick(BLOOMS, v + r * 7 + c * 3 + (s > 0 ? 11 : 0), i % 2));
  }
  // Rose garden (right middle).
  const rx = 2.1, rz = -0.2;
  B.cyl(0.85, 0.85, 0.012, rx, 0, rz, path, 24);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; flowerBed(B, rx + Math.cos(a) * 0.55, rz + Math.sin(a) * 0.55, 0.17, v + i); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.box('plain', 0.025, 0.3, 0.025, rx + Math.cos(a) * 0.2, 0, rz + Math.sin(a) * 0.2, '#f4f4f4'); }
  B.cyl(0.25, 0.25, 0.02, rx, 0.3, rz, '#f4f4f4', 6);                                  // pergola
  B.pyramid(0.24, 0.12, rx, 0.32, rz, '#c9576b', 6);
  // Lily pond with a Japanese garden (left middle): red bridge, stone lantern, maples.
  const px = -2.0, pz = -0.3;
  for (const [x, z, r] of [[px, pz, 0.6], [px + 0.5, pz + 0.3, 0.4], [px - 0.4, pz + 0.35, 0.35]]) { B.cyl(r + 0.06, r + 0.06, 0.02, x, 0, z, '#bdb5a6', 18); B.cyl(r, r, 0.026, x, 0, z, '#3f8fb9', 18); }
  for (let k = 0; k < 9; k++) B.cyl(0.05, 0.05, 0.006, px - 0.4 + rnd(k, 1) * 0.9, 0.026, pz - 0.3 + rnd(k, 2) * 0.8, '#5aa04a', 8);
  {                                                                               // arched red bridge over the pond
    const A = [px - 0.15, pz - 0.75], C = [px + 0.3, pz + 0.55], L = Math.hypot(C[0] - A[0], C[1] - A[1]), ux = (C[0] - A[0]) / L, uz = (C[1] - A[1]) / L;
    const P = (t, o) => [A[0] + (C[0] - A[0]) * t - uz * o, 0.03 + Math.sin(t * Math.PI) * 0.16, A[1] + (C[1] - A[1]) * t + ux * o];
    for (let i = 0; i < 10; i++) {
      const t1 = i / 10, t2 = (i + 1) / 10;
      B.beam(...P(t1, 0), ...P(t2, 0), 0.05, '#b33a2c', 4);
      for (const o of [-0.06, 0.06]) {
        const [x, y, z] = P(t1, o), [x2, y2, z2] = P(t2, o);
        B.beam(x, y + 0.07, z, x2, y2 + 0.07, z2, 0.008, '#d9453a', 4);
        if (i % 2 === 0) B.beam(x, y, z, x, y + 0.07, z, 0.007, '#d9453a', 4);
      }
    }
  }
  const torii = (x, z, r) => {                                                     // torii gate at the way in
    for (const s of [-1, 1]) B.cyl(0.018, 0.022, 0.32, x + Math.cos(r) * s * 0.14, 0, z - Math.sin(r) * s * 0.14, '#c0392b', 8);
    B.box('plain', 0.42, 0.035, 0.05, x, 0.32, z, '#1b1b1b', { rot: r });
    B.box('plain', 0.34, 0.025, 0.035, x, 0.25, z, '#c0392b', { rot: r });
  };
  torii(px - 0.22, pz - 0.94, Math.atan2(0.45, 1.3));
  const lantern = (x, z) => {
    B.box('plain', 0.05, 0.08, 0.05, x, 0, z, '#a9a59c');
    B.box('plain', 0.08, 0.05, 0.08, x, 0.08, z, '#c9c4b8');
    B.box('plain', 0.03, 0.03, 0.03, x, 0.09, z, '#ffe8a0');
    B.pyramid(0.09, 0.05, x, 0.13, z, '#8d8a83', 4);
  };
  for (const [x, z] of [[px - 0.85, pz - 0.55], [px + 0.95, pz + 0.65], [px - 0.75, pz + 0.85]]) lantern(x, z);
  for (let k = 0; k < 6; k++) B.cyl(0.035, 0.04, 0.012, px - 1.0 + k * 0.09, 0, pz + 0.55 + Math.sin(k) * 0.05, '#a9a59c', 7); // stepping stones
  // Five-storey pagoda, tea house with an engawa, cloud-pruned pines and cherry trees.
  const pgx = -3.0, pgz = -1.3;
  B.box('plain', 0.34, 0.03, 0.34, pgx, 0, pgz, '#a9a59c');
  for (let f = 0; f < 5; f++) {
    const w = 0.22 - f * 0.025, y = 0.03 + f * 0.14;
    B.box('plain', w, 0.1, w, pgx, y, pgz, '#8a3a2a');
    B.pyramid(w * 0.95 + 0.06, 0.05, pgx, y + 0.1, pgz, '#3a3f45', 4);
  }
  B.cyl(0.008, 0.01, 0.16, pgx, 0.03 + 5 * 0.14, pgz, '#c9a44a', 4);
  const thx = -3.05, thz = 0.42;
  B.box('plain', 0.46, 0.04, 0.34, thx, 0, thz, '#8a6a48');                        // engawa deck
  B.box('plain', 0.36, 0.14, 0.24, thx, 0.04, thz, '#efe6d2');
  for (let k = 0; k < 4; k++) B.box('plain', 0.012, 0.14, 0.245, thx - 0.135 + k * 0.09, 0.04, thz, '#5d4532');
  B.gable(0.5, 0.12, 0.38, thx, 0.18, thz, '#3a3f45');
  const pine = (x, z, h) => {
    B.beam(x, 0, z, x + 0.05, h, z - 0.03, 0.025, '#5d4532', 5);
    for (const [dx, dy, dz, r] of [[0.1, 0.65, 0.02, 0.13], [-0.08, 0.8, -0.04, 0.11], [0.05, 1.0, -0.03, 0.12]]) {
      B.beam(x + 0.04, h * dy, z - 0.02, x + dx, h * dy + 0.02, z + dz, 0.01, '#5d4532', 4);
      B.cyl(r, r * 0.8, 0.05, x + dx, h * dy, z + dz, '#2f5d3a', 9);
    }
  };
  for (const [x, z, h] of [[-1.2, -1.3, 0.32], [-3.25, -0.6, 0.28], [-1.0, 0.55, 0.26]]) pine(x, z, h);
  for (const [x, z] of [[-2.55, -1.25], [-2.6, 0.6]]) {                            // cherry trees in blossom
    B.cyl(0.02, 0.028, 0.16, x, 0, z, '#5d4532', 5);
    B.sphere(0.15, x, 0.27, z, '#f2b6c9');
    B.sphere(0.1, x + 0.09, 0.22, z + 0.05, '#f7cad8');
    for (let k = 0; k < 5; k++) B.cyl(0.018, 0.018, 0.004, x + Math.cos(k * 1.3) * 0.2, 0.01, z + Math.sin(k * 1.3) * 0.2, '#f2b6c9', 5);
  }
  for (const [x, z] of [[px - 0.9, pz + 0.2], [px + 0.9, pz - 0.45]]) { B.cyl(0.02, 0.025, 0.14, x, 0, z, '#6b4428', 5); B.sphere(0.16, x, 0.25, z, '#c9473a'); } // maples
  // Grass maze, front right.
  hedgeMaze(B, 2.45, 2.3, 8, 0.19, v, '#4e9a3e');
  // The giant tree, back right, with a ring of benches.
  const gx = 2.85, gz = -1.3;
  B.cyl(0.3, 0.3, 0.012, gx, 0, gz, path, 18);
  for (let k = 0; k < 5; k++) { const a = k * 1.256; B.beam(gx, 0.08, gz, gx + Math.cos(a) * 0.24, 0, gz + Math.sin(a) * 0.24, 0.04, '#5d4532', 5); } // roots
  B.cyl(0.11, 0.17, 1.15, gx, 0, gz, '#5d4532', 9);
  for (const [dx, dz, y] of [[0.25, 0.1, 0.9], [-0.22, 0.12, 1.0], [0.05, -0.25, 1.05]]) B.beam(gx, y - 0.25, gz, gx + dx, y, gz + dz, 0.05, '#5d4532', 6);
  for (const [dx, dy, dz, r] of [[0, 1.45, 0, 0.5], [0.32, 1.25, 0.12, 0.36], [-0.3, 1.3, 0.15, 0.36], [0.05, 1.3, -0.32, 0.36], [0.1, 1.72, 0.05, 0.3]]) B.sphere(r, gx + dx, dy, gz + dz, dx > 0 ? '#3f7f34' : '#4c8f3c');
  // Benches by the avenue, the cross path, the pond and the giant tree.
  for (const [x, z, r] of [[-0.24, 2.2, Math.PI / 2], [0.24, 2.2, -Math.PI / 2], [-0.24, 2.9, Math.PI / 2], [0.24, 2.9, -Math.PI / 2],
    [-1.0, 1.1, Math.PI], [1.0, 1.1, Math.PI], [-1.0, 0.7, 0], [1.0, 0.7, 0], [-1.45, 0.62, Math.PI], [gx - 0.38, gz, -Math.PI / 2], [gx, gz + 0.38, Math.PI]]) bench(B, x, z, r);
  // Cactus garden (front left corner).
  B.box('plain', 1.2, 0.012, 1.0, -2.6, 0, 2.7, '#e3cf9c');
  for (let k = 0; k < 9; k++) {
    const x = -3.05 + rnd(k, 5) * 0.95, z = 2.3 + rnd(k, 6) * 0.8, h = 0.12 + rnd(k, 7) * 0.2;
    B.cyl(0.03, 0.035, h, x, 0, z, '#4f8a4a', 6);
    if (k % 2) B.beam(x, h * 0.55, z, x + 0.06, h * 0.75, z, 0.018, '#4f8a4a', 6);
  }
  for (let k = 0; k < 4; k++) B.sphere(0.05, -2.2 + k * 0.12, 0.03, 3.05, '#5e8f50');
  // Entrance gate and ticket kiosk.
  for (const s of [-1, 1]) B.box('plain', 0.1, 0.4, 0.1, s * 0.3, 0, 3.35, '#f2ede2');
  B.box('plain', 0.72, 0.1, 0.06, 0, 0.32, 3.35, '#3f6b4a');
  B.box('plain', 0.25, 0.2, 0.2, 0.7, 0, 3.2, '#f2ede2');
  B.pyramid(0.2, 0.12, 0.7, 0.2, 3.2, '#3f6b4a', 4);
  // Specimen trees wherever there's room.
  const free = (x, z) => Math.abs(x) > 0.3 && Math.abs(z - 0.9) > 0.25 && !(Math.abs(x) < 1.8 && z < -1.6) &&
    !(Math.abs(x) > 2.2 && z < -1.7) && !(Math.abs(x) < 1.4 && z > 1.3) && Math.hypot(x - rx, z - rz) > 0.95 &&
    Math.hypot(x - px, z - pz) > 1.15 && !(x < -1.9 && z > 2.1) && Math.hypot(x, z - 0.9) > 0.65 && Math.abs(z - 0.9) > 0.2 &&
    !(x < -0.7 && z > -1.7 && z < 0.8) && !(x > 1.5 && z > 1.4) && Math.hypot(x - gx, z - gz) > 0.75;
  plantWoods(B, rnd, free, 0.55, 0.35);
}

// Lake park on 7x7 tiles: a natural, irregular lake with an island, reeds,
// boats and ducks, ringed by a running track with runners, an outdoor gym and
// benches, all inside thick woods.
function lakepark(B, b) {
  const rnd = parkRnd(b.v);
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#6a9d4c');
  const blobs = [[-1.25, -0.35, 1.0], [0.1, 0.0, 1.2], [1.35, -0.45, 0.85], [0.55, 0.85, 0.7], [-0.55, 0.75, 0.62], [-1.9, 0.35, 0.5]];
  const inLake = (x, z, m = 0) => blobs.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r + m);
  for (const [x, z, r] of blobs) B.cyl(r + 0.14, r + 0.16, 0.022, x, 0, z, '#cbb98c', 24);  // shore
  for (const [x, z, r] of blobs) B.cyl(r + 0.05, r + 0.05, 0.026, x, 0, z, '#3f8fb9', 24);  // shallows
  for (const [x, z, r] of blobs) B.cyl(r - 0.05, r - 0.05, 0.032, x, 0, z, '#2f7aa8', 24);  // deep water
  // The island, with a couple of trees.
  B.cyl(0.26, 0.3, 0.05, 0.25, 0, -0.1, '#7aa35a', 10);
  parkTree(B, 0.2, -0.15, 0.2, 1.1, false); parkTree(B, 0.36, 0.0, 0.7, 0.9, true);
  // Running track, following the shore at a distance.
  const cx = -0.05, cz = 0.1, track = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
    let t = 0.2;
    while (t < 3.2 && inLake(cx + ux * t, cz + uz * t, 0.35)) t += 0.05;
    track.push([cx + ux * Math.min(t + 0.25, 3.15), cz + uz * Math.min(t + 0.25, 3.15)]);
  }
  for (let k = 0; k < 2; k++) for (let i = 1; i < track.length - 1; i++)       // smooth the loop
    track[i] = [(track[i - 1][0] + track[i][0] * 2 + track[i + 1][0]) / 4, (track[i - 1][1] + track[i][1] * 2 + track[i + 1][1]) / 4];
  track[track.length - 1] = track[0];
  drawPath(B, track, 0.24, '#b5644a', 0.006);
  for (let i = 0; i < track.length - 1; i += 2) drawPath(B, [track[i], track[i + 1]], 0.015, '#f2ede2', 0.012);  // lane line
  const entry = [[0.3, 3.43], [0.2, 2.9]];                                        // the path stops at the lot edge
  drawPath(B, [entry[0], [0.25, 3.0], track.reduce((m, p) => (Math.hypot(p[0] - 0.3, p[1] - 3.3) < Math.hypot(m[0] - 0.3, m[1] - 3.3) ? p : m))], 0.22, '#cdb88e', 0.004);
  // Runners on the track.
  const shirts = ['#e2574c', '#3a78c2', '#f2c43d', '#3aa776', '#f08a3c', '#f4f4f4', '#9b6fd1'];
  for (let k = 0; k < 9; k++) {
    const [x, z] = track[(k * 9 + 3) % (track.length - 1)];
    const off = (k % 2 ? 0.05 : -0.05);
    person(B, x + off, z, b.v + k * 7, 0.012, shirts[k % shirts.length]);
  }
  // Outdoor gym in the front-left clearing.
  const gx = -2.55, gz = 2.55;
  B.box('plain', 0.9, 0.014, 0.75, gx, 0, gz, '#c98a5e');
  for (const dx of [-0.3, -0.05]) B.box('plain', 0.025, 0.32, 0.025, gx + dx, 0, gz - 0.2, '#5d6b78');    // pull-up bar
  B.box('plain', 0.27, 0.02, 0.02, gx - 0.175, 0.31, gz - 0.2, '#5d6b78');
  for (const s of [-1, 1]) {                                                      // parallel bars
    B.box('plain', 0.3, 0.018, 0.018, gx + 0.2, 0.18, gz - 0.2 + s * 0.06, '#5d6b78');
    for (const dx of [-0.12, 0.12]) B.box('plain', 0.018, 0.18, 0.018, gx + 0.2 + dx, 0, gz - 0.2 + s * 0.06, '#5d6b78');
  }
  B.box('plain', 0.28, 0.04, 0.08, gx - 0.15, 0.06, gz + 0.15, '#3f6b4a', { rot: 0.25 });                // sit-up bench
  B.box('plain', 0.03, 0.06, 0.03, gx - 0.27, 0, gz + 0.13, '#5d6b78');
  for (let k = 0; k < 3; k++) B.box('plain', 0.04, 0.1 + k * 0.05, 0.04, gx + 0.15 + k * 0.1, 0, gz + 0.2, '#5d6b78'); // step posts
  for (const [x, z] of [[gx + 0.05, gz - 0.05], [gx + 0.3, gz + 0.05]]) {         // two people training
    person(B, x, z, b.v + (x * 10 | 0), 0.014, shirts[(x * 10 | 0) & 3]);
  }
  // Jetty with rowing boats, ducks and reeds.
  B.box('plain', 0.14, 0.03, 0.55, 1.15, 0.03, 0.55, '#9b7b5a', { rot: -0.4 });
  for (const [x, z, r, c] of [[1.05, 0.05, 0.3, '#d9534a'], [0.75, -0.6, 1.2, '#f4f4f4'], [-1.4, -0.5, 2.0, '#3a78c2']]) {
    B.box('plain', 0.22, 0.04, 0.09, x, 0.03, z, c, { rot: r });
    B.box('plain', 0.18, 0.012, 0.06, x, 0.07, z, '#8a6a48', { rot: r });
  }
  for (let k = 0; k < 6; k++) {
    const [bx, bz, br] = blobs[k % blobs.length], a = rnd(k, 11) * 6.28, r = br * 0.5;
    B.box('plain', 0.04, 0.025, 0.025, bx + Math.cos(a) * r, 0.032, bz + Math.sin(a) * r, k % 3 ? '#f2f0e8' : '#7a6a4a');
  }
  for (let k = 0; k < 40; k++) {                                                  // reeds along the shore
    const [bx, bz, br] = blobs[k % blobs.length], a = rnd(k, 13) * 6.28;
    const x = bx + Math.cos(a) * (br + 0.1), z = bz + Math.sin(a) * (br + 0.1);
    if (inLake(x, z, -0.02)) continue;
    B.cyl(0.006, 0.01, 0.12 + rnd(k, 14) * 0.08, x, 0.02, z, k % 4 ? '#6f8f3a' : '#8a7a3a', 4);
  }
  // Benches and lamps along the track (on the lake side), a sign at the gate.
  for (let i = 3; i < track.length - 1; i += 6) {
    const [x, z] = track[i], dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz);
    const bx = x + (dx / l) * 0.2, bz = z + (dz / l) * 0.2;
    if (inLake(bx, bz, 0.12)) continue;
    B.box('plain', 0.18, 0.05, 0.06, bx, 0, bz, '#7a5a40', { rot: Math.atan2(dx, dz) });
    B.cyl(0.01, 0.014, 0.3, x - (dx / l) * 0.18, 0, z - (dz / l) * 0.18, '#3d4248', 6);
    B.sphere(0.03, x - (dx / l) * 0.18, 0.32, z - (dz / l) * 0.18, '#fff1b8');
  }
  B.box('plain', 0.2, 0.05, 0.015, 0.55, 0.1, 3.3, '#2f6db5');
  B.box('plain', 0.02, 0.1, 0.02, 0.55, 0, 3.3, '#5d6b78');
  // Thick woods everywhere else.
  const free = (x, z) => !inLake(x, z, 0.3) && distToPath(x, z, track) > 0.26 && distToPath(x, z, [[0.3, 3.5], [0.25, 3.0], [0.25, 2.2]]) > 0.2 &&
    !(Math.abs(x - gx) < 0.6 && Math.abs(z - gz) < 0.55);
  plantWoods(B, rnd, free, 0.36, 0.25);
}

// Mansion on 2x2 tiles (rare, in the suburbs): a two-storey main house with a
// columned portico and two wings, a circular drive with a fountain, a pool with
// a deck, a tennis court, hedges, trees and a gated entrance. Front: +z.
function mansion(B, b) {
  const v = b.v, wall = pick(['#f2ede2', '#e8dcc6', '#f4efe6', '#d9cbb0'], v), roof = pick(['#4d5866', '#6b4a3a', '#3f4a40', '#5c3b2e'], v, 2);
  B.box('plain', 2, 0.01, 2, 0, 0, 0, '#7cb257');                                 // lawn
  B.box('wall', 1.1, 0.5, 0.5, 0, 0, -0.45, wall, { cell: 0.18, floorH: 0.25 });
  B.pyramid(0.8, 0.28, 0, 0.5, -0.45, roof, 4);
  for (const s of [-1, 1]) {
    B.box('wall', 0.4, 0.34, 0.42, s * 0.72, 0, -0.42, wall, { cell: 0.18, floorH: 0.25 });
    B.gable(0.44, 0.16, 0.46, s * 0.72, 0.34, -0.42, roof);
  }
  for (let k = 0; k < 4; k++) B.cyl(0.02, 0.02, 0.42, -0.18 + k * 0.12, 0, -0.14, '#f8f6f0', 8); // portico
  B.box('plain', 0.46, 0.04, 0.16, 0, 0.42, -0.14, '#f8f6f0');
  gableRoof(B, { w: 0.48, d: 0.18, h: 0.12, ridge: 'z' }, 0, 0.46, -0.14, wall);
  for (const s of [-1, 1]) B.box('plain', 0.06, 0.08, 0.06, s * 0.4, 0.5, -0.62, '#8a6f62');   // chimneys
  // Circular drive and fountain.
  B.cyl(0.42, 0.42, 0.012, 0, 0, 0.35, '#d8cfbe', 24);
  B.cyl(0.24, 0.24, 0.016, 0, 0, 0.35, '#6faa4f', 20);
  B.cyl(0.1, 0.12, 0.05, 0, 0.016, 0.35, '#bdb5a6', 12);
  B.cyl(0.08, 0.08, 0.01, 0, 0.06, 0.35, '#5aa6d6', 12);
  B.box('plain', 0.22, 0.012, 0.3, 0, 0, 0.8, '#d8cfbe');
  car(B, -0.33, 0.35, pick(['#1b2128', '#f2f2ee', '#7a2e2e'], v, 3));   // car, on the drive ring
  // Pool behind the house, with a deck and loungers; tennis court on the side.
  B.box('plain', 0.9, 0.014, 0.42, -0.35, 0, -0.84, '#c9a77a');
  B.box('plain', 0.6, 0.02, 0.26, -0.45, 0, -0.84, '#e4e0d6');
  B.box('plain', 0.56, 0.024, 0.22, -0.45, 0, -0.84, '#4fc0e8');
  for (let k = 0; k < 2; k++) B.box('plain', 0.07, 0.025, 0.14, 0.0 + k * 0.1, 0.014, -0.84, '#f6f1e6');
  B.box('plain', 0.6, 0.014, 0.4, 0.65, 0, -0.83, '#4f8f6a');
  B.box('plain', 0.5, 0.003, 0.012, 0.65, 0.015, -0.83, '#f4f4f4');
  B.box('plain', 0.012, 0.05, 0.38, 0.65, 0.014, -0.83, '#f4f4f4');
  // Hedges, wall and gate, trees.
  for (const [x, z, w, d] of [[-0.6, 0.97, 0.75, 0.05], [0.6, 0.97, 0.75, 0.05], [-0.97, 0.3, 0.05, 1.3], [0.97, 0.3, 0.05, 1.3]]) B.box('plain', w, 0.1, d, x, 0, z, '#3f7a3a');
  for (const s of [-1, 1]) B.box('plain', 0.06, 0.18, 0.06, s * 0.14, 0, 0.97, '#cfc8ba');
  for (const [x, z] of [[-0.75, 0.15], [0.75, 0.15], [-0.75, 0.65], [0.75, 0.65], [0.45, 0], [-0.45, 0]]) {   // the last two flank the portico, clear of the wings
    B.cyl(0.02, 0.025, 0.14, x, 0, z, '#7a5634', 5);
    B.sphere(0.13, x, 0.24, z, '#4f8f3e');
  }
}

// Space helpers: a radio dish and a rocket (standing, or lying on display).
function dish(B, x, z, r, aim) {
  B.cyl(r * 0.25, r * 0.32, r * 0.5, x, 0, z, '#d8d6d0', 12);                       // pedestal
  for (const s of [-1, 1]) B.box('plain', r * 0.08, r * 0.55, r * 0.08, x + s * r * 0.2, r * 0.5, z, '#c9c6bf'); // yoke
  B.cyl(r, r * 0.18, r * 0.42, x, r * 0.85, z, '#f2f3f4', 24);                       // the dish, open to the sky
  B.cyl(r * 0.92, r * 0.92, 0.01, x, r * 1.26, z, '#c9ced4', 24);
  for (let k = 0; k < 3; k++) {                                                     // feed on a tripod
    const a = (k / 3) * Math.PI * 2 + aim;
    B.beam(x + Math.cos(a) * r * 0.85, r * 1.24, z + Math.sin(a) * r * 0.85, x, r * 1.9, z, r * 0.02, '#9aa3ab', 3);
  }
  B.cyl(r * 0.07, r * 0.07, r * 0.16, x, r * 1.86, z, '#5d6b78', 8);
}
function rocket(B, x, z, h, lying) {
  const r = h * 0.05;
  if (lying) {                                                                      // on display, on its side
    B.beam(x - h / 2, r + 0.05, z, x + h / 2, r + 0.05, z, r, '#f4f4f4', 12);
    B.beam(x + h / 2, r + 0.05, z, x + h / 2 + h * 0.12, r + 0.05, z, r * 0.4, '#d9302a', 12);
    return;
  }
  B.cyl(r, r, h * 0.62, x, 0, z, '#f4f4f4', 14);
  B.cyl(r * 1.01, r * 1.01, h * 0.04, x, h * 0.3, z, '#1b2128', 14);
  B.cyl(r * 0.85, r, h * 0.2, x, h * 0.62, z, '#f4f4f4', 14);
  B.cyl(r * 0.86, r * 0.86, h * 0.03, x, h * 0.74, z, '#d9302a', 14);
  B.pyramid(r * 0.85, h * 0.18, x, h * 0.82, z, '#f4f4f4', 14);
  for (const s of [-1, 1]) {                                                         // boosters
    B.cyl(r * 0.5, r * 0.55, h * 0.42, x + s * r * 1.5, 0, z, '#e8e4da', 10);
    B.pyramid(r * 0.5, h * 0.08, x + s * r * 1.5, h * 0.42, z, '#e8e4da', 10);
  }
}
// Space launch site on 7x3 tiles: the launch pad with a rocket, its service
// tower and lightning masts, fuel spheres, the vehicle assembly building and
// the crawlerway between them. Front (+z) on the street.
// Space launch site on 7x7 tiles: the main pad (above) at the back, and in front
// a second, smaller pad, a rocket on its transporter, a visitor centre with a
// rocket garden and a car park.
function launchsite(B, b) {
  const v = b.v, conc = '#cfcbc3';
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#9cb879');
  placed(B, 0, -2, 0, () => launchCore(B));
  const px = 2.0, pz = 1.9;                                                         // second pad
  B.cyl(0.75, 0.82, 0.06, px, 0, pz, conc, 20);
  rocket(B, px, pz, 2.2, false);
  const tx = px + 0.38;
  for (const dx of [-0.1, 0.1]) for (const dz of [-0.1, 0.1]) B.box('plain', 0.025, 2.5, 0.025, tx + dx, 0.06, pz + dz, '#c94a3a');
  for (let k = 1; k < 9; k++) B.box('plain', 0.22, 0.02, 0.22, tx, 0.06 + k * 0.3, pz, '#c94a3a');
  drawPath(B, [[-1.7, -1.5], [-1.2, 1.9], [px - 0.7, pz]], 0.3, '#c8bfa8', 0.004);
  B.box('plain', 1.4, 0.1, 0.3, -0.9, 0.004, 0.8, '#5d6b78');                      // transporter with a rocket
  rocket(B, -0.95, 0.8, 1.6, true);
  B.box('glass', 1.6, 0.45, 0.8, -1.9, 0, 2.9, '#bcd6ea', { cell: 0.2, floorH: 0.22 }); // visitor centre
  B.box('plain', 1.64, 0.05, 0.84, -1.9, 0.45, 2.9, '#e8ecef');
  B.box('plain', 0.6, 0.1, 0.012, -1.9, 0.32, 3.305, '#2f6db5');
  for (let k = 0; k < 4; k++) rocket(B, -3.1 + k * 0.0, 1.4 + k * 0.4, 0.5 + k * 0.15, false); // rocket garden
  B.box('plain', 2.2, 0.012, 0.6, 0.8, 0, 3.0, '#8d9198');                           // car park
  for (let k = 0; k < 9; k++) car(B, -0.1 + k * 0.22, 3.0, pick(BRIGHT, v + k, 2));
}
function launchCore(B) {
  const conc = '#cfcbc3';
  const lx = 2.1, lz = -0.2, rh = 7.0;                                             // a big rocket, 7 tiles tall
  B.cyl(1.15, 1.25, 0.1, lx, 0, lz, conc, 24);
  B.box('plain', 1.4, 0.105, 0.4, lx, 0, lz + 0.25, '#55595f');                     // flame trench
  rocket(B, lx, lz, rh, false);
  const tx = lx + 0.85, top = rh * 1.08, tw = 0.24;
  for (const dx of [-tw, tw]) for (const dz of [-tw, tw]) B.box('plain', 0.045, top, 0.045, tx + dx, 0.1, lz + dz, '#c94a3a');
  for (let k = 1; k < 24; k++) {
    const y = 0.1 + k * top / 24;
    B.box('plain', tw * 2 + 0.04, 0.03, 0.03, tx, y, lz - tw, '#c94a3a'); B.box('plain', tw * 2 + 0.04, 0.03, 0.03, tx, y, lz + tw, '#c94a3a');
    B.box('plain', 0.03, 0.03, tw * 2 + 0.04, tx - tw, y, lz, '#c94a3a'); B.box('plain', 0.03, 0.03, tw * 2 + 0.04, tx + tw, y, lz, '#c94a3a');
  }
  for (const y of [rh * 0.3, rh * 0.55, rh * 0.75]) B.box('plain', 0.55, 0.06, 0.1, lx + 0.45, y, lz, '#8d949b'); // access arms
  for (const [x, z] of [[lx - 1.1, lz - 1.0], [lx + 1.1, lz - 1.0], [lx - 1.1, lz + 1.0], [lx + 1.1, lz + 1.0]]) B.cyl(0.02, 0.045, rh * 1.25, x, 0, z, '#9aa3ab', 5);
  for (const [x, z] of [[0.55, -0.9], [0.55, -0.35]]) { B.sphere(0.24, x, 0.3, z, '#eceae4'); for (const s of [-1, 1]) B.box('plain', 0.03, 0.15, 0.03, x + s * 0.14, 0, z, '#8d949b'); }
  // Vehicle assembly building and the crawlerway out to the pad.
  B.box('plain', 1.3, 2.2, 1.1, -2.4, 0, -0.5, '#eeeeea');
  B.box('plain', 1.32, 0.05, 1.12, -2.4, 2.2, -0.5, '#9aa3ab');
  B.box('plain', 0.012, 1.8, 0.45, -1.745, 0, -0.5, '#7a8590');                         // big door, facing the pad
  B.box('plain', 0.013, 0.4, 0.3, -1.745, 1.65, -0.95, '#2f6db5');                      // flag
  B.box('plain', 0.014, 0.2, 0.3, -1.745, 1.45, -0.95, '#d9302a');
  drawPath(B, [[-1.7, -0.5], [-0.6, -0.5], [0.0, 0.5], [lx - 0.9, 0.5], [lx - 0.5, lz + 0.2]], 0.36, '#c8bfa8', 0.004);
  B.box('plain', 0.5, 0.12, 0.4, -1.0, 0.004, -0.5, '#7a8590');                        // crawler
  B.box('wall', 0.9, 0.3, 0.4, -2.4, 0, 1.05, '#e8e4da', { cell: 0.18, floorH: 0.3 });  // launch control
  B.box('plain', 0.94, 0.04, 0.44, -2.4, 0.3, 1.05, '#2f6db5');
}

// Space observatory on 7x7 tiles: one giant radio dish, a row of smaller dishes,
// optical telescope domes, the research and mission control centre.
function observatory(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.008, 7, 0, 0, 0, '#9cb879');
  dish(B, -1.4, -1.4, 1.75, 0.3);                                                    // the giant dish
  B.cyl(1.0, 1.05, 0.04, -1.4, 0, -1.4, '#cfcbc3', 20);
  for (let k = 0; k < 4; k++) dish(B, 1.6 + (k % 2) * 1.1, -2.6 + (k >> 1) * 1.2, 0.42, k);
  dish(B, -3.0, 1.2, 0.35, 2.0);
  drawPath(B, [[-3.3, 2.1], [3.3, 2.1]], 0.16, '#c8bfa8', 0.004);
  drawPath(B, [[0.6, 2.1], [0.6, -3.2]], 0.12, '#c8bfa8', 0.004);
  for (const [x, z, r] of [[1.6, 0.7, 0.42], [2.7, 0.8, 0.32], [-1.0, 1.2, 0.3]]) {   // telescope domes
    B.cyl(r, r, r * 1.1, x, 0, z, '#f2f2ee', 18);
    B.sphere(r, x, r * 1.1, z, '#e8eaec');
    B.box('plain', r * 0.3, r * 0.75, r * 1.3, x, r * 1.25, z, '#2b3440', { rot: 0.5 });
  }
  B.box('glass', 2.2, 0.6, 0.8, 1.9, 0, 2.9, '#bcd6ea', { cell: 0.18, floorH: 0.3 });  // research centre
  B.box('plain', 2.24, 0.05, 0.84, 1.9, 0.6, 2.9, '#e8ecef');
  B.cyl(0.26, 0.3, 0.16, 2.4, 0.65, 2.9, '#e8ecef', 16);
  B.sphere(0.26, 2.4, 0.81, 2.9, '#cfe0ee');
  B.box('plain', 2.0, 0.012, 0.6, -1.2, 0, 3.0, '#8d9198');                          // car park
  for (let k = 0; k < 8; k++) car(B, -2.0 + k * 0.22, 3.0, pick(BRIGHT, v + k, 2));
  for (let k = 0; k < 6; k++) { const x = -3.1 + (k % 2) * 0.4, z = -3.0 + k * 0.5; B.cyl(0.02, 0.025, 0.14, x, 0, z, '#7a5634', 5); B.sphere(0.14, x, 0.24, z, '#5a9a44'); }
}


// Circus on 3x2 tiles: a striped big top with flags, a small side tent, the
// performers' caravans, an animal wagon, a ticket booth and strings of lights.
function circus(B, b) {
  const v = b.v, red = pick(['#d9302a', '#2f6db5', '#e0782a'], v), white = '#f6f1e6';
  B.box('plain', 3, 0.012, 2, 0, 0, 0, '#cbb98c');                               // sawdust ground
  // Big top: striped walls, a striped roof and two king poles with flags.
  const tx = -0.35, tz = -0.05, R = 0.72, wallH = 0.3, roofH = 0.55, seg = 16;
  for (let i = 0; i < seg; i++) {
    const a = (i + 0.5) / seg * Math.PI * 2, w = 2 * R * Math.sin(Math.PI / seg) + 0.01;
    B.box('plain', w, wallH, 0.02, tx + Math.cos(a) * R, 0, tz + Math.sin(a) * R, i % 2 ? white : red, { rot: Math.PI / 2 - a });
  }
  B.pyramid(R + 0.06, roofH, tx, wallH, tz, red, seg);
  for (let i = 0; i < 8; i++) {                                                   // white stripes down the roof
    const a = (i / 8) * Math.PI * 2;
    B.beam(tx + Math.cos(a) * (R + 0.04), wallH + 0.01, tz + Math.sin(a) * (R + 0.04), tx + Math.cos(a) * 0.05, wallH + roofH - 0.02, tz + Math.sin(a) * 0.05, 0.035, white, 3);
  }
  for (const s of [-1, 1]) {
    const px = tx + s * 0.12;
    B.cyl(0.015, 0.015, 0.32, px, wallH + roofH - 0.12, tz, '#9aa3ab', 5);
    B.box('plain', 0.12, 0.07, 0.008, px + 0.06, wallH + roofH + 0.12, tz, s > 0 ? '#f2c43d' : '#3aa776');
  }
  B.box('plain', 0.3, 0.28, 0.24, tx, 0, tz + R + 0.06, red);                     // entrance awning
  gableRoof(B, { w: 0.28, d: 0.34, h: 0.12, ridge: 'z' }, tx, 0.28, tz + R + 0.06, white);
  B.box('plain', 0.16, 0.2, 0.01, tx, 0, tz + R + 0.185, '#3a2a20');
  // Guy ropes and pegs.
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2;
    B.beam(tx + Math.cos(a) * R, wallH, tz + Math.sin(a) * R, tx + Math.cos(a) * (R + 0.18), 0.01, tz + Math.sin(a) * (R + 0.18), 0.004, '#8a7a5a');
  }
  // Small side tent.
  const sx = 0.85, sz = -0.5;
  B.cyl(0.26, 0.26, 0.18, sx, 0, sz, white, 10);
  B.pyramid(0.3, 0.26, sx, 0.18, sz, red, 10);
  // Caravans along the back, with wheels.
  for (let k = 0; k < 3; k++) {
    const cx = 0.6 + k * 0.32, cz = 0.55 + (k % 2) * 0.05, c = pick(['#f2c43d', '#3aa776', '#9b6fd1', '#3a78c2', '#e2574c'], v + k, 3);
    B.box('plain', 0.24, 0.14, 0.15, cx, 0.035, cz, c, { rot: Math.PI / 2 });
    B.box('plain', 0.26, 0.025, 0.17, cx, 0.175, cz, white, { rot: Math.PI / 2 });
    for (const s of [-1, 1]) B.cyl(0.03, 0.03, 0.02, cx + s * 0.07, 0.0, cz + 0.08, '#2b2b2b', 8);
  }
  // Animal wagon with bars.
  const ax = 1.15, az = -0.05;
  B.box('plain', 0.36, 0.03, 0.18, ax, 0.04, az, '#8a5a34');
  for (let k = 0; k < 7; k++) B.box('plain', 0.008, 0.14, 0.008, ax - 0.15 + k * 0.05, 0.07, az + 0.09, '#d8b74a');
  B.box('plain', 0.38, 0.03, 0.2, ax, 0.21, az, red);
  B.box('plain', 0.1, 0.07, 0.06, ax - 0.03, 0.07, az, '#d9a24a');                // a lion
  for (const s of [-1, 1]) B.cyl(0.035, 0.035, 0.02, ax + s * 0.12, 0, az + 0.1, '#2b2b2b', 8);
  // Ticket booth by the way in, and strings of lights between poles.
  B.box('plain', 0.16, 0.2, 0.14, -1.3, 0, 0.75, white);
  B.pyramid(0.13, 0.12, -1.3, 0.2, 0.75, red, 4);
  const poles = [[-1.4, 0.92], [-0.6, 0.95], [0.3, 0.92], [1.35, 0.9]];
  for (const [x, z] of poles) B.cyl(0.012, 0.012, 0.42, x, 0, z, '#5d6b78', 5);
  for (let i = 0; i + 1 < poles.length; i++) {
    const [x1, z1] = poles[i], [x2, z2] = poles[i + 1];
    B.beam(x1, 0.42, z1, (x1 + x2) / 2, 0.34, (z1 + z2) / 2, 0.003, '#3a3f45');
    B.beam((x1 + x2) / 2, 0.34, (z1 + z2) / 2, x2, 0.42, z2, 0.003, '#3a3f45');
    for (let k = 1; k < 6; k++) {
      const t = k / 6, sag = 0.08 * (1 - Math.abs(t - 0.5) * 2);
      B.sphere(0.012, x1 + (x2 - x1) * t, 0.42 - sag, z1 + (z2 - z1) * t, pick(BRIGHT, v + i * 6 + k, 1));
    }
  }
}

// Bus station on 3x3 tiles: a terminal hall along the back, a long platform
// under a sawtooth canopy, five bus bays (front, buses nose-in), a taxi rank
// and an entrance plaza at the side.
// Bus station: a 2x1 depot with a shelter, the 3x3 station below, or a 7x3 bus
// terminal (the 3x3 station on the right, joined by a long canopied concourse
// with more bays, and a bus garage on the left).
function busstation(B, b) {
  const v = b.v, area = layout(b).area;
  if (area <= 2) {
    B.box('plain', 2, 0.012, 1, 0, 0, 0, '#5a5f66');
    B.box('wall', 0.7, FLOOR_H, 0.45, -0.55, 0, -0.2, '#e4ddd0', { cell: 0.25 });
    B.box('plain', 0.74, 0.04, 0.49, -0.55, FLOOR_H, -0.2, '#8a8f94');
    B.box('plain', 0.5, 0.1, 0.02, -0.55, FLOOR_H - 0.12, 0.035, '#2f6db5');
    B.box('glass', 0.8, 0.3, 0.02, 0.45, 0, -0.35, '#cfe6f2');                       // shelter
    B.box('plain', 0.9, 0.03, 0.3, 0.45, 0.3, -0.25, pick(['#3a78c2', '#2e8b57', '#d9433a'], v));
    B.box('plain', 0.5, 0.025, 0.08, 0.45, 0.07, -0.3, '#8a6a48');
    bus(B, 0.4, 0.2, pick(BUS_COLS, v), Math.PI / 2);                                // a bus
    return;
  }
  if (area >= 21 && !b.core) {
    B.box('plain', 7, 0.012, 3, 0, 0, 0, '#cfcbc3');
    placed(B, 2, 0, 0, () => busstation(B, { ...b, w: 3, h: 3, core: true }));
    B.box('plain', 3.2, 0.012, 1.55, -1.3, 0, 0.62, '#5a5f66');                     // more bays
    B.box('plain', 3.0, 0.05, 0.3, -1.3, 0, -0.42, '#cbc4b6');
    for (let k = 0; k < 7; k++) B.box('plain', 0.03, 0.5, 0.03, -2.7 + k * 0.47, 0.05, -0.3, '#5d6b78');
    B.box('glass', 3.2, 0.03, 0.75, -1.3, 0.55, -0.35, '#cfe2ef');                    // long canopy
    for (let k = 0; k < 6; k++) {
      const x = -2.7 + k * 0.54;
      B.box('plain', 0.012, 0.004, 0.75, x - 0.27, 0.012, 0.15, '#f2f2ee');
      if (((v >>> (k + 7)) & 3) === 0) continue;
      bus(B, x, 0.12, pick(BUS_COLS, v, k * 3 + 2), Math.PI);
    }
    B.box('wall', 2.2, 0.5, 0.65, -2.3, 0, -1.1, '#c9c2b4', { cell: 0.3, floorH: 0.5 });   // concourse hall
    B.box('plain', 2.24, 0.05, 0.69, -2.3, 0.5, -1.1, '#8a8f94');
    B.box('plain', 0.012, 0.3, 0.5, -3.41, 0, -1.1, '#2b2b2b');
    B.box('plain', 0.9, 0.42, 0.65, -0.4, 0, -1.1, '#7d8790');                       // bus garage
    B.gable(0.94, 0.15, 0.69, -0.4, 0.42, -1.1, '#58626b');
    for (let k = 0; k < 2; k++) B.box('plain', 0.3, 0.3, 0.01, -0.6 + k * 0.4, 0, -0.77, '#2b2b2b');
    return;
  }
  if (b.core) B.box('plain', 3, 0.012, 3, 0, 0, 0, '#cfcbc3');
  B.box('plain', 2.9, 0.012, 1.55, 0, 0, 0.62, '#5a5f66');                       // bus apron
  B.box('wall', 2.6, FLOOR_H * 2, 0.75, -0.1, 0, -1.0, '#e4ddd0', { cell: 0.3 });  // terminal hall
  B.box('glass', 1.6, FLOOR_H * 1.5, 0.04, -0.1, 0, -0.61, '#cfe6f2', { cell: 0.25, floorH: FLOOR_H * 1.5 });
  B.box('plain', 2.66, 0.06, 0.81, -0.1, FLOOR_H * 2, -1.0, '#8a8f94');
  B.box('plain', 0.8, 0.16, 0.03, -0.1, FLOOR_H * 2 + 0.06, -0.6, '#2f6db5');        // sign
  B.box('plain', 0.5, 0.06, 0.035, -0.1, FLOOR_H * 2 + 0.11, -0.585, '#f2f2ee');
  B.box('plain', 0.4, 0.5, 0.4, 1.2, 0, -1.1, '#d8d0c2');                              // clock tower
  B.box('plain', 0.44, 0.05, 0.44, 1.2, 0.5, -1.1, '#8a8f94');
  B.add('plain', new THREE.CircleGeometry(0.1, 14), '#f4f1ea', 1.2, 0.38, -0.895);
  // Platform with a sawtooth canopy.
  B.box('plain', 2.7, 0.05, 0.28, -0.1, 0, -0.42, '#cbc4b6');
  const roofCol = pick(['#3a78c2', '#2e8b57', '#d9433a'], v);
  for (let k = 0; k < 5; k++) {
    const x = -1.18 + k * 0.54;
    B.box('plain', 0.03, 0.46, 0.03, x, 0.05, -0.32, '#5d6b78');
    B.gable(0.54, 0.1, 0.62, x, 0.51, -0.2, roofCol);
    B.box('plain', 0.2, 0.025, 0.06, x, 0.07, -0.48, '#8a6a48');                       // bench
  }
  // Five bays with buses nose-in.
  for (let k = 0; k < 5; k++) {
    const x = -1.18 + k * 0.54;
    B.box('plain', 0.012, 0.004, 0.75, x - 0.27, 0.012, 0.15, '#f2f2ee');            // bay lines
    if (((v >>> k) & 3) === 0) continue;                                            // an empty bay
    bus(B, x, 0.12, pick(BUS_COLS, v, k * 4 + 1), Math.PI);                         // nose in
  }
  B.box('plain', 0.012, 0.004, 0.75, 1.52 - 0.27, 0.012, 0.15, '#f2f2ee');
  for (let k = 0; k < 7; k++) B.box('plain', 0.14, 0.004, 0.025, -1.3 + k * 0.4, 0.012, 0.85, '#f2f2ee'); // lane dashes
  // Taxi rank and entrance plaza on the right.
  B.box('plain', 0.3, 0.014, 1.2, 1.32, 0, 0.55, '#cfcbc3');
  for (const z of [0.25, 0.55, 0.85]) {
    B.box('plain', 0.13, 0.06, 0.24, 1.32, 0.014, z, '#f2c43d');
    B.box('plain', 0.11, 0.05, 0.12, 1.32, 0.074, z, '#2b3440');
  }
  B.cyl(0.012, 0.012, 0.4, 1.2, 0.012, 1.3, '#5d6b78', 6);                             // bus stop sign
  B.box('plain', 0.14, 0.14, 0.02, 1.2, 0.4, 1.3, '#2f6db5');
}

// ------------------------------------------------------------- map-type buildings

// Desert: a nodding-donkey oil pump on its pad, with a small storage tank.
function pumpjack(B, b) {
  const v = b.v, c = pick(['#d9a12b', '#3a78c2', '#c94a3a', '#4c9a6a'], v);
  B.box('plain', 0.9, 0.025, 0.55, 0, 0, 0, '#b8ad98');
  for (const s of [-1, 1]) B.beam(-0.02, 0.025, s * 0.12, 0, 0.42, 0, 0.018, '#5d6168', 4); // A-frame
  B.beam(0.1, 0.025, 0, 0, 0.42, 0, 0.018, '#5d6168', 4);
  const tilt = (v % 3 - 1) * 0.12;                                               // caught mid-nod
  B.beam(-0.36, 0.42 - tilt, 0, 0.3, 0.42 + tilt * 0.8, 0, 0.028, c, 6);           // walking beam
  B.box('plain', 0.06, 0.17, 0.09, -0.39, 0.3 - tilt, 0, c);                         // horse head
  B.box('plain', 0.012, 0.3 - tilt, 0.012, -0.41, 0.0, 0, '#3a3f45');                // polished rod
  B.cyl(0.03, 0.04, 0.06, -0.41, 0.025, 0, '#6b4f3a', 8);                            // wellhead
  B.box('plain', 0.05, 0.22, 0.05, 0.3, 0.025, 0, '#3a3f45');                        // crank
  B.box('plain', 0.14, 0.1, 0.05, 0.33, 0.12, 0.05, c);                              // counterweights
  B.box('plain', 0.14, 0.1, 0.05, 0.33, 0.12, -0.05, c);
  B.box('plain', 0.12, 0.08, 0.1, 0.38, 0.025, 0.16, '#5d6168');                     // motor
  B.cyl(0.08, 0.08, 0.2, 0.33, 0.025, -0.18, '#e8e4da', 10);                          // tank
}

// Desert: oil refinery on 7x7 tiles: distillation columns, a cracker, rows of
// storage tanks, a flare stack burning, pipe racks and the control building.
function oilrefinery(B, b) {
  const v = b.v;
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#bdb4a2');
  for (const [x, z, r, h] of [[-2.2, -2.2, 0.16, 2.4], [-1.7, -2.4, 0.12, 2.0], [-1.25, -2.15, 0.2, 2.8], [-0.7, -2.4, 0.11, 1.7]]) { // columns
    B.cyl(r, r, h, x, 0, z, '#d8d6d0', 12);
    for (let k = 1; k < 5; k++) B.cyl(r + 0.02, r + 0.02, 0.025, x, k * h / 5, z, '#8d949b', 12);
    B.cyl(r * 0.6, r, 0.12, x, h, z, '#d8d6d0', 12);
  }
  for (let k = 0; k < 5; k++) B.box('plain', 0.03, 1.6, 0.03, -2.6 + k * 0.5, 0, -1.6, '#c94a3a'); // structure
  for (let y = 0.4; y < 1.6; y += 0.4) B.box('plain', 2.1, 0.03, 0.4, -1.6, y, -1.6, '#c94a3a');
  B.cyl(0.3, 0.3, 1.1, 0.3, 0, -2.3, '#e8e4da', 14);                                   // cracker
  B.sphere(0.3, 0.3, 1.1, -2.3, '#e8e4da');
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {                           // tank farm
    const x = 0.5 + c * 0.75, z = 0.4 + r * 0.8;
    B.cyl(0.32, 0.32, 0.35, x, 0, z, c % 2 ? '#e8e6e1' : '#d8d6d0', 18);
    B.cyl(0.33, 0.33, 0.02, x, 0.35, z, '#9aa3ab', 18);
  }
  for (const [x, z] of [[-2.4, 0.6], [-1.6, 0.6]]) { B.sphere(0.35, x, 0.45, z, '#eceae4'); for (const s of [-1, 1]) B.box('plain', 0.04, 0.3, 0.04, x + s * 0.2, 0, z, '#8d949b'); } // gas spheres
  B.box('plain', 6.4, 0.04, 0.2, 0, 0.5, -0.6, '#7a8088');                             // pipe rack
  for (let k = 0; k < 9; k++) B.box('plain', 0.04, 0.5, 0.22, -3.0 + k * 0.75, 0, -0.6, '#6f757c');
  for (const s of [-0.05, 0.05]) B.box('plain', 6.4, 0.04, 0.04, 0, 0.58, -0.6 + s, pick(['#c9b03a', '#9a6a3a'], v));
  B.cyl(0.05, 0.07, 3.4, 2.8, 0, -2.6, '#8d949b', 8);                                 // flare stack
  B.sphere(0.14, 2.8, 3.5, -2.6, '#ff8a2a');
  B.sphere(0.08, 2.8, 3.66, -2.6, '#ffd23f');
  B.box('wall', 1.2, 0.45, 0.7, -2.2, 0, 2.5, '#e8e4da', { cell: 0.18, floorH: 0.22 }); // control building
  B.box('plain', 1.24, 0.04, 0.74, -2.2, 0.45, 2.5, '#5f6a74');
  for (let k = 0; k < 4; k++) truck(B, 0.6 + k * 0.6, 2.7, Math.PI / 2, k % 2 ? '#e8e6e1' : '#d9302a');   // tankers
}

// Beach: an offshore oil platform on 2x2 tiles of sea: legs, a deck, a drilling
// derrick, a crane, living quarters with a helipad and a flare boom.
function oilrig(B, b) {
  const v = b.v;
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) B.cyl(0.07, 0.09, 0.75, x, -0.3, z, '#d9a12b', 8);
  for (const s of [-0.7, 0.7]) { B.box('plain', 1.5, 0.05, 0.05, 0, 0.1, s, '#c9952a'); B.box('plain', 0.05, 0.05, 1.5, s, 0.1, 0, '#c9952a'); }
  B.box('plain', 1.8, 0.12, 1.8, 0, 0.45, 0, '#6f757c');                               // deck
  for (const [x1, z1] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) B.beam(-0.35 + x1, 0.57, -0.35 + z1, -0.35, 1.9, -0.35, 0.02, '#d9302a', 4); // derrick
  for (let k = 1; k < 5; k++) { const s = 0.25 * (1 - k / 5.2), y = 0.57 + k * 0.27; B.box('plain', s * 2, 0.02, s * 2, -0.35, y, -0.35, '#d9302a'); }
  B.box('plain', 0.6, 0.35, 0.6, 0.45, 0.57, 0.45, '#e8e6e1');                         // quarters
  B.box('glass', 0.6, 0.12, 0.61, 0.45, 0.7, 0.45, '#2b3440');
  helipad(B, 0.45, 0.45, 0.62, v + 1, 0.92);
  B.cyl(0.04, 0.05, 0.4, 0.5, 0.57, -0.5, '#e0a030', 6);                                // crane
  B.beam(0.5, 0.95, -0.5, -0.2, 1.15, -0.9, 0.025, '#e0a030', 4);
  B.beam(-0.9, 0.55, 0.3, -1.6, 0.9, 0.5, 0.025, '#8d949b', 4);                          // flare boom
  B.sphere(0.09, -1.62, 0.95, 0.5, '#ff8a2a');
  B.box('plain', 0.4, 0.15, 0.25, 0.4, 0.57, -0.1, '#3a78c2');                           // tanks and modules
  B.cyl(0.12, 0.12, 0.25, -0.5, 0.57, 0.55, '#e8e6e1', 10);
  B.box('plain', 0.5, 0.1, 0.18, 0.95, -0.02, 0.2, '#e8e6e1');                           // supply boat alongside
  B.box('plain', 0.18, 0.08, 0.15, 0.85, 0.08, 0.2, '#d9302a');
}

// Beach: marina on 3x3 tiles of the coast (sea in front, +z): a clubhouse, a
// boardwalk and piers out into the sea with sailing boats and motor yachts.
function marina(B, b) {
  const v = b.v;
  B.box('plain', 3, 0.012, 3, 0, 0, 0, '#e8dcb8');
  B.box('wall', 1.2, 0.36, 0.7, -0.7, 0, -0.9, '#f4f1ea', { cell: 0.2, floorH: 0.18 }); // clubhouse
  B.box('plain', 1.3, 0.04, 0.8, -0.7, 0.36, -0.9, '#3a78c2');
  B.box('glass', 1.0, 0.18, 0.02, -0.7, 0.08, -0.54, '#bfe0ef');
  for (let k = 0; k < 4; k++) { B.cyl(0.008, 0.008, 0.3, 0.6 + k * 0.25, 0, -1.1, '#ddd', 4); B.box('plain', 0.1, 0.06, 0.005, 0.65 + k * 0.25, 0.24, -1.1, pick(BRIGHT, v + k, 2)); } // flags
  B.box('plain', 3, 0.04, 0.35, 0, 0, 1.3, '#a07c58');                                   // boardwalk
  for (const x of [-1.0, 0.0, 1.0]) {                                                    // piers into the sea
    B.box('plain', 0.18, 0.035, 2.0, x, -0.01, 2.4, '#a07c58');
    for (let k = 0; k < 4; k++) B.box('plain', 0.03, 0.2, 0.03, x + 0.1, -0.15, 1.6 + k * 0.5, '#6b4a33');
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      if (((v >>> (k * 2 + (s > 0) + x * 3 + 3)) & 3) === 0) continue;
      const bx = x + s * 0.24, bz = 1.8 + k * 0.55, sail = (k + x + s) % 2;
      B.box('plain', 0.14, 0.06, 0.42, bx, -0.05, bz, '#f4f4f4');
      if (sail) { B.box('plain', 0.012, 0.6, 0.012, bx, 0.01, bz, '#bbb'); B.box('plain', 0.005, 0.45, 0.2, bx, 0.12, bz + 0.1, '#f8f8f8'); }
      else B.box('plain', 0.1, 0.07, 0.18, bx, 0.01, bz - 0.04, '#3a78c2');
    }
  }
  for (const [x, z] of [[1.1, -0.5], [-1.3, 0.4], [0.3, 0.3]]) palmTree(B, x, z, 0.5);
}

// A palm tree for models: a leaning trunk and a crown of fronds.
function palmTree(B, x, z, h) {
  B.beam(x, 0, z, x + 0.05, h, z + 0.02, 0.025, '#8a6a48', 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.beam(x + 0.05, h, z + 0.02, x + 0.05 + Math.cos(a) * 0.22, h - 0.08, z + 0.02 + Math.sin(a) * 0.22, 0.02, '#4f9a3e', 3);
  }
}

// Beach: seaport on 7x3 tiles of the coast (sea in front, +z): a long container
// quay with three ship-to-shore cranes and a big container ship alongside,
// the container yard with straddle carriers, a cruise terminal and trucks.
function seaport(B, b) {
  const v = b.v, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
  B.box('plain', 7, 0.012, 3, 0, 0, 0, '#a9a59c');
  B.box('plain', 7, 0.1, 0.45, 0, -0.05, 1.28, '#8a7f72');                               // quay
  B.box('plain', 5.8, 0.28, 0.75, -0.3, -0.25, 2.1, '#2f4f6f');                           // container ship
  B.box('plain', 0.6, 0.28, 0.65, 2.85, -0.25, 2.1, '#2f4f6f');
  B.box('plain', 0.5, 0.45, 0.6, 2.4, 0.03, 2.1, '#f2f2f2');                              // bridge house
  for (let i = 0; i < 18; i++) for (let k = 0; k < 3; k++) B.box('plain', 0.28, 0.1, 0.62, -3.0 + i * 0.3, 0.03 + k * 0.1, 2.1, cc[(i * 3 + k + v) % cc.length]);
  for (let c = 0; c < 3; c++) {                                                            // cranes
    const x = -2.4 + c * 2.0;
    for (const dx of [-0.25, 0.25]) for (const z of [0.6, 1.3]) B.box('plain', 0.06, 1.3, 0.06, x + dx, 0, z, '#3a78c2');
    B.box('plain', 0.6, 0.08, 0.08, x, 1.3, 0.6, '#3a78c2');
    B.box('plain', 0.12, 0.1, 2.6, x, 1.35, 1.6, '#3a78c2');                                // boom over the ship
    B.box('plain', 0.3, 0.2, 0.3, x, 1.2, 1.2, '#e8e6e1');
  }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) {                             // container yard
    const hgt = 1 + ((v >>> ((i + r * 5) % 24)) % 3);
    for (let k = 0; k < hgt; k++) B.box('plain', 0.26, 0.09, 0.15, -3.1 + i * 0.3, k * 0.09, -0.15 + r * 0.2, cc[(i + r + k + v) % cc.length]);
  }
  for (let k = 0; k < 3; k++) { const x = -2.0 + k * 1.6; for (const s of [-1, 1]) B.box('plain', 0.03, 0.3, 0.2, x + s * 0.12, 0, 0.5, '#e0a030'); B.box('plain', 0.3, 0.05, 0.2, x, 0.3, 0.5, '#e0a030'); } // straddle carriers
  B.box('glass', 1.4, 0.4, 0.6, 2.5, 0, -0.9, '#bcd6ea', { cell: 0.2, floorH: 0.2 });       // cruise terminal
  B.beam(1.8, 0.4, -0.9, 3.2, 0.4, -0.9, 0.3, '#f2f2f2', 10);
  B.box('plain', 4.0, 0.012, 0.45, -1.2, 0, -1.15, '#6c7077');
  for (let k = 0; k < 5; k++) truck(B, -3.0 + k * 0.8, -1.15, Math.PI / 2, pick(IND_TRUCKS, v + k, 4));
}

// Beach: a ship at sea on 3x1 tiles, bow to +x: a container ship (stacks of
// containers, bridge at the stern) or an oil tanker (red deck, pipes, domes).
function ship(B, b) {
  const v = b.v, tanker = (v & 1) === 1, cc = ['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#8a5bb0', '#e8e6e1'];
  const gas = tanker && mix(v + 3301) % 2 === 0;                                          // half the tankers carry gas
  look(B, gas ? 'Gas tanker' : tanker ? 'Tanker' : 'Container ship');
  const hull = tanker ? pick(['#2b2f35', '#7a2a2a', '#2f4f6f'], v, 2) : pick(['#2f4f6f', '#3a3f45', '#6a2a2a'], v, 2);
  B.box('plain', 2.5, 0.16, 0.5, -0.1, -0.12, 0, hull);                                  // hull
  B.box('plain', 2.5, 0.05, 0.5, -0.1, -0.17, 0, '#a3322a');                              // red below the waterline
  for (let k = 0; k < 4; k++) B.box('plain', 0.12, 0.16 - k * 0.02, 0.44 - k * 0.1, 1.21 + k * 0.08, -0.12 + k * 0.01, 0, hull); // bow
  B.box('plain', 2.45, 0.012, 0.46, -0.1, 0.04, 0, tanker ? '#8a3a32' : '#5d6168');         // deck
  B.box('plain', 0.45, 0.4, 0.44, -1.1, 0.05, 0, '#f2f2ee');                                // bridge house at the stern
  B.box('glass', 0.46, 0.06, 0.45, -1.1, 0.36, 0, '#2b3440');
  B.box('plain', 0.12, 0.2, 0.12, -1.25, 0.45, 0, pick(['#d9302a', '#2f6db5', '#f2c43d'], v, 3)); // funnel
  if (gas) {                                                                              // LNG carrier: round tanks under domes
    B.box('plain', 2.1, 0.06, 0.4, 0.1, 0.05, 0, '#b8bcc0');                              // tank deck
    for (let k = 0; k < 5; k++) {
      const x = -0.62 + k * 0.4;
      B.cyl(0.18, 0.19, 0.06, x, 0.11, 0, '#d8d6d0', 16);                                   // skirt
      B.add('plain', new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f2f0ea', x, 0.17, 0); // dome
      B.box('plain', 0.04, 0.03, 0.04, x, 0.345, 0, '#9aa0a6');                              // valve on top
    }
    B.box('plain', 1.7, 0.02, 0.03, 0.18, 0.37, 0, '#c9b03a');                            // walkway over the domes
  } else if (tanker) {
    B.box('plain', 2.0, 0.03, 0.04, 0.15, 0.06, 0, '#c9b03a');                           // pipe run
    for (let k = 0; k < 4; k++) B.cyl(0.08, 0.08, 0.05, -0.5 + k * 0.45, 0.05, 0.12 * (k % 2 ? 1 : -1), '#d8d6d0', 10);
    B.box('plain', 0.05, 0.25, 0.05, 0.3, 0.05, 0, '#e0a030');                            // manifold crane
    B.beam(0.3, 0.3, 0, 0.6, 0.35, 0.18, 0.015, '#e0a030', 4);
  } else {
    for (let i = 0; i < 7; i++) {
      const hgt = 1 + ((v >>> (i * 3)) % 3);
      for (let k = 0; k < hgt; k++) B.box('plain', 0.26, 0.09, 0.42, -0.65 + i * 0.28, 0.05 + k * 0.09, 0, cc[(i * 3 + k + v) % cc.length]);
    }
  }
  B.box('plain', 0.5, 0.004, 0.08, -1.6, -0.06, 0, '#e8f4fa');                              // wake
}

// Snow: ski resort on 7x7 tiles: a snowy mountain with pistes, pine woods,
// a chairlift up to a summit restaurant, the base lodge, skiers and a car park.
function skiresort(B, b) {
  const v = b.v, snow = '#f4f7fa';
  B.box('plain', 7, 0.01, 7, 0, 0, 0, '#eef2f6');
  B.pyramid(3.3, 2.6, 0, 0, -0.9, '#e8eef4', 24);                                         // the mountain
  B.pyramid(1.9, 1.8, -1.2, 0, -1.55, snow, 24);                                          // and a second peak, from the ground
  // The height of the slopes at (x, z), so trees, pylons and skiers stand on them.
  const ground = (x, z) => Math.max(0, 2.6 * (1 - Math.hypot(x, z + 0.9) / 3.3),
    1.8 * (1 - Math.hypot(x + 1.2, z + 1.55) / 1.9));
  for (const [x, z, r] of [[1.0, -0.1, 0.18], [-0.3, 0.5, 0.2], [0.6, 0.9, 0.16]]) B.cyl(r, r, 0.01, x, ground(x, z) - 0.004, z, '#ffffff', 8);
  for (let i = 0; i < 26; i++) {                                                          // pine woods on the slopes
    const a = (i / 26) * Math.PI * 2 + 0.3, r = 2.2 + ((i * 37) % 9) / 10;
    const x = Math.cos(a) * r, z = -0.9 + Math.sin(a) * r;
    if (z > 1.6 || Math.abs(x) > 3.3 || z < -3.4) continue;
    const y = ground(x, z);
    B.cyl(0.02, 0.025, 0.08, x, y, z, '#6a4a30', 5);                                      // trunk on the slope
    B.pyramid(0.16, 0.42, x, y + 0.06, z, '#2f5d3a', 6);
    B.pyramid(0.09, 0.16, x, y + 0.34, z, snow, 6);
  }
  for (let k = 0; k <= 5; k++) {                                                          // chairlift
    const t = k / 5, x = 1.8 - t * 1.6, z = 2.4 - t * 3.0, y = ground(x, z);
    B.box('plain', 0.04, 0.45, 0.04, x, Math.max(0, y), z, '#5d6b78');
    if (k < 5) {
      const x2 = 1.8 - (t + 0.2) * 1.6, z2 = 2.4 - (t + 0.2) * 3.0, y2 = ground(x2, z2);
      B.beam(x, Math.max(0, y) + 0.45, z, x2, Math.max(0, y2) + 0.45, z2, 0.008, '#2b2b2b', 3);
      B.box('plain', 0.08, 0.06, 0.06, (x + x2) / 2, (Math.max(0, y) + Math.max(0, y2)) / 2 + 0.32, (z + z2) / 2, pick(BRIGHT, v + k, 1));
    }
  }
  const ry = ground(0.2, -0.6) - 0.04;
  B.box('wall', 0.5, 0.25, 0.4, 0.2, ry, -0.6, '#8a5a3a', { cell: 0.15, floorH: 0.25 }); // summit restaurant
  B.gable(0.56, 0.18, 0.46, 0.2, ry + 0.25, -0.6, snow);
  B.box('wall', 1.4, 0.4, 0.7, -1.6, 0, 2.5, '#8a5a3a', { cell: 0.2, floorH: 0.2 });       // base lodge
  B.gable(1.5, 0.4, 0.8, -1.6, 0.4, 2.5, snow);
  B.box('plain', 0.3, 0.18, 0.3, 1.8, 0, 2.4, '#5d6b78');                                  // lift station
  for (let k = 0; k < 14; k++) {                                                           // skiers
    const t = ((k * 53) % 100) / 100, a = -0.6 + ((k * 31) % 12) / 10;
    const x = Math.cos(a + 1.6) * 3.0 * t * 0.9, z = -0.9 + 3.2 * t * 0.9, y = ground(x, z);
    person(B, x, z, v + k, y, pick(BRIGHT, v + k, 3));
  }
  crowd(B, 8, v, -0.8, 1.9, 2.4, 0.5);                                                       // by the lodge
  carPark(B, 0.3, 3.0, 2.4, 0.6, v);
}

// Snow: an ice rink in a little park, 2x1: the rink with boards, skaters,
// benches, a hut and string lights.
function icerink(B, b) {
  const v = b.v;
  B.box('plain', 2, 0.012, 1, 0, 0, 0, '#e6edf2');
  B.box('plain', 1.5, 0.02, 0.72, 0, 0, 0, '#cfe8f6');                                     // the ice
  for (const s of [-1, 1]) { B.box('plain', 1.52, 0.07, 0.025, 0, 0, s * 0.37, '#f4f4f4'); B.box('plain', 0.025, 0.07, 0.74, s * 0.76, 0, 0, '#f4f4f4'); }
  for (let k = 0; k < 7; k++) {                                                            // skaters
    const a = k / 7 * Math.PI * 2 + (v % 7), x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.22;
    person(B, x, z, v + k, 0.02, pick(BRIGHT, v + k, 5));
  }
  B.box('plain', 0.18, 0.16, 0.16, 0.88, 0, -0.32, '#8a5a3a');                              // hut
  B.gable(0.22, 0.08, 0.2, 0.88, 0.16, -0.32, '#f4f7fa');
  for (const x of [-0.9, 0.88]) B.box('plain', 0.12, 0.03, 0.05, x, 0.04, 0.4, '#8a6a48');  // benches
  for (const s of [-1, 1]) B.cyl(0.008, 0.008, 0.35, s * 0.8, 0, -0.42, '#5d6b78', 4);
  for (let k = 0; k < 9; k++) B.box('plain', 0.025, 0.025, 0.025, -0.8 + k * 0.2, 0.33 - Math.sin(k / 8 * Math.PI) * 0.05, -0.42, pick(['#ffd23f', '#ff6b6b', '#6bc5ff'], v, k));
}

// Floors decide the building type: cottage -> block -> apartment -> tower.
export function modelKey(b) {
  if (b.kind === 'big') return `big|${b.w}|${b.floors}|${b.v % 64}|${b.comm ? 1 : 0}`;
  if (b.kind === 'lhouse') return `lhouse|${b.v % 64}|${b.floors}|${lhouseCut(b).join(',')}`;
  if (b.kind === 'house2') return `house2|${b.v % 64}|${b.floors}|${house2Deep(b) ? 'deep' : 'wide'}`;
  if (b.kind !== 'house') return `${b.kind}|${b.v % 64}|${Math.max(b.w, b.h)}|${Math.min(b.w, b.h)}`;
  const f = b.floors;
  const style = f <= 2 ? 'h' : f <= 5 ? 'b' : f <= 14 ? 'a' : 't';
  return `${style}|${f}|${b.v % 64}|${b.comm ? 1 : 0}`;
}

const cache = new Map();
let biome = 'plains';

// The map type: on snow maps every model gets snow on its roofs and tops.
export function setBiome(name) {
  if (name === biome) return;
  biome = name;
  cache.clear();
}

// People walking about in parks and public places (how many, by kind).
// Advertising, kept rare: about one in ten taller buildings carries a billboard
// on its roof, facing the street, and one in twelve has an ad on a side wall.
// The roof height and the wall come from the finished model (floorProbe).
const ADS = [['#d9302a', '#f2f2ee', '#f2c43d'], ['#1f4fa8', '#f2f2ee', '#f08a3c'], ['#2e8b57', '#f2f2ee', '#2b3440'],
  ['#f2c43d', '#2b3440', '#d9302a'], ['#9b6fd1', '#f2f2ee', '#3fb7e8'], ['#2b3440', '#f2c43d', '#f2f2ee']];
const mix = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; };
// A blocky pixel font for the ad boards: rows of '#' (ink) and ' ' (gap).
export const GLYPHS = {
  A: [' # ', '# #', '###', '# #', '# #'], L: ['#  ', '#  ', '#  ', '#  ', '###'], N: ['#  #', '## #', '# ##', '#  #', '#  #'],
  O: ['###', '# #', '# #', '# #', '###'], Z: ['###', '  #', ' # ', '#  ', '###'], M: ['#   #', '## ##', '# # #', '#   #', '#   #'],
  U: ['# #', '# #', '# #', '# #', '###'], '.': [' ', ' ', ' ', ' ', '#'], C: ['###', '#  ', '#  ', '#  ', '###'],
  B: ['## ', '# #', '## ', '# #', '## '], R: ['## ', '# #', '## ', '# #', '# #'],
  H: ['# #', '# #', '###', '# #', '# #'], T: ['###', ' # ', ' # ', ' # ', ' # '], E: ['###', '#  ', '## ', '#  ', '###'],
};
export const SITE = ['ALLANNOZOMU', '.COM.BR'];
const textWidth = (t) => [...t].reduce((n, ch) => n + GLYPHS[ch][0].length + 1, -1);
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

// Fences round the whole lot, open on the street side: a mesh security fence with
// a guarded gate (booth and barrier) round restricted areas, a mesh fence round the
// race tracks, a white picket fence round the water park and the racecourse.
const FENCED = {
  powerplant: { gate: 0.6, booth: true }, airport: { gate: 1.4, booth: true },
  launchsite: { gate: 0.6, booth: true }, observatory: { gate: 0.6, booth: true },
  circuit: { gate: 0.8 }, karttrack: { gate: 0.6 },
  waterpark: { gate: 1.0, picket: true }, racecourse: { gate: 0.8, picket: true },
  railterminal: { gate: 1.2, rail: 0.7, depth: 3 },                               // the station core only; gaps where the line runs through
};
function perimeterFence(B, w, d, o) {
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

// Placed on open floor in the finished model (see floorProbe), never in water or on
// top of things; VISIT_AREA narrows where (local frame, front is +z).
const VISITORS = {
  park: 3, bigpark: 5, centralpark: 16, forestpark: 10, lakepark: 12, botanicgarden: 12, playground: 4, plaza: 6,
  market: 6, amusementpark: 20, waterpark: 12, busstation: 7, circus: 5, cemetery: 2, museum: 3,
  airport: 10, carplant: 6, aircraftfactory: 6, oilrefinery: 4, supermarket: 4, spahotel: 6, cardealer: 2, mall: 14, hospital: 8, cathedral: 16, university: 18, hotel: 4, school: 10, localschool: 10,
};
const VISIT_AREA = {
  airport: (b) => { const depth = b.w === 7 ? b.h : b.w; return [0, depth / 2 - 0.7, 6.4, 1.2]; }, // the street side, not the runways
};
const KEEP_OUT = {                                     // in model coordinates, before the lot is turned
  amusementpark: (x, z) => (z < -0.75 && x < 1.35) || (x < -0.7 && z > 1.95 && z < 2.75) || (x < -2.9 && z > 1.9),  // under the coasters
  hospital: (x, z) => Math.hypot(x - 0.4, z - 0.55) < 0.45 || (x > 0.66 && z < 0.12),   // the helipad and the ambulance bay
};
const SWIMMERS = { waterpark: 18, club: 4, spahotel: 5 };
// Kiosks and outdoor gyms (figures.js) on open floor, by kind. `paved`:
// only on paving, not on grass (keeps them off stadium pitches). `off(x, z)`: centres
// to avoid, for amenities only (the small park's crossing paths, where people may walk).
const AMENITIES = {
  park: { gym: 1, off: (x, z) => Math.abs(x) < 0.32 || Math.abs(z) < 0.32 }, bigpark: { kiosk: 1, gym: 1 }, centralpark: { kiosk: 2, gym: 1 },
  forestpark: { kiosk: 1, gym: 1 }, lakepark: { kiosk: 2, gym: 1 }, botanicgarden: { kiosk: 1 },
  amusementpark: { kiosk: 4 }, waterpark: { kiosk: 2 }, zoo: { kiosk: 2 },
  stadium: { kiosk: 2, paved: true }, bigstadium: { kiosk: 3, paved: true }, ballpark: { kiosk: 3, paved: true },
};

// Snow maps: parks get snowmen (how many, by kind).
const SNOWMEN = { park: 2, bigpark: 3, centralpark: 4, playground: 1, forestpark: 3, lakepark: 3, botanicgarden: 2, plaza: 1 };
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
  if (biome === 'snow') snowOn(m);
  if (biome === 'desert' && (b.kind === 'house' || b.kind === 'mansion' || b.kind === 'big')) dryYards(m);
  cache.set(key, m);
  return m;
}

// Draws building b into B, piece by piece (not merged, not cached). models.html
// reads B.look from it to group the variants into styles (see look).
export function drawModel(B, b) {
  const vb = { ...b, v: b.v % 64 * 2654435761 >>> 0 }; // variant drawn from the key, so cached models match
  if (b.kind === 'house') {
    const f = b.floors;
    if (f <= 2) house(B, vb); else if (f <= 5) block(B, vb); else if (f <= 14) apartment(B, vb); else tower(B, vb);
  } else {
    ({
      farm, well, church, parish: church, hotel, store, plaza, townhall, school, localschool: school, coalmine, quarry, park, bigpark, station, hospital,
      stadium, ballpark, tvtower, firestation, police, postoffice, gasstation, kombini, drugstore, clinic, mall, port, airport, powerplant, university, industry,
      centralpark, big, needle, latticetower, skyspire,
      windmill, cemetery, playground, watertower, library, market, lighthouse, parkinglot, museum, theatre,
      ferriswheel, amusementpark, busstation, waterpark, cathedral, zoo, racecourse, soccer, baseball, circuit, karttrack, bigstadium, club, forestpark, lakepark, botanicgarden, circus, mansion, tennis, railterminal, carplant, aircraftfactory, launchsite, observatory, pumpjack, oilrefinery, oilrig, marina, seaport, skiresort, icerink, ship, house2, lhouse, cruise, supermarket, spahotel, athletics, restaurant, bar, clothes, cardealer, gym, lumbercamp, sawmill, suspensionbridge,
    })[b.kind]?.(B, vb);
  }
  if ((b.kind === 'house' && b.floors >= 3) || b.kind === 'big') adverts(B, vb.v, b.kind === 'big' ? 8 : b.floors);
  if (FENCED[b.kind]) {
    const depth = b.kind === 'airport' ? (b.w === 7 ? b.h : b.w) : layout(b).short;
    perimeterFence(B, b.kind === 'airport' ? 7 : layout(b).long, FENCED[b.kind].depth || depth, FENCED[b.kind]);
  }
  const am = AMENITIES[b.kind];
  if (am) { const ko = KEEP_OUT[b.kind]; amenities(B, floorProbe(B), am, vb.v, [0, 0, b.w, b.h], am.off && ko ? (x, z) => am.off(x, z) || ko(x, z) : am.off || ko); }
  const nv = VISITORS[b.kind], ns = SWIMMERS[b.kind];
  if (nv || ns) {                                      // people on open floor only, swimmers in the water
    const probe = floorProbe(B), big = layout(b).long;
    const inLot = (x, z) => Math.abs(x) < b.w / 2 - 0.03 && Math.abs(z) < b.h / 2 - 0.03;
    const onFloor = (x, z) => probe(x, z) || (inLot(x, z) ? GROUND : null);   // nothing drawn: the lot's own ground
    if (nv) visitors(B, onFloor, nv, vb.v, VISIT_AREA[b.kind]?.(b) || [0, 0, big, big], KEEP_OUT[b.kind]);
    if (ns) swimmers(B, probe, ns, vb.v + 7, [0, 0, big, big]);
  }
  if (biome === 'snow' && SNOWMEN[b.kind]) snowmen(B, vb, SNOWMEN[b.kind]);
  return B;
}

// Height of a building, for the grow-in animation.
export function modelHeight(b) {
  if (b.kind === 'hotel') return hotelFloors(b) * FLOOR_H + 0.4;
  return b.kind === 'house' || b.kind === 'big' ? b.floors * FLOOR_H + 0.3 : 1;
}

// The builder and the reusable parts (CATALOG.md → Reusable parts), for models.html
// and tools/previews.mjs, which draw each part on its own.
export { Builder, figD, parkTree, palmTree, zooTree, bush, flowerBed, flowerPot, bench, cafeTable, parasol, lounger, crowd, carPark, windTurbine, lowFence, meshFence, perimeterFence, shopFront };
