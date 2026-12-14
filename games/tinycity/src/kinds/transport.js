// Transport: stations, the rail terminal, the bus station, airports, ports, the marina, ships, the bridge, the lighthouse.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  FLOOR_H, pick, look, gableRoof, layout, plane, carPark, meshFence, helipad, placed, person,
  IND_TRUCKS, BRIGHT, palmTree, mix, car, bus, truck,
} from '../parts.js';
import { CAR_COLS, BUS_COLS } from '../figures.js';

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
  const R = 0.66, y0 = 0.4, hall = new B.three.CylinderGeometry(R, R, 6.6, 16, 1, true, -Math.PI / 2, Math.PI);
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
  B.add('glass', new B.three.CircleGeometry(0.28, 16, 0, Math.PI), '#bcd6ea', -0.4, 0.62, 1.405); // arched window over the doors
  B.box('plain', 0.6, 0.36, 0.01, -0.4, 0, 1.405, '#3a2a20');
  B.box('wall', 0.4, 1.7, 0.4, 2.6, 0, 1.05, brick, { cell: 0.2, floorH: 0.34 });         // clock tower
  B.pyramid(0.32, 0.4, 2.6, 1.7, 1.05, '#4b5560');
  for (const [dx, dz, r] of [[0, 0.205, 0], [0.205, 0, Math.PI / 2]]) B.add('plain', new B.three.CircleGeometry(0.11, 14), '#fafafa', 2.6 + dx, 1.4, 1.05 + dz, r);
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

defineKind('station', { name: 'Train station', lot: 'paved', model: station });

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

defineKind('port', {
  name: (b) => ({ 4: 'Dockyard', 12: 'Harbour', 21: 'Harbour' })[b.w * b.h],
  lot: 'paved',
  model: port,
});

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

defineKind('airport', {
  name: (b) => ({ 21: 'Airfield', 35: 'Airport', 49: 'Airport', 77: 'International airport' })[b.w * b.h],
  fence: { gate: 1.4, booth: true },
  visitors: 10,
  visitArea: (b) => { const depth = b.w === 7 ? b.h : b.w; return [0, depth / 2 - 0.7, 6.4, 1.2]; }, // the street side, not the runways
  model: airport,
});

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

defineKind('railterminal', {
  name: 'Rail terminal',
  fence: { gate: 1.2, rail: 0.7, depth: 3 }, // the station core only; gaps where the line runs through
  model: railterminal,
});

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

defineKind('lighthouse', { lot: 'paved', model: lighthouse });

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

defineKind('suspensionbridge', { name: 'Suspension bridge', model: suspensionbridge });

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

defineKind('cruise', { landmark: false, model: cruise });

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
  B.add('plain', new B.three.CircleGeometry(0.1, 14), '#f4f1ea', 1.2, 0.38, -0.895);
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

defineKind('busstation', { name: 'Bus station', visitors: 7, model: busstation });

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

defineKind('marina', { name: 'Marina', model: marina });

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

defineKind('seaport', { name: 'Seaport', model: seaport });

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
      B.add('plain', new B.three.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f2f0ea', x, 0.17, 0); // dome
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

defineKind('ship', { landmark: false, model: ship });
