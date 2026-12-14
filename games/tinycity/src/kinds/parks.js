// Parks and attractions: parks, playgrounds, the zoo, the amusement and water parks, the Ferris wheel, the circus, the club.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  pick, crowd, gableRoof, layout, carPark, placed, fig, person, BRIGHT, BLOOMS, flowerBed, bench,
  lounger, parasol, cafeTable, rnd01, flowerPot, zooTree, drawPath, parkTree, palmTree, mix,
  perimeterFence, seated, car, kiosk, foodCart, elephant, giraffe, zebra, lion, alligator, monkey,
  gorilla, rhino, leopard, seaLion, penguin, horse,
} from '../parts.js';
import * as F from '../figures.js';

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
    if (B.biome === 'beach' || B.biome === 'desert') palmTree(B, x * 0.82, z * 0.82, 0.4 + rnd01(v, i + 40) * 0.15); // fronds reach 0.29: keep them in the lot
    else parkTree(B, x, z, rnd01(v, i + 20), 0.85 + rnd01(v, i + 30) * 0.3, B.biome === 'snow');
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

defineKind('park', {
  landmark: false,
  rec: true,
  stat: 'Parks',
  visitors: 3,
  amenities: { gym: 1, off: (x, z) => Math.abs(x) < 0.32 || Math.abs(z) < 0.32 },
  snowmen: 2,
  model: park,
});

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

defineKind('centralpark', {
  name: 'Central park',
  rec: true,
  stat: 'Parks',
  visitors: 16,
  amenities: { kiosk: 2, gym: 1 },
  snowmen: 4,
  model: centralpark,
});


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

defineKind('bigpark', {
  name: 'Big park',
  rec: true,
  stat: 'Parks',
  visitors: 5,
  amenities: { kiosk: 1, gym: 1 },
  snowmen: 3,
  model: bigpark,
});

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
defineKind('playground', {
  landmark: false,
  rec: true,
  stat: 'Playgrounds',
  visitors: 4,
  snowmen: 1,
  model: playground,
});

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

defineKind('ferriswheel', { name: 'Ferris wheel', model: ferriswheel });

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

defineKind('amusementpark', {
  name: 'Amusement park',
  visitors: 20,
  keepOut: (x, z) => (z < -0.75 && x < 1.35) || (x < -0.7 && z > 1.95 && z < 2.75) || (x < -2.9 && z > 1.9), // under the coasters
  amenities: { kiosk: 4 },
  model: amusementpark,
});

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

defineKind('waterpark', {
  name: 'Water park',
  fence: { gate: 1, picket: true },
  visitors: 12,
  swimmers: 18,
  amenities: { kiosk: 2 },
  model: waterpark,
});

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

defineKind('zoo', { name: 'Zoo', amenities: { kiosk: 2 }, model: zoo });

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

defineKind('club', { name: 'Club', swimmers: 4, model: club });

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

defineKind('forestpark', {
  name: 'Forest park',
  rec: true,
  stat: 'Parks',
  visitors: 10,
  amenities: { kiosk: 1, gym: 1 },
  snowmen: 3,
  model: forestpark,
});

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

defineKind('botanicgarden', {
  name: 'Botanical garden',
  rec: true,
  stat: 'Parks',
  visitors: 12,
  amenities: { kiosk: 1 },
  snowmen: 2,
  model: botanicgarden,
});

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

defineKind('lakepark', {
  name: 'Lake park',
  rec: true,
  stat: 'Parks',
  visitors: 12,
  amenities: { kiosk: 2, gym: 1 },
  snowmen: 3,
  model: lakepark,
});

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

defineKind('circus', { name: 'Circus', visitors: 5, model: circus });
