// Civic buildings: town halls, schools, libraries, clinics and hospitals, fire and police stations, post offices, museums, theatres, universities, churches, cemeteries, water towers.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  FLOOR_H, pick, look, gableRoof, layout, fig, person, BRIGHT, mix, car, van, bus, fireEngine,
} from '../parts.js';
import * as F from '../figures.js';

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
  B.add('plain', new B.three.CircleGeometry(0.1, 14), '#6a8fc0', 0.642, 0.42, -0.06, Math.PI / 2); // rose window
  B.add('plain', new B.three.CircleGeometry(0.035, 10), '#e6c95a', 0.644, 0.42, -0.06, Math.PI / 2);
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
  B.add('plain', new B.three.CircleGeometry(0.06, 12), '#6a8fc0', 0.55, 0.72, 0.152); // round window
  B.box('plain', 0.5, 0.012, 0.2, -0.2, 0, 0.36, '#d9cdb0');                       // path
  for (const x of [-0.75, 0.9]) { B.cyl(0.015, 0.02, 0.06, x, 0, 0.3, '#5a3c2a', 5); B.pyramid(0.07, 0.36, x, 0.05, 0.3, '#2f5a3a', 6); }
}

defineKind('church', { stat: 'Churches', lot: 'paved', model: church });

defineKind('parish', { name: 'Parish church', landmark: false, stat: 'Churches', lot: 'paved', model: church });

// Town hall on 2x1 tiles: a columned front, a clock cupola and a flag.
function townhallSmall(B, b) {
  const stone = '#efe6d2', trim = '#c9bfa8';
  B.box('wall', 1.6, 0.66, 0.56, 0, 0, -0.12, stone, { cell: 0.2, floorH: 0.33 });
  B.box('plain', 1.64, 0.05, 0.6, 0, 0.66, -0.12, trim);
  portico(B, 0, 0.16, 0.56, 0.42, 4, stone, trim);
  B.box('plain', 0.3, 0.2, 0.3, 0, 0.71, -0.12, stone);                            // cupola base
  B.add('plain', new B.three.CircleGeometry(0.06, 12), '#f4f1ea', 0, 0.81, 0.032);  // clock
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
  B.add('plain', new B.three.CircleGeometry(0.06, 12), '#f4f1ea', 0.1, H - 0.08, -0.308);  // clock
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
  B.add('plain', new B.three.CircleGeometry(0.05, 12), '#f4f1ea', -0.4, 0.55, 0.183); // clock
  B.box('plain', 0.78, 0.012, 0.88, 0.58, 0, 0, '#d9c7a0');                         // yard
  B.box('plain', 0.5, 0.004, 0.012, 0.58, 0.012, 0, '#f2f2ee');                      // court line
  B.box('plain', 0.02, 0.28, 0.02, 0.92, 0, 0, '#888');                              // hoop
  B.box('plain', 0.012, 0.08, 0.12, 0.9, 0.26, 0, '#f2f2ee');
  B.box('plain', 0.015, 0.7, 0.015, 0.3, 0, 0.38, '#999');                           // flagpole
  B.box('plain', 0.14, 0.09, 0.01, 0.37, 0.6, 0.38, '#2e9c61');
  bus(B, -0.5, 0.38, '#f2c43d', Math.PI / 2);                                        // school bus
}

defineKind('school', { stat: 'Schools', lot: 'paved', visitors: 10, model: school });

defineKind('localschool', {
  name: 'Neighbourhood school',
  landmark: false,
  stat: 'Schools',
  lot: 'paved',
  visitors: 10,
  model: school,
});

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

defineKind('library', { stat: 'Libraries', lot: 'paved', model: library });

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

defineKind('clinic', { stat: 'Hospitals and clinics', lot: 'paved', model: clinic });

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

defineKind('townhall', {
  name: (b) => ({ 1: 'Town hall', 2: 'Town hall', 4: 'City hall', 9: 'Town hall palace' })[b.w * b.h],
  lot: 'paved',
  model: townhall,
});

// Columns with a pediment in front of a facade at z, centred on x.
function portico(B, x, z, width, colH, n, stone, trim) {
  B.box('plain', width + 0.1, 0.06, 0.34, x, 0, z + 0.12, trim);                 // steps
  B.box('plain', width + 0.04, 0.04, 0.3, x, 0.06, z + 0.1, trim);
  for (let i = 0; i < n; i++) B.cyl(0.03, 0.034, colH, x - width / 2 + 0.05 + (i * (width - 0.1)) / (n - 1), 0.1, z + 0.18, '#faf6ee', 8);
  B.box('plain', width + 0.04, 0.07, 0.3, x, 0.1 + colH, z + 0.1, stone);       // entablature
  gableRoof(B, { w: width + 0.06, d: 0.3, h: 0.2, ridge: 'z' }, x, 0.17 + colH, z + 0.1, stone);
  B.add('plain', new B.three.CircleGeometry(0.05, 14), '#f4f1ea', x, 0.24 + colH, z + 0.255); // clock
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

defineKind('hospital', {
  stat: 'Hospitals and clinics',
  lot: 'paved',
  visitors: 8,
  keepOut: (x, z) => Math.hypot(x - 0.4, z - 0.55) < 0.45 || (x > 0.66 && z < 0.12), // the helipad and the ambulance bay
  model: hospital,
});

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

defineKind('firestation', { name: 'Fire station', stat: 'Fire stations', lot: 'paved', model: firestation });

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


defineKind('police', { name: 'Police station', stat: 'Police stations', lot: 'paved', model: police });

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

defineKind('postoffice', { name: 'Post office', stat: 'Post offices', lot: 'paved', model: postoffice });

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

defineKind('university', { stat: 'Universities', visitors: 18, model: university });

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

defineKind('cemetery', { visitors: 2, model: cemetery });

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


defineKind('watertower', {
  name: 'Water tower',
  landmark: false,
  stat: 'Water towers',
  lot: 'paved',
  model: watertower,
});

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
  B.add('plain', new B.three.SphereGeometry(0.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    pick(['#5f8f87', '#8a9aa6', '#b88a4a'], b.v), 0, 0.85, -0.28);               // dome
  B.box('plain', 0.02, 0.12, 0.02, 0, 1.15, -0.28, '#d8b74a');
  for (const x of [-0.6, 0.6]) B.box('plain', 0.12, 0.3, 0.01, x, 0.18, 0.23, pick(BRIGHT, b.v, 4)); // banners
}

defineKind('museum', { stat: 'Museums', visitors: 3, model: museum });

function theatre(B, b) {
  B.box('plain', 1.84, 0.12, 1.64, 0, 0, 0, '#d8d2c6');                         // podium
  for (let i = 0; i < 3; i++) B.box('plain', 1.2, 0.1 - i * 0.035, 0.1, 0, 0, 0.87 + i * 0.05, '#c9c2b4');
  B.box('glass', 1.1, 0.3, 0.4, 0, 0.12, 0.5, '#d6ecf5', { cell: 0.2, floorH: 0.3 }); // foyer
  // Three white shell roofs stepping down towards the front, glazed on their open side.
  for (const [r, z] of [[0.56, -0.4], [0.46, -0.02], [0.36, 0.3]]) {
    const shell = new B.three.SphereGeometry(r, 16, 8, Math.PI, Math.PI, 0, Math.PI / 2).scale(1, 1.6, 1);
    B.add('plain', shell, '#f4f2ec', 0, 0.12, z);
    const face = new B.three.CircleGeometry(r * 0.98, 16, 0, Math.PI).scale(1, 1.6, 1);
    B.add('plain', face, '#9fc3d8', 0, 0.12, z);
  }
}

defineKind('theatre', { model: theatre });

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
  for (const s of [-1, 1]) B.add('plain', new B.three.CircleGeometry(0.2, 18), glassC, cx + s * 1.352, H * 0.6, tz, s * Math.PI / 2);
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
  B.add('plain', new B.three.CircleGeometry(0.28, 20), glassC, cx, H * 0.78, fz + 0.205);           // rose window
  B.add('plain', new B.three.CircleGeometry(0.09, 12), '#e6c95a', cx, H * 0.78, fz + 0.207);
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

defineKind('cathedral', { name: 'Cathedral', stat: 'Churches', visitors: 16, model: cathedral });
