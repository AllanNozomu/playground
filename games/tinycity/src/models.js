// Low-poly building models. Each model is returned as up to three geometries,
// one per material: `plain` (flat vertex colours), `wall` (windowed facade
// texture) and `glass` (curtain wall texture). Geometry is in tile units with
// the footprint centred on the origin, the ground at y=0 and the front facing +z.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

class Builder {
  constructor() { this.parts = { plain: [], wall: [], glass: [] }; }

  add(mat, geo, color, x, y, z, rotY = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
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

  build() {
    const out = {};
    for (const k of Object.keys(this.parts)) {
      out[k] = this.parts[k].length ? mergeGeometries(this.parts[k]) : null;
      this.parts[k].forEach((g) => g.dispose());
    }
    return out;
  }
}

// ------------------------------------------------------------- models

function house(B, b) {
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
}

function farm(B, b) {
  const v = b.v;
  B.box('wall', 0.42, 0.32, 0.36, -0.2, 0, 0.12, pick(HOUSE_WALLS, v), { cell: 0.22 });
  B.gable(0.5, 0.2, 0.44, -0.2, 0.32, 0.12, pick(ROOFS, v, 4));
  B.box('plain', 0.36, 0.34, 0.42, 0.2, 0, -0.18, '#b8432f', { rot: Math.PI / 2 }); // barn
  B.gable(0.48, 0.24, 0.44, 0.2, 0.34, -0.18, '#5c3b2e', Math.PI / 2);
  B.box('plain', 0.12, 0.2, 0.02, 0.2, 0, 0.04, '#f1e6d0');
  const extra = (v >>> 6) % 3;
  if (extra === 1) {
    B.cyl(0.09, 0.09, 0.62, 0.38, 0, 0.26, '#cfd3d6', 10);
    B.sphere(0.09, 0.38, 0.62, 0.26, '#9aa3a8');
  } else if (extra === 2) { // greenhouse
    B.box('glass', 0.2, 0.14, 0.36, -0.32, 0, -0.26, '#e4f4ec', { cell: 0.1, floorH: 0.14 });
    B.gable(0.2, 0.08, 0.36, -0.32, 0.14, -0.26, '#cfe8dc', Math.PI / 2);
  }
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
  if (f <= 4 && (v >>> 8) % 2) B.gable(w + 0.04, 0.2, d + 0.04, 0, h + 0.05, 0, pick(ROOFS, v, 4));
  else B.box('plain', 0.24, 0.16, 0.2, 0.18, h + 0.05, -0.15, '#a7a39d');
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

function tower(B, b) {
  const v = b.v, f = b.floors, H = f * FLOOR_H;
  const mat = b.comm ? 'glass' : 'wall';
  const col = b.comm ? pick(GLASS, v) : pick(BLOCK_WALLS, v);
  const podium = 3 * FLOOR_H;
  const style = (v >>> 5) % 3;
  B.box('glass', 0.92, podium, 0.92, 0, 0, 0, '#d7e3ea', { cell: 0.3 });
  B.box('plain', 0.94, 0.05, 0.94, 0, podium, 0, '#7a7d82');
  const s1 = podium + 0.05, s2 = s1 + (H - s1) * (style === 0 ? 0.7 : 0.82);
  const w1 = style === 2 ? 0.7 : 0.78;
  B.box(mat, w1, s2 - s1, w1, 0, s1, 0, col, { cell: 0.18 });
  const w2 = style === 1 ? w1 : w1 - 0.14;
  B.box(mat, w2, H - s2, w2, 0, s2, 0, col, { cell: 0.18 });
  B.box('plain', w2 + 0.03, 0.08, w2 + 0.03, 0, H, 0, '#6f7378');
  if (style === 0) B.pyramid(w2 * 0.6, 0.5 + f * 0.01, 0, H + 0.08, 0, '#5d6670');
  else B.box('plain', w2 * 0.5, 0.25, w2 * 0.5, 0, H + 0.08, 0, '#8d9196');
  if (f >= 35) B.cyl(0.015, 0.025, 1.2, 0, H + 0.3, 0, '#c9ced4', 6);
}

function well(B) {
  B.cyl(0.18, 0.2, 0.14, 0, 0, 0, '#a7a29a', 12);
  B.cyl(0.14, 0.14, 0.02, 0, 0.12, 0, '#3f77a8', 12);
  B.box('plain', 0.03, 0.34, 0.03, -0.17, 0, 0, '#6b4a33');
  B.box('plain', 0.03, 0.34, 0.03, 0.17, 0, 0, '#6b4a33');
  B.gable(0.44, 0.14, 0.3, 0, 0.34, 0, '#a8452f', Math.PI / 2);
}

function church(B, b) {
  B.box('wall', 0.44, 0.48, 0.64, 0, 0, -0.08, '#f2eee6', { cell: 0.22, floorH: 0.48 });
  B.gable(0.52, 0.28, 0.72, 0, 0.48, -0.08, '#5a4a45', Math.PI / 2);
  B.box('wall', 0.24, 0.9, 0.24, 0, 0, 0.3, '#f2eee6', { cell: 0.24, floorH: 0.45 });
  B.pyramid(0.2, 0.5, 0, 0.9, 0.3, '#5a4a45');
  B.box('plain', 0.02, 0.14, 0.02, 0, 1.4, 0.3, '#d8b74a');
  B.box('plain', 0.08, 0.02, 0.02, 0, 1.48, 0.3, '#d8b74a');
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

function townhall(B) {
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

function school(B) {
  B.box('wall', 0.86, 0.6, 0.36, 0, 0, -0.22, '#cf7a55', { cell: 0.2 });
  B.box('wall', 0.32, 0.6, 0.5, -0.27, 0, 0.18, '#cf7a55', { cell: 0.2 });
  B.box('plain', 0.9, 0.04, 0.4, 0, 0.6, -0.22, '#8d8a86');
  B.box('plain', 0.36, 0.04, 0.54, -0.27, 0.6, 0.18, '#8d8a86');
  B.box('plain', 0.46, 0.01, 0.46, 0.2, 0, 0.18, '#d9c7a0'); // yard
  B.box('plain', 0.015, 0.7, 0.015, 0.38, 0, 0.38, '#999');
  B.box('plain', 0.14, 0.09, 0.01, 0.31, 0.6, 0.38, '#2e9c61');
}

function park(B, b) {
  const s = b.w;
  B.box('plain', s * 0.9, 0.012, 0.12, 0, 0, 0, '#e4d6b0');
  B.box('plain', 0.12, 0.012, s * 0.9, 0, 0, 0, '#e4d6b0');
  B.cyl(s * 0.16, s * 0.16, 0.02, s * 0.2, 0, -s * 0.2, '#4f9fd0', 14);
  if (b.kind === 'bigpark') {
    B.cyl(0.3, 0.3, 0.03, 0, 0, 0, '#d9cbb0', 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.cyl(0.015, 0.015, 0.26, Math.cos(a) * 0.24, 0.03, Math.sin(a) * 0.24, '#f5f2ea', 6);
    }
    B.pyramid(0.34, 0.16, 0, 0.29, 0, '#a14c3a', 6);
  }
}

function factory(B, b) {
  const v = b.v;
  B.box('plain', 0.82, 0.42, 0.62, 0, 0, 0.06, '#a9aaa6');
  for (let i = 0; i < 3; i++) B.gable(0.27, 0.16, 0.62, -0.27 + i * 0.27, 0.42, 0.06, '#7f8a92', Math.PI / 2);
  B.box('plain', 0.6, 0.06, 0.02, 0, 0.3, 0.38, '#5c88a8');
  const cx = 0.28, cz = -0.32;
  B.cyl(0.06, 0.08, 0.5, cx, 0, cz, '#d8d2c8', 10);
  B.cyl(0.06, 0.06, 0.12, cx, 0.5, cz, '#c94a3a', 10);
  B.cyl(0.055, 0.06, 0.4, cx, 0.62, cz, '#d8d2c8', 10);
  B.cyl(0.06, 0.055, 0.1, cx, 1.02, cz, '#c94a3a', 10);
  if ((v >>> 4) % 2) B.cyl(0.13, 0.13, 0.3, -0.3, 0, -0.34, '#c0c4c8', 12);
}

// Railway station on the track (3 x 1 tiles, track along x): two platforms with
// canopies, a footbridge hall over the line, and often a train waiting.
function station(B, b) {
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
function centralpark(B) {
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
}

// Hotels, office towers and business centres on 2x2 or 3x3 tiles.
const HOTEL_WALLS = ['#e9dcc6', '#d8c3a5', '#c9d3dc', '#e3c9b8', '#cfd8cc'];
function big(B, b) {
  const v = b.v, f = b.floors, H = f * FLOOR_H, s = b.w;
  const glass = pick(GLASS, v);
  if (s === 2) {
    if (!b.comm || (v >>> 3) % 2) {                                             // hotel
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
    } else {                                                                    // office tower
      const pod = 3 * FLOOR_H;
      B.box('glass', 1.9, pod, 1.9, 0, 0, 0, '#d7e3ea', { cell: 0.3 });
      B.box('plain', 1.94, 0.05, 1.94, 0, pod, 0, '#7a7d82');
      const s1 = pod + 0.05, s2 = s1 + (H - s1) * 0.75;
      B.box('glass', 1.5, s2 - s1, 1.5, 0, s1, 0, glass, { cell: 0.2 });
      B.box('glass', 1.15, H - s2, 1.15, 0, s2, 0, glass, { cell: 0.2 });
      B.box('plain', 1.18, 0.08, 1.18, 0, H, 0, '#6f7378');
      B.cyl(0.4, 0.4, 0.03, 0, H + 0.08, 0, '#5a6066', 16);                     // helipad
      B.box('plain', 0.3, 0.005, 0.05, 0, H + 0.11, 0, '#f4f4f4');
    }
    return;
  }
  // 3 x 3: business centre on a plaza.
  const pod = 4 * FLOOR_H;
  B.box('glass', 2.7, pod, 2.2, 0, 0, -0.3, '#d3e2ea', { cell: 0.3 });
  B.box('plain', 2.74, 0.06, 2.24, 0, pod, -0.3, '#7a7d82');
  B.cyl(0.35, 0.38, 0.06, 0.6, 0, 1.15, '#bdb5a6', 16);                          // plaza fountain
  B.cyl(0.3, 0.3, 0.02, 0.6, 0.05, 1.15, '#5aa6d6', 16);
  if ((v >>> 4) % 2) {                                                          // twin towers + skybridge
    const h2 = H * 0.86;
    for (const [x, hh] of [[-0.7, H], [0.7, h2]]) {
      B.box('glass', 0.95, hh - pod, 0.95, x, pod + 0.06, -0.4, glass, { cell: 0.18 });
      B.box('plain', 0.98, 0.1, 0.98, x, hh + 0.06, -0.4, '#6f7378');
      B.pyramid(0.4, 0.7, x, hh + 0.16, -0.4, '#8d949b');
      B.cyl(0.015, 0.025, 1.2, x, hh + 0.8, -0.4, '#c9ced4', 6);
    }
    B.box('plain', 0.5, 0.2, 0.3, 0, H * 0.55, -0.4, '#5d6f80');
  } else {                                                                      // stepped mega tower
    const t1 = pod + (H - pod) * 0.45, t2 = pod + (H - pod) * 0.78;
    B.box('glass', 1.9, t1 - pod, 1.7, 0, pod + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('glass', 1.45, t2 - t1, 1.3, 0, t1 + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('glass', 1.0, H - t2, 0.9, 0, t2 + 0.06, -0.4, glass, { cell: 0.2 });
    B.box('plain', 1.03, 0.1, 0.93, 0, H + 0.06, -0.4, '#6f7378');
    B.cyl(0.03, 0.06, 2.2, 0, H + 0.16, -0.4, '#c9ced4', 8);
  }
}

function hospital(B) {
  const H = 6 * FLOOR_H;
  B.box('wall', 1.3, H, 0.9, 0, 0, -0.2, '#f4f6f7', { cell: 0.2 });
  B.box('wall', 0.6, 3 * FLOOR_H, 0.7, -0.55, 0, 0.45, '#e6eef2', { cell: 0.2 });
  B.box('plain', 1.34, 0.06, 0.94, 0, H, -0.2, '#9aa3a8');
  B.box('plain', 0.36, 0.02, 0.1, 0.2, H + 0.06, -0.2, '#e03b3b');
  B.box('plain', 0.1, 0.02, 0.36, 0.2, H + 0.06, -0.2, '#e03b3b');
  B.cyl(0.4, 0.4, 0.015, 0.4, 0, 0.55, '#59636b', 16);
  B.box('plain', 0.3, 0.02, 0.05, 0.4, 0.015, 0.55, '#f5f5f5');
  B.box('plain', 0.4, 0.05, 0.25, 0.1, FLOOR_H, 0.37, '#d0d6da');
}

function stadium(B) {
  B.box('plain', 1.9, 0.02, 1.3, 0, 0, 0, '#c4543f');            // track
  B.box('plain', 1.5, 0.03, 0.9, 0, 0, 0, '#4fa24a');            // pitch
  B.box('plain', 0.02, 0.035, 0.9, 0, 0, 0, '#f4f4f4');
  B.box('plain', 1.5, 0.035, 0.02, 0, 0, 0.44, '#f4f4f4');
  B.box('plain', 1.5, 0.035, 0.02, 0, 0, -0.44, '#f4f4f4');
  const stand = '#cfd4da', roof = '#9aa6b2';
  B.box('plain', 2.5, 0.5, 0.45, 0, 0, 1.0, stand);
  B.box('plain', 2.5, 0.5, 0.45, 0, 0, -1.0, stand);
  B.box('plain', 0.45, 0.5, 1.55, 1.15, 0, 0, stand);
  B.box('plain', 0.45, 0.5, 1.55, -1.15, 0, 0, stand);
  B.box('plain', 2.6, 0.05, 0.5, 0, 0.62, -1.0, roof);
  for (const [x, z] of [[1.25, 1.1], [-1.25, 1.1], [1.25, -1.1], [-1.25, -1.1]]) {
    B.cyl(0.03, 0.04, 1.1, x, 0, z, '#8c939a', 6);
    B.box('plain', 0.2, 0.12, 0.05, x, 1.1, z, '#fff7c2');
  }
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

function firestation(B) {
  B.box('wall', 0.8, 0.5, 0.6, 0, 0, -0.08, '#b9473a', { cell: 0.2, floorH: 0.25 });
  B.box('plain', 0.84, 0.05, 0.64, 0, 0.5, -0.08, '#7c3028');
  for (const x of [-0.2, 0.2]) B.box('plain', 0.3, 0.24, 0.02, x, 0, 0.23, '#eae4da');
  B.box('wall', 0.18, 0.9, 0.18, 0.3, 0, -0.26, '#b9473a', { cell: 0.18, floorH: 0.3 });
  B.box('plain', 0.22, 0.05, 0.22, 0.3, 0.9, -0.26, '#7c3028');
  B.box('plain', 0.16, 0.12, 0.34, -0.2, 0, 0.38, '#d9302a');                  // fire engine
  B.box('plain', 0.12, 0.02, 0.26, -0.2, 0.12, 0.36, '#d7d7d7');
}

function police(B) {
  B.box('wall', 0.78, 0.6, 0.56, 0, 0, -0.1, '#e3e8ee', { cell: 0.2 });
  B.box('plain', 0.79, 0.08, 0.57, 0, 0.3, -0.1, '#2f5fa8');
  B.box('plain', 0.82, 0.05, 0.6, 0, 0.6, -0.1, '#7d8792');
  B.box('plain', 0.3, 0.04, 0.14, 0, 0.28, 0.24, '#2f5fa8');                   // entrance canopy
  B.box('plain', 0.06, 0.06, 0.06, 0.25, 0.65, -0.1, '#3f7df0');
  B.box('plain', 0.14, 0.08, 0.26, -0.24, 0, 0.36, '#f4f4f4');                  // patrol car
  B.box('plain', 0.14, 0.03, 0.26, -0.24, 0.05, 0.36, '#2f5fa8');
}

function clinic(B) {
  B.box('wall', 0.74, 0.6, 0.6, 0, 0, -0.06, '#f6f7f7', { cell: 0.2 });
  B.box('plain', 0.78, 0.05, 0.64, 0, 0.6, -0.06, '#9aa3a8');
  B.box('plain', 0.18, 0.05, 0.02, 0, 0.42, 0.25, '#e03b3b');
  B.box('plain', 0.05, 0.18, 0.02, 0, 0.355, 0.25, '#e03b3b');
  B.box('plain', 0.3, 0.03, 0.14, 0, 0.27, 0.3, '#8fc7a8');
}

const CAR_COLS = ['#e2574c', '#3d8fd1', '#f0f0f0', '#2d2d2d', '#f0a430', '#7a8ea0', '#4caf7a'];

function mall(B, b) {
  B.box('glass', 1.6, FLOOR_H, 0.9, 0, 0, -0.5, '#cfe6f2', { cell: 0.3 });
  B.box('wall', 1.6, FLOOR_H * 1.4, 0.9, 0, FLOOR_H, -0.5, '#e9e2d6', { cell: 0.4, floorH: FLOOR_H * 1.4 });
  B.box('plain', 1.64, 0.06, 0.94, 0, FLOOR_H * 2.4, -0.5, '#9a958d');
  B.box('plain', 0.8, 0.14, 0.02, 0, FLOOR_H * 1.7, -0.04, pick(AWNINGS, b.v));  // sign
  B.box('glass', 0.4, 0.3, 0.4, -0.5, FLOOR_H * 2.4, -0.5, '#bfe0f0', { cell: 0.2, floorH: 0.3 }); // skylight
  for (let i = 0; i < 10; i++) {                                                // car park
    const row = i < 5 ? 0.25 : 0.65, col = -0.7 + (i % 5) * 0.35;
    if (((b.v >>> i) & 3) === 0) continue;
    B.box('plain', 0.12, 0.07, 0.2, col, 0, row, CAR_COLS[(b.v >>> (i * 2)) % CAR_COLS.length]);
  }
  for (let k = 0; k < 6; k++) B.box('plain', 0.02, 0.005, 0.24, -0.875 + k * 0.35, 0, 0.45, '#ffffff');
}

function port(B, b) {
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

function airport(B) {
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
  B.gable(1.04, 0.2, 0.84, -2.6, 0.36, 0.9, '#8e98a2', Math.PI / 2);
  B.box('plain', 0.02, 0.3, 0.6, -2.09, 0, 0.9, '#6f7881');
  plane(B, 0.35, 0.6, Math.PI / 2);
  plane(B, -0.75, 0.6, Math.PI / 2);
  plane(B, -1.6, -0.85, Math.PI / 2, 1.1);
}

function powerplant(B) {
  for (const [x, z] of [[-0.45, -0.4], [0.4, -0.45]]) {
    B.cyl(0.3, 0.42, 0.7, x, 0, z, '#d9d6cf', 16);
    B.cyl(0.33, 0.3, 0.5, x, 0.7, z, '#d9d6cf', 16);
    B.cyl(0.3, 0.3, 0.02, x, 1.2, z, '#6d6a66', 16);
  }
  B.box('plain', 1.1, 0.45, 0.55, -0.1, 0, 0.5, '#8d98a3');
  B.box('plain', 1.12, 0.05, 0.57, -0.1, 0.45, 0.5, '#5f6a74');
  B.cyl(0.07, 0.09, 1.6, 0.7, 0, 0.55, '#c9c4bb', 10);
  B.cyl(0.075, 0.075, 0.1, 0.7, 1.45, 0.55, '#c94a3a', 10);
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

function industry(B, b) {
  const v = b.v, type = v % 4;
  if (type === 0) {                                                             // warehouse
    B.box('plain', 0.86, 0.38, 0.62, 0, 0, -0.06, pick(['#a8b0b8', '#b9a99a', '#9fb0a6'], v, 3));
    B.gable(0.88, 0.1, 0.64, 0, 0.38, -0.06, '#6d7780');
    for (const x of [-0.25, 0, 0.25]) B.box('plain', 0.16, 0.22, 0.02, x, 0, 0.26, '#5d646b');
    B.box('plain', 0.14, 0.12, 0.32, -0.3, 0, 0.42, '#f2f2f2', { rot: Math.PI / 2 }); // truck
  } else if (type === 1) {
    factory(B, b);
  } else if (type === 2) {                                                      // tank farm
    for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.22], [0.22, 0.22]]) {
      B.cyl(0.17, 0.17, 0.28, x, 0, z, '#eceae4', 14);
      B.cyl(0.17, 0.15, 0.04, x, 0.28, z, '#c9c6bf', 14);
    }
    B.box('plain', 0.8, 0.03, 0.03, 0, 0.18, 0.01, '#d1a043');
  } else {                                                                      // silos and shed
    for (let i = 0; i < 3; i++) B.cyl(0.11, 0.11, 0.75, -0.25 + i * 0.25, 0, -0.2, '#d6d2c8', 12);
    for (let i = 0; i < 3; i++) B.pyramid(0.11, 0.1, -0.25 + i * 0.25, 0.75, -0.2, '#a3a099', 12);
    B.box('plain', 0.8, 0.3, 0.3, 0, 0, 0.25, '#b57a4f');
    B.box('plain', 0.82, 0.04, 0.32, 0, 0.3, 0.25, '#6d4d36');
  }
}

// ------------------------------------------------------------- signature towers

// Slim tower with a saucer-shaped observation deck (1 x 1).
function needle(B) {
  const top = 6.4;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    B.beam(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38, Math.cos(a) * 0.08, 2.2, Math.sin(a) * 0.08, 0.035, '#e9e6df', 6);
  }
  B.cyl(0.06, 0.09, top, 0, 0, 0, '#e9e6df', 10);
  B.cyl(0.55, 0.22, 0.22, 0, top, 0, '#d9673f', 20);
  B.cyl(0.5, 0.55, 0.12, 0, top + 0.22, 0, '#9fc4dc', 20, 'glass');
  B.cyl(0.2, 0.5, 0.1, 0, top + 0.34, 0, '#e9e6df', 20);
  B.cyl(0.012, 0.03, 1.6, 0, top + 0.44, 0, '#c9ced4', 6);
}

// Iron lattice tower on four curved legs (2 x 2).
function latticetower(B) {
  const H = 9.5, col = '#8b6a4a', levels = 18;
  const half = (y) => 0.9 * Math.pow(1 - y / H, 2.1) + 0.07;
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < levels; k++) {
    const y1 = (k / levels) * H, y2 = ((k + 1) / levels) * H;
    const w1 = half(y1), w2 = half(y2);
    const r = 0.045 * (1 - k / levels) + 0.015;
    for (let c = 0; c < 4; c++) {
      const [sx, sz] = corners[c], [nx, nz] = corners[(c + 1) % 4];
      B.beam(sx * w1, y1, sz * w1, sx * w2, y2, sz * w2, r, col);                 // leg
      if (k % 2 === 0 && k < levels - 2) {                                        // cross bracing
        B.beam(sx * w1, y1, sz * w1, nx * w2, y2, nz * w2, r * 0.45, col);
        B.beam(nx * w1, y1, nz * w1, sx * w2, y2, sz * w2, r * 0.45, col);
      }
      if (k % 3 === 0) B.beam(sx * w2, y2, sz * w2, nx * w2, y2, nz * w2, r * 0.6, col); // ring
    }
  }
  for (const [y, s2] of [[1.1, 1.0], [3.4, 0.62]]) {                             // platforms
    const w = half(y) * 2 + 0.16;
    B.box('plain', w, 0.08, w, 0, y, 0, '#6f543a');
    B.box('plain', w + 0.04, 0.05, w + 0.04, 0, y + 0.08, 0, '#c9a44a');
  }
  B.box('plain', 0.3, 0.3, 0.3, 0, H, 0, '#6f543a');
  B.cyl(0.015, 0.03, 1.2, 0, H + 0.3, 0, '#c9a44a', 6);
}

// Very tall broadcast spire on a tripod base with two glass decks (2 x 2).
function skyspire(B) {
  const top = 13;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    B.beam(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, Math.cos(a) * 0.2, 3.2, Math.sin(a) * 0.2, 0.09, '#dfe6ec', 8);
  }
  B.cyl(0.9, 0.95, 0.12, 0, 0, 0, '#b9c1c8', 24);
  B.cyl(0.16, 0.3, top, 0, 0, 0, '#e8eef3', 14);
  for (let k = 1; k < 12; k++) B.cyl(0.31 - k * 0.012, 0.31 - k * 0.012, 0.05, 0, k * 1.05, 0, '#c3ccd4', 14);
  B.cyl(0.62, 0.45, 0.25, 0, 8.4, 0, '#c3ccd4', 20);
  B.cyl(0.6, 0.62, 0.45, 0, 8.65, 0, '#a9cde3', 20, 'glass');
  B.cyl(0.4, 0.6, 0.2, 0, 9.1, 0, '#e8eef3', 20);
  B.cyl(0.42, 0.32, 0.12, 0, 10.9, 0, '#c3ccd4', 16);
  B.cyl(0.4, 0.42, 0.3, 0, 11.02, 0, '#a9cde3', 16, 'glass');
  B.cyl(0.18, 0.4, 0.15, 0, 11.32, 0, '#e8eef3', 16);
  B.cyl(0.05, 0.12, 3.2, 0, top, 0, '#e8eef3', 10);
  B.cyl(0.015, 0.04, 1.4, 0, top + 3.2, 0, '#d9673f', 6);
}

// Floors decide the building type: cottage -> block -> apartment -> tower.
export function modelKey(b) {
  if (b.kind === 'big') return `big|${b.w}|${b.floors}|${b.v % 64}|${b.comm ? 1 : 0}`;
  if (b.kind !== 'house') return `${b.kind}|${b.v % 64}|${Math.max(b.w, b.h)}`;
  const f = b.floors;
  const style = f <= 2 ? 'h' : f <= 5 ? 'b' : f <= 14 ? 'a' : 't';
  return `${style}|${f}|${b.v % 64}|${b.comm ? 1 : 0}`;
}

const cache = new Map();

export function getModel(b) {
  const key = modelKey(b);
  let m = cache.get(key);
  if (m) return m;
  const B = new Builder();
  const vb = { ...b, v: b.v % 64 * 2654435761 >>> 0 }; // variant drawn from the key, so cached models match
  if (b.kind === 'house') {
    const f = b.floors;
    if (f <= 2) house(B, vb); else if (f <= 5) block(B, vb); else if (f <= 14) apartment(B, vb); else tower(B, vb);
  } else {
    ({
      farm, well, church, store, plaza, townhall, school, park, bigpark: park, factory, station, hospital,
      stadium, tvtower, firestation, police, clinic, mall, port, airport, powerplant, university, industry,
      centralpark, big, needle, latticetower, skyspire,
    })[b.kind]?.(B, vb);
  }
  m = B.build();
  cache.set(key, m);
  return m;
}

// Height of a building, for the grow-in animation.
export function modelHeight(b) {
  return b.kind === 'house' || b.kind === 'big' ? b.floors * FLOOR_H + 0.3 : 1;
}
