// Shops and hotels: stores, markets, malls, supermarkets, restaurants, bars, clothes shops, car dealers, gyms, gas stations, kombini, drugstores, hotels, plazas, parking lots.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  FLOOR_H, AWNINGS, pick, crowd, layout, carPark, placed, person, BRIGHT, bench, shopFront,
  cafeTable, flowerPot, hotelFloors, mix, pixelText, seated, car, truck,
} from '../parts.js';
import * as F from '../figures.js';
import { CAR_COLS, hashN } from '../figures.js';

// The town's first shop: a general store with a tall false front and a big sign over
// a covered porch, barrels and crates of goods outside. Wider and lower than the
// shop-houses (house + comm) so the two don't read as the same building.
function store(B, b) {
  const v = b.v, w = 0.86, d = 0.56, z = -0.14, h = FLOOR_H * 1.3, front = z + d / 2;
  B.box('plain', 1, 0.004, 0.36, 0, 0, 0.32, '#cfc9bd');                             // paved front
  B.box('wall', w, h, d, 0, 0, z, '#d9b98c', { cell: 0.22, floorH: h });
  B.gable(w + 0.06, 0.16, d + 0.06, 0, h, z, '#6f4e37');
  B.box('wall', w + 0.04, h + 0.2, 0.04, 0, 0, front + 0.02, '#c98f5a', { cell: 0.22, floorH: h + 0.2 }); // false front
  B.box('plain', w + 0.08, 0.03, 0.06, 0, h + 0.2, front + 0.02, '#7a4b2c');           // its cornice
  B.box('plain', w * 0.8, 0.14, 0.012, 0, h - 0.02, front + 0.046, '#f4ead2');         // big sign
  for (let k = 0; k < 5; k++) B.box('plain', 0.08, 0.05, 0.006, -0.24 + k * 0.12, h + 0.025, front + 0.055, pick(['#2f5d8a', '#a8452f'], v, k));
  B.box('glass', 0.24, 0.2, 0.012, -0.24, 0.05, front + 0.046, '#bfe0ef', { cell: 0.12 }); // windows and door
  B.box('glass', 0.24, 0.2, 0.012, 0.24, 0.05, front + 0.046, '#bfe0ef', { cell: 0.12 });
  B.box('plain', 0.12, 0.24, 0.012, 0, 0, front + 0.046, '#5a3a26');
  B.box('plain', w + 0.04, 0.02, 0.2, 0, FLOOR_H * 0.95, front + 0.12, '#8a5a3a');       // porch roof
  for (const x of [-0.42, 0, 0.42]) B.box('plain', 0.025, FLOOR_H * 0.95, 0.025, x, 0, front + 0.21, '#7a4b2c');
  for (let k = 0; k < 2; k++) B.cyl(0.035, 0.035, 0.08, -0.34 + k * 0.08, 0.004, front + 0.32, '#8a5a3a', 10); // barrels
  for (let k = 0; k < 3; k++)                                                          // crates of produce
    B.box('plain', 0.07, 0.05, 0.06, 0.16 + k * 0.08, 0.004, front + 0.32, pick(['#e2574c', '#f2c43d', '#78b443', '#e9a23b'], v, k * 2 + 1));
  person(B, -0.08, front + 0.36, v + 5, 0.004);
}

defineKind('store', { landmark: false, plain: true, stat: 'Shops and markets', lot: 'paved', model: store });

function plaza(B) {
  B.cyl(0.36, 0.38, 0.08, 0, 0, 0, '#bdb5a6', 16);
  B.cyl(0.32, 0.32, 0.02, 0, 0.07, 0, '#5aa6d6', 16);
  B.cyl(0.04, 0.05, 0.26, 0, 0.08, 0, '#cfc8ba', 8);
  B.cyl(0.12, 0.05, 0.04, 0, 0.3, 0, '#cfc8ba', 10);
  for (const [x, z, r] of [[0.42, 0, 0], [-0.42, 0, 0], [0, 0.42, Math.PI / 2], [0, -0.42, Math.PI / 2]]) {
    B.box('plain', 0.04, 0.05, 0.16, x, 0, z, '#7a5a40', { rot: r });
  }
}

defineKind('plaza', { landmark: false, lot: 'paved', visitors: 6, snowmen: 1, model: plaza });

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

defineKind('gasstation', { name: 'Gas station', landmark: false, stat: 'Gas stations', model: gasstation });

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

defineKind('kombini', { name: 'Kombini', landmark: false, stat: 'Kombini', model: kombini });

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

defineKind('drugstore', { name: 'Drugstore', landmark: false, stat: 'Drugstores', model: drugstore });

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
  const barrel = new B.three.CylinderGeometry(0.32, 0.32, W - (mega ? 2.0 : 1.7), 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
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

defineKind('mall', { stat: 'Shops and markets', lot: 'paved', visitors: 14, model: mall });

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

defineKind('market', { name: 'Market hall', stat: 'Shops and markets', visitors: 6, model: market });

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

defineKind('parkinglot', { name: 'Parking lot', landmark: false, model: parkinglot });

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

defineKind('supermarket', { landmark: false, stat: 'Supermarkets', visitors: 4, model: supermarket });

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

defineKind('spahotel', { name: 'Spa hotel', visitors: 6, swimmers: 5, model: spahotel });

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

defineKind('restaurant', { landmark: false, stat: 'Restaurants', model: restaurant });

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

defineKind('gym', { landmark: false, stat: 'Gyms', model: gym });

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
    for (const s of [-1, 1]) B.box('plain', 0.012, 0.22, 0.012, x + s * 0.11, 0, row + 0.085, '#6b4a33'); // front posts: the awning no longer floats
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

defineKind('bar', { landmark: false, stat: 'Bars', model: bar });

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

defineKind('clothes', { landmark: false, stat: 'Clothes shops', model: clothes });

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

defineKind('cardealer', { landmark: false, stat: 'Car dealers', visitors: 2, model: cardealer });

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

defineKind('hotel', {
  name: 'Hotel',
  landmark: false,
  stat: 'Hotels',
  visitors: 4,
  height: (b) => hotelFloors(b) * FLOOR_H + 0.4,
  model: hotel,
});
