// Homes and farms: houses (cottage, block, apartment, tower by floors), big blocks, family and L houses, mansions, farms, wells.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  FLOOR_H, AWNINGS, pick, look, gableRoof, placed, figD, fig, person, flowerBed, bench, shopFront,
  cafeTable, rnd01, bush, flowerPot, lowFence, mix, car, dog, cat, tvAerial,
} from '../parts.js';
import * as F from '../figures.js';
import { CAR_COLS, hashN } from '../figures.js';

const HOUSE_WALLS = ['#f3e6cf', '#f6d7b0', '#e9eef2', '#f2c9a0', '#dfe8cf', '#f7efe3', '#ecd2bd', '#f4f0d8'];
const ROOFS = ['#c2553a', '#a8452f', '#6f4e37', '#46617d', '#8b3a3a', '#5c6b73', '#b5651d', '#7a5a8c'];
const BLOCK_WALLS = ['#e7dccb', '#d4c8b6', '#d9a88a', '#c58c6c', '#bcc6cc', '#e2d4b7', '#b6c5b4', '#e8c39e'];
const GLASS = ['#9cc7e6', '#8fb3c9', '#a8d4dc', '#7f9fb8', '#b9cbdb', '#8ec2b5', '#a9b9e0'];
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
  if (mix(v + 21) % 3 === 0) tvAerial(B, jx + w * 0.2, h + 0.2, jz, (mix(v + 22) % 8) * 0.4); // a TV aerial on the ridge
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

defineKind('farm', { landmark: false, plain: true, stat: 'Farms', model: farm });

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


defineKind('house', {
  landmark: false,
  plain: true,
  stat: (b) => [b.floors <= 2 ? 'Houses' : b.floors < 15 ? 'Apartment blocks' : 'Skyscrapers', ...(b.comm ? ['Shops and markets'] : [])],
  key: (b) => { const f = b.floors, style = f <= 2 ? 'h' : f <= 5 ? 'b' : f <= 14 ? 'a' : 't'; return `${style}|${f}|${b.v % 64}|${b.comm ? 1 : 0}`; },
  model: (B, b) => { const f = b.floors; if (f <= 2) house(B, b); else if (f <= 5) block(B, b); else if (f <= 14) apartment(B, b); else tower(B, b); },
});

function well(B) {
  B.cyl(0.18, 0.2, 0.14, 0, 0, 0, '#a7a29a', 12);
  B.cyl(0.14, 0.14, 0.02, 0, 0.12, 0, '#3f77a8', 12);
  B.box('plain', 0.03, 0.34, 0.03, -0.17, 0, 0, '#6b4a33');
  B.box('plain', 0.03, 0.34, 0.03, 0.17, 0, 0, '#6b4a33');
  B.gable(0.44, 0.14, 0.3, 0, 0.34, 0, '#a8452f');
}


defineKind('well', { model: well });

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

defineKind('big', {
  landmark: false,
  plain: true,
  stat: 'Apartment blocks',
  lot: 'paved',
  key: (b) => `big|${b.w}|${b.floors}|${b.v % 64}|${b.comm ? 1 : 0}`,
  model: big,
});

// Pets and gardens, to scale with a person (0.09): a dog about a third as tall.
function dogHouse(B, x, z, rot, c) {
  placed(B, x, z, rot, () => {
    B.box('plain', 0.07, 0.045, 0.06, 0, 0, 0, c);
    gableRoof(B, { w: 0.07, d: 0.08, h: 0.03, ridge: 'z' }, 0, 0.045, 0, '#7a3a2a');
    B.box('plain', 0.002, 0.03, 0.024, 0.036, 0, 0, '#2b2420');                             // door
  });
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

defineKind('house2', {
  landmark: false,
  plain: true,
  stat: 'Houses',
  key: (b) => `house2|${b.v % 64}|${b.floors}|${house2Deep(b) ? 'deep' : 'wide'}`,
  model: house2,
});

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

// A pavilion roof: four slopes up to one point over a w x d footprint, eaves at y.
function hipRoof(B, w, d, rise, x, y, z, color) {
  const g = new B.three.ConeGeometry(Math.SQRT1_2, rise, 4);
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

defineKind('lhouse', {
  landmark: false,
  plain: true,
  stat: 'Houses',
  key: (b) => `lhouse|${b.v % 64}|${b.floors}|${lhouseCut(b).join(',')}`,
  model: lhouse,
});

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

defineKind('mansion', { landmark: false, plain: true, stat: 'Houses', model: mansion });
