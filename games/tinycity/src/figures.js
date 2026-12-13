// People, vehicles and animals: each is defined once, here, and drawn both by the
// building models (models.js, merged into each building) and by the street life
// (renderer.js: traffic, people on the pavements and beaches, farm animals).
// To change how a figure looks everywhere, change it here.
//
// Sizes are in tiles; a person is 0.09 tall (about 1.7 m), so a tile is about 19 m.
// Vehicles face +z in their own frame, animals face +x; both stand on y.
//
// A figure draws into D, a drawer:
//   D.box(w, h, d, x, y, z, color, rot)   a box standing on y, turned rot about y
//   D.cyl(rt, rb, h, x, y, z, color)      a cylinder standing on y
//   D.sphere(r, x, y, z, color)           a ball centred on y
//   D.beam(x1, y1, z1, x2, y2, z2, r, color)  a thin bar between two points
//   D.at(x, z, rot, fn)                   draws what fn draws moved to (x, z), turned rot

// ------------------------------------------------------------- palettes

export const SHIRTS = ['#e2574c', '#3a78c2', '#f2c43d', '#3aa776', '#f08a3c', '#9b6fd1', '#f2f2ee', '#2b3440'];
export const SKIN = ['#f2d6b8', '#e0b48a', '#c99a72', '#8d5a3a', '#5e3b25'];
export const LEGS = ['#2b3440', '#3a3f45', '#4a5a7a', '#6b4f3a'];
export const HELMETS = ['#d9302a', '#f2f2ee', '#2b2b2b', '#3a78c2'];
export const CAR_COLS = ['#e2574c', '#3d8fd1', '#f0f0f0', '#2d2d2d', '#f0a430', '#7a8ea0', '#4caf7a', '#7a4fa0'];
export const BUS_COLS = ['#f2c43d', '#d9433a', '#3a78c2', '#2e8b57', '#f08a3c'];
export const HORSE_COATS = ['#6b4a33', '#3b2a20', '#8a5a3a', '#d9c7a8', '#f2f2ee'];

export const hashN = (n, s) => (Math.imul(n ^ Math.imul(s + 1, 2654435761), 40503) >>> 0);
const pickN = (arr, n, s) => arr[hashN(n >>> 0, s) % arr.length];

// ------------------------------------------------------------- sizes

// The parameters most likely to be tuned. Everything else in a figure follows them.
export const SIZE = {
  person: { legs: [0.022, 0.04, 0.014], body: [0.026, 0.035, 0.016], head: 0.017 },
  wheel: { color: '#1d1f22', hub: '#8a8f94' },
  car: { w: 0.13, l: 0.24, h: 0.045, cabin: [0.11, 0.045, 0.12], wheel: 0.017 },
  van: { w: 0.12, l: 0.28, h: 0.1, wheel: 0.018 },
  bus: { w: 0.15, l: 0.6, h: 0.16, wheel: 0.022 },
  truck: { w: 0.12, l: 0.42, h: 0.13, wheel: 0.02 },
  fireEngine: { w: 0.17, l: 0.32, h: 0.12, wheel: 0.024 },
  motorbike: { l: 0.08, wheel: 0.014 },
  raceCar: { w: 0.065, l: 0.15, wheel: 0.014 },
  kart: { w: 0.05, l: 0.08, wheel: 0.01 },
};
const GLASS = '#2b3440';

// ------------------------------------------------------------- people

export function person(D, x, z, n, y = 0, shirt) {
  n >>>= 0;
  const P = SIZE.person;
  D.box(...P.legs, x, y, z, LEGS[n & 3]);
  D.box(...P.body, x, y + P.legs[1], z, shirt || pickN(SHIRTS, n, 1));
  D.box(P.head, P.head, P.head, x, y + P.legs[1] + P.body[1], z, pickN(SKIN, n, 2));
}
// Sitting on y (a seat, a step, a saddle): body and head.
export function seated(D, x, z, n, y, shirt) {
  n >>>= 0;
  const P = SIZE.person;
  D.box(P.body[0], 0.03, 0.02, x, y, z, shirt || pickN(SHIRTS, n, 1));
  D.box(P.head, P.head, P.head, x, y + 0.03, z, pickN(SKIN, n, 2));
}

// ------------------------------------------------------------- vehicles

// A pair of wheels on each axle (z positions), half-track hw, radius r, on the ground y.
function wheels(D, hw, axles, r, y, w = 0.014) {
  for (const z of axles) for (const s of [-1, 1]) D.box(w, r * 2, r * 2, s * hw, y, z, SIZE.wheel.color);
}

// The standard car: a body and a cabin on four wheels. opt.stripe and opt.bar
// (light bar colours) make a patrol car, opt.sign a taxi.
export function car(D, x, z, color, rot = 0, y = 0.012, opt = {}) {
  const C = SIZE.car, b = y + C.wheel * 0.7;
  D.at(x, z, rot, () => {
    wheels(D, C.w / 2 - 0.004, [C.l * 0.3, -C.l * 0.3], C.wheel, y);
    D.box(C.w, C.h, C.l, 0, b, 0, color);
    if (opt.stripe) D.box(C.w + 0.002, C.h * 0.4, C.l, 0, b + C.h * 0.3, 0, opt.stripe);
    D.box(...C.cabin, 0, b + C.h, -0.01, GLASS);
    if (opt.bar) { D.box(0.05, 0.016, 0.03, -0.028, b + C.h + C.cabin[1], -0.01, opt.bar[0]); D.box(0.05, 0.016, 0.03, 0.028, b + C.h + C.cabin[1], -0.01, opt.bar[1]); }
    if (opt.sign) D.box(0.05, 0.02, 0.025, 0, b + C.h + C.cabin[1], -0.01, opt.sign);
  });
}

// A van: ambulances and delivery vans. opt.stripe, opt.beacon.
export function van(D, x, z, color, rot = 0, y = 0.012, opt = {}) {
  const V = SIZE.van, b = y + V.wheel * 0.7;
  D.at(x, z, rot, () => {
    wheels(D, V.w / 2 - 0.004, [V.l * 0.3, -V.l * 0.32], V.wheel, y);
    D.box(V.w, V.h, V.l, 0, b, 0, color);
    D.box(V.w + 0.002, V.h * 0.35, 0.06, 0, b + V.h * 0.5, V.l / 2 - 0.028, GLASS);    // windscreen and side windows
    if (opt.stripe) D.box(V.w + 0.002, V.h * 0.25, V.l - 0.08, 0, b + V.h * 0.45, -0.04, opt.stripe);
    if (opt.beacon) D.box(0.06, 0.02, 0.04, 0, b + V.h, V.l / 2 - 0.05, opt.beacon);
  });
}

export function bus(D, x, z, color, rot = 0, y = 0.012) {
  const U = SIZE.bus, b = y + U.wheel * 0.6;
  D.at(x, z, rot, () => {
    wheels(D, U.w / 2 - 0.004, [U.l * 0.32, -U.l * 0.3], U.wheel, y, 0.016);
    D.box(U.w, U.h, U.l, 0, b, 0, color);
    D.box(U.w + 0.003, U.h * 0.3, U.l + 0.003, 0, b + U.h * 0.55, 0, GLASS);            // windows all round
    D.box(U.w * 0.85, 0.006, U.l * 0.8, 0, b + U.h, 0, '#f2f2ee');                       // roof units
  });
}

// A farm tractor: big wheels at the back, small at the front, a cab and an exhaust.
export function tractor(D, x, z, rot, color = '#c8372d', y = 0) {
  D.at(x, z, rot, () => {
    for (const s of [-1, 1]) {
      D.box(0.03, 0.09, 0.09, s * 0.055, y, -0.05, '#2b2b2b');                         // big rear wheels
      D.box(0.02, 0.05, 0.05, s * 0.045, y, 0.07, '#2b2b2b');                          // small front ones
    }
    D.box(0.07, 0.05, 0.16, 0, y + 0.03, 0.02, color);                                 // body and bonnet
    D.box(0.08, 0.08, 0.07, 0, y + 0.09, -0.05, color);                                // cab
    D.box(0.082, 0.04, 0.072, 0, y + 0.12, -0.05, GLASS);
    D.box(0.09, 0.01, 0.08, 0, y + 0.17, -0.05, '#2b2b2b');
    D.box(0.012, 0.05, 0.012, 0.02, y + 0.09, 0.07, '#3a3f45');                        // exhaust
  });
}

// A scarecrow on a pole: straw hat, a shirt with arms out.
export function scarecrow(D, x, z, rot, n = 0, y = 0) {
  D.at(x, z, rot, () => {
    D.box(0.012, 0.2, 0.012, 0, y, 0, '#7a5634');
    D.box(0.16, 0.012, 0.012, 0, y + 0.14, 0, '#7a5634');                              // cross bar
    D.box(0.05, 0.07, 0.03, 0, y + 0.1, 0, pickN(SHIRTS, n, 4));
    D.box(0.035, 0.035, 0.035, 0, y + 0.18, 0, '#e6cf8a');                             // sack head
    D.box(0.07, 0.008, 0.07, 0, y + 0.2, 0, '#d9b45a');                                // hat
    D.box(0.035, 0.02, 0.035, 0, y + 0.208, 0, '#d9b45a');
  });
}

// A lorry: cab in front, the box (color) behind, three axles.
export function truck(D, x, z, rot, color, y = 0) {
  const T = SIZE.truck, b = y + T.wheel * 0.7;
  D.at(x, z, rot, () => {
    wheels(D, T.w / 2 - 0.004, [0.15, -0.08, -0.15], T.wheel, y, 0.016);
    D.box(T.w, 0.11, 0.1, 0, b, 0.15, '#e8e6e1');                                       // cab
    D.box(T.w + 0.002, 0.04, 0.03, 0, b + 0.06, 0.19, GLASS);
    D.box(T.w, T.h, 0.3, 0, b, -0.06, color);                                          // box
  });
}

// A forklift, forks to the front (+z): body, counterweight, mast, overhead guard and
// a driver. About 0.08 wide and 0.14 long. load: a colour to carry a pallet box.
export function forklift(D, x, z, rot, color, load, y = 0) {
  D.at(x, z, rot, () => {
    wheels(D, 0.036, [0.03, -0.035], 0.014, y, 0.012);
    D.box(0.07, 0.035, 0.09, 0, y + 0.012, 0, color);                                // body
    D.box(0.07, 0.03, 0.025, 0, y + 0.03, -0.045, '#3a3f45');                        // counterweight
    for (const s of [-1, 1]) D.box(0.006, 0.11, 0.008, s * 0.022, y + 0.012, 0.05, '#3a3f45'); // mast
    for (const s of [-1, 1]) D.box(0.008, 0.004, 0.06, s * 0.018, y + 0.006, 0.08, '#3a3f45'); // forks
    for (const s of [-1, 1]) for (const t of [-1, 1]) D.box(0.004, 0.06, 0.004, s * 0.03, y + 0.047, t * 0.03, '#2b2b2b'); // guard posts
    D.box(0.066, 0.004, 0.066, 0, y + 0.107, 0, '#2b2b2b');                          // guard roof
    D.box(0.022, 0.025, 0.02, 0, y + 0.047, -0.01, '#3a6fb0');                         // driver
    D.box(0.016, 0.016, 0.016, 0, y + 0.072, -0.01, '#e0b48a');
    if (load) D.box(0.05, 0.04, 0.05, 0, y + 0.012, 0.085, load);                      // a crate on the forks
  });
}

export function fireEngine(D, x, z, rot, ladder, y = 0.012) {
  const F = SIZE.fireEngine, b = y + F.wheel * 0.6;
  D.at(x, z, rot, () => {
    wheels(D, F.w / 2 - 0.004, [0.1, -0.1], F.wheel, y, 0.02);
    D.box(F.w, F.h, F.l, 0, b, 0, '#d9302a');
    D.box(F.w - 0.01, 0.06, 0.08, 0, b + F.h, 0.1, GLASS);                              // cab windows
    D.box(0.14, 0.02, 0.2, 0, b + F.h, -0.06, ladder ? '#d7d7d7' : '#b52a22');
    D.box(0.04, 0.025, 0.04, 0, b + F.h + 0.06, 0.1, '#3f7df0');
  });
}

// A motorbike with its rider in a helmet.
export function motorbike(D, x, z, rot, color, n, y = 0) {
  const M = SIZE.motorbike, r = M.wheel;
  D.at(x, z, rot, () => {
    for (const s of [-1, 1]) D.box(0.006, r * 2, r * 2, 0, y, s * (M.l / 2 - r), SIZE.wheel.color);
    D.box(0.012, 0.016, M.l * 0.7, 0, y + r, 0, color);
    D.box(0.02, 0.03, 0.016, 0, y + r + 0.012, -0.008, pickN(SHIRTS, n, 1));            // rider
    D.box(0.019, 0.019, 0.019, 0, y + r + 0.042, -0.004, pickN(HELMETS, n, 3));
  });
}

// Racing cars and karts, with their drivers' helmets.
export function raceCar(D, x, z, rot, color, y = 0.012) {
  const R = SIZE.raceCar;
  D.at(x, z, rot, () => {
    wheels(D, R.w / 2 + 0.004, [R.l * 0.33, -R.l * 0.33], R.wheel, y);
    D.box(R.w * 0.7, 0.022, R.l, 0, y + 0.006, 0, color);
    D.box(R.w * 0.5, 0.012, 0.04, 0, y + 0.028, 0, GLASS);                              // cockpit
    D.box(0.016, 0.016, 0.016, 0, y + 0.03, -0.005, '#f2f2ee');                          // helmet
    D.box(R.w + 0.02, 0.008, 0.03, 0, y + 0.04, -R.l / 2 + 0.01, '#222');              // rear wing
  });
}
export function kart(D, x, z, rot, color, helmet, y = 0) {
  const K = SIZE.kart;
  D.at(x, z, rot, () => {
    wheels(D, K.w / 2 + 0.004, [0.03, -0.03], K.wheel, y, 0.012);
    D.box(K.w, 0.012, K.l, 0, y + 0.006, 0, color);
    D.box(0.026, 0.03, 0.022, 0, y + 0.015, -0.01, GLASS);                              // driver
    D.sphere(0.016, 0, y + 0.058, -0.01, helmet);
  });
}

// ------------------------------------------------------------- animals

// Farm animals. A horse can carry a rider (n: who).
export function cow(D, x, z, rot, color, y = 0) {
  D.at(x, z, rot, () => {
    D.box(0.066, 0.04, 0.028, 0, y, 0, '#3b332c');                                      // legs
    D.box(0.11, 0.045, 0.055, 0, y + 0.033, 0, color);
    D.box(0.033, 0.033, 0.033, 0.066, y + 0.05, 0, '#2f2a25');                          // head
  });
}
export function horse(D, x, z, rot, coat, rider, y = 0) {
  D.at(x, z, rot, () => {
    D.box(0.075, 0.048, 0.026, 0, y, 0, coat);                                          // legs
    D.box(0.1, 0.038, 0.034, 0, y + 0.046, 0, coat);
    D.box(0.026, 0.04, 0.022, 0.06, y + 0.068, 0, coat);                                // neck
    D.box(0.04, 0.02, 0.02, 0.078, y + 0.095, 0, coat);                                 // head
    if (rider !== undefined) seated(D, -0.005, 0, rider, y + 0.084);
  });
}
export function dog(D, x, z, rot, c = '#8a5a3a', y = 0) {
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) D.box(0.008, 0.015, 0.016, sx * 0.016, y, 0, '#3a2a20');
    D.box(0.05, 0.018, 0.018, 0, y + 0.014, 0, c);
    D.box(0.02, 0.018, 0.016, 0.03, y + 0.024, 0, c);                                   // head
    D.box(0.012, 0.008, 0.01, 0.045, y + 0.024, 0, '#2b2b2b');                           // snout
    D.beam(-0.025, y + 0.028, 0, -0.04, y + 0.045, 0, 0.003, c);                         // tail
  });
}
export function cat(D, x, z, rot, c = '#d9852f', y = 0) {
  D.at(x, z, rot, () => {
    D.box(0.03, 0.012, 0.012, 0, y + 0.004, 0, c);
    D.box(0.013, 0.013, 0.013, 0.018, y + 0.012, 0, c);                                 // head
    for (const sz of [-1, 1]) D.box(0.004, 0.006, 0.004, 0.018, y + 0.025, sz * 0.004, c); // ears
    D.beam(-0.015, y + 0.01, 0, -0.022, y + 0.035, 0, 0.002, c);                         // tail up
  });
}

// Zoo animals.
export function elephant(D, x, z, rot, s = 1, y = 0) {
  const g = '#8f9196';
  D.at(x, z, rot, () => {
    D.box(0.3 * s, 0.12 * s, 0.16 * s, 0, y + 0.07 * s, 0, g);                          // body
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.05 * s, 0.08 * s, 0.05 * s, sx * 0.1 * s, y, sz * 0.05 * s, g);
    D.box(0.09 * s, 0.1 * s, 0.1 * s, 0.18 * s, y + 0.09 * s, 0, g);                     // head
    for (const sz of [-1, 1]) D.box(0.03 * s, 0.09 * s, 0.07 * s, 0.15 * s, y + 0.09 * s, sz * 0.08 * s, '#9fa1a6'); // ears
    D.beam(0.23 * s, y + 0.11 * s, 0, 0.27 * s, y + 0.01 * s, 0, 0.018 * s, g);         // trunk
    for (const sz of [-1, 1]) D.beam(0.22 * s, y + 0.08 * s, sz * 0.03 * s, 0.29 * s, y + 0.06 * s, sz * 0.035 * s, 0.008 * s, '#fbfaf4'); // white tusks
    D.beam(-0.15 * s, y + 0.15 * s, 0, -0.18 * s, y + 0.06 * s, 0, 0.006 * s, g);       // tail
  });
}
export function giraffe(D, x, z, rot, y = 0) {
  const c = '#e0aa4a', spot = '#8a5a2a';
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.018, 0.12, 0.018, sx * 0.05, y, sz * 0.025, c);
    D.box(0.15, 0.06, 0.07, 0, y + 0.12, 0, c);                                         // body
    D.beam(0.06, y + 0.16, 0, 0.11, y + 0.3, 0, 0.018, c);                               // neck
    D.box(0.06, 0.03, 0.03, 0.13, y + 0.295, 0, c);                                     // head
    for (const sz of [-1, 1]) D.box(0.006, 0.02, 0.006, 0.11, y + 0.325, sz * 0.008, spot); // horns
    for (const [px, pz] of [[-0.04, 0.036], [0.03, 0.036], [-0.01, -0.036], [0.045, -0.036]]) D.box(0.03, 0.025, 0.002, px, y + 0.14, pz, spot);
    D.box(0.1, 0.002, 0.04, 0, y + 0.181, 0, spot);
  });
}
export function zebra(D, x, z, rot, y = 0) {
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.016, 0.045, 0.016, sx * 0.045, y, sz * 0.022, '#f2f2ee');
    D.box(0.13, 0.045, 0.055, 0, y + 0.045, 0, '#f2f2ee');
    D.box(0.05, 0.035, 0.03, 0.08, y + 0.07, 0, '#f2f2ee');                             // head
    for (let k = 0; k < 5; k++) D.box(0.008, 0.047, 0.057, -0.05 + k * 0.025, y + 0.044, 0, '#1b1b1b'); // stripes
    D.box(0.02, 0.01, 0.012, 0.065, y + 0.09, 0, '#1b1b1b');                            // mane
  });
}
export function lion(D, x, z, rot, male, y = 0) {
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.014, 0.035, 0.014, sx * 0.04, y, sz * 0.018, '#c98e3a');
    D.box(0.12, 0.035, 0.045, 0, y + 0.035, 0, '#c98e3a');
    if (male) D.box(0.045, 0.055, 0.06, 0.065, y + 0.035, 0, '#7a4a22');               // mane
    D.box(0.035, 0.03, 0.032, 0.085, y + 0.05, 0, '#d39a48');                           // head
    D.beam(-0.06, y + 0.06, 0, -0.1, y + 0.03, 0, 0.004, '#c98e3a');                     // tail
  });
}
export function alligator(D, x, z, rot, y) {               // half in the water: y is the water surface
  const c = '#4a5a32';
  D.at(x, z, rot, () => {
    D.box(0.12, 0.025, 0.05, 0, y - 0.012, 0, c);
    D.box(0.07, 0.015, 0.03, 0.09, y - 0.008, 0, c);                                    // snout
    D.box(0.1, 0.015, 0.025, -0.1, y - 0.01, 0, c);                                     // tail
    for (const sz of [-1, 1]) D.box(0.01, 0.01, 0.01, 0.06, y + 0.012, sz * 0.012, '#d8c040'); // eyes
    for (let k = 0; k < 4; k++) D.box(0.012, 0.008, 0.008, -0.12 + k * 0.05, y + 0.012, 0, '#3a4a28'); // ridge
  });
}
export function monkey(D, x, z, y = 0, c = '#7a5634') {    // as tall as a person, sitting up
  D.box(0.03, 0.035, 0.026, x, y, z, c);
  D.box(0.03, 0.035, 0.03, x, y + 0.03, z, c);
  D.box(0.022, 0.022, 0.022, x, y + 0.065, z, '#c99a72');                               // face
  for (const s of [-1, 1]) D.box(0.008, 0.05, 0.008, x, y + 0.015, z + s * 0.02, c);   // long arms
  D.beam(x - 0.015, y + 0.01, z, x - 0.05, y + 0.06, z, 0.004, c);                       // tail
}
export function gorilla(D, x, z, rot, y = 0) {             // a little bigger than a person, on its knuckles
  const c = '#2a2a2c';
  D.at(x, z, rot, () => {
    for (const sz of [-1, 1]) D.box(0.02, 0.045, 0.02, -0.02, y, sz * 0.02, c);        // legs
    for (const sz of [-1, 1]) D.box(0.02, 0.07, 0.02, 0.035, y, sz * 0.035, c);        // arms
    D.box(0.075, 0.06, 0.07, 0.01, y + 0.045, 0, c);                                    // body
    D.box(0.03, 0.025, 0.04, -0.01, y + 0.08, 0, '#8a8a8e');                            // silver back
    D.box(0.03, 0.03, 0.03, 0.055, y + 0.085, 0, c);                                    // head
  });
}
export function rhino(D, x, z, rot, y = 0) {
  const c = '#8a8278';
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.03, 0.045, 0.03, sx * 0.065, y, sz * 0.03, c);
    D.box(0.2, 0.07, 0.1, 0, y + 0.04, 0, c);
    D.box(0.07, 0.05, 0.06, 0.12, y + 0.05, 0, c);                                      // head
    D.cyl(0.004, 0.012, 0.04, 0.155, y + 0.075, 0, '#e8e2d4');                           // horn
    for (const sz of [-1, 1]) D.box(0.008, 0.016, 0.008, 0.1, y + 0.1, sz * 0.02, c);  // ears
  });
}
export function leopard(D, x, z, rot, y = 0) {
  const c = '#e0a84a', spot = '#3a2a1a';
  D.at(x, z, rot, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(0.01, 0.03, 0.01, sx * 0.04, y, sz * 0.014, c);
    D.box(0.11, 0.028, 0.034, 0, y + 0.03, 0, c);
    D.box(0.03, 0.026, 0.028, 0.068, y + 0.042, 0, c);                                  // head
    for (let k = 0; k < 4; k++) D.box(0.012, 0.002, 0.012, -0.035 + k * 0.022, y + 0.058, (k % 2 ? 0.008 : -0.008), spot);
    D.beam(-0.055, y + 0.04, 0, -0.11, y + 0.015, 0.02, 0.003, c);                       // long tail
  });
}
export function seaLion(D, x, z, rot, y = 0, swim = false) {
  const c = '#5a4636';
  D.at(x, z, rot, () => {
    if (swim) { D.box(0.07, 0.01, 0.025, 0, y - 0.002, 0, c); D.box(0.018, 0.02, 0.016, 0.04, y + 0.006, 0, c); return; }
    D.box(0.08, 0.022, 0.03, 0, y, 0, c);                                               // body on the rock
    D.beam(0.03, y + 0.015, 0, 0.05, y + 0.05, 0, 0.01, c);                              // raised neck
    D.box(0.024, 0.014, 0.014, 0.06, y + 0.052, 0, c);                                  // head
    for (const sz of [-1, 1]) D.box(0.02, 0.004, 0.012, 0.015, y, sz * 0.02, c);       // flippers
  });
}
export function penguin(D, x, z, y = 0) {
  D.box(0.03, 0.06, 0.03, x, y, z, '#1b2128');
  D.box(0.031, 0.04, 0.012, x, y + 0.005, z + 0.015, '#f4f4f4');                        // white front
}

// ------------------------------------------------------------- street furniture
// Placed by models (parks, stadiums, plazas: models.js → amenities) and by the
// renderer (the beach, bus stops). Each faces +z in its own frame, standing on y.

// A snack and ice-cream kiosk: a booth with a serving hatch, a counter, an awning.
export function kiosk(D, x, z, rot, n, y = 0) {
  const c = pickN(['#e2574c', '#3a78c2', '#2e8b57', '#f2c43d'], n, 1);
  D.at(x, z, rot, () => {
    D.box(0.16, 0.11, 0.12, 0, y, 0, '#f4efe6');                                   // booth
    D.box(0.12, 0.045, 0.006, 0, y + 0.05, 0.06, '#3a2a20');                         // serving hatch
    D.box(0.15, 0.008, 0.03, 0, y + 0.046, 0.07, '#c9b79a');                        // counter
    D.box(0.18, 0.012, 0.05, 0, y + 0.098, 0.082, c);                               // awning
    D.box(0.18, 0.015, 0.14, 0, y + 0.11, 0, c);                                    // roof
    D.box(0.1, 0.03, 0.006, 0, y + 0.125, 0.03, '#f4f4f4');                          // sign
  });
}

// ------------------------------------------------------------- on the water

// Boats and swimmers, drawn by the renderer on the sea and the river. y is the
// water surface; each boat lies along x (bow to +x) and floats a little into it.
// part(x, cy, z, w, h, d, c): a box centred cy above the surface.
const afloat = (D, y) => (x, cy, z, w, h, d, c) => D.box(w, h, d, x, y + cy - h / 2, z, c);

// A swimmer: shoulders flat in the water, the head (or a cap) just above it.
export function swimmer(D, x, z, rot, y, skin, cap = skin) {
  D.at(x, z, rot, () => { const p = afloat(D, y); p(0, 0.002, 0, 0.03, 0.008, 0.016, skin); p(0, 0.01, 0, 0.017, 0.017, 0.017, cap); });
}
// A jet ski with its rider and a wake behind it.
export function jetSki(D, x, z, rot, y, c, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.01, 0, 0.16, 0.03, 0.06, c);
    p(-0.02, 0.03, 0, 0.05, 0.015, 0.04, '#2b2b2b');
    seated(D, -0.015, 0, n, y + 0.03);
    p(-0.15, 0.002, 0, 0.14, 0.004, 0.035, '#e8f4fa');
  });
}
// A small sailing boat: a dinghy, a mast and one sail, a sailor at the back.
export function sailBoat(D, x, z, rot, y, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.015, 0, 0.32, 0.05, 0.1, '#f6f6f2');
    p(0.03, 0.2, 0, 0.01, 0.34, 0.01, '#d8d8d8');
    p(-0.03, 0.2, 0, 0.11, 0.26, 0.004, '#fbfaf4');
    seated(D, -0.11, 0, n, y + 0.04);
  });
}
// A fishing boat: wheelhouse, mast with a boom, the fisherman standing at the bow.
export function fishingBoat(D, x, z, rot, y, c, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.02, 0, 0.42, 0.07, 0.14, c);
    p(0, 0.056, 0, 0.4, 0.008, 0.12, '#c9a77a');
    p(-0.1, 0.1, 0, 0.12, 0.08, 0.1, '#f2f2ee');
    p(-0.04, 0.11, 0, 0.004, 0.025, 0.08, '#2b3440');
    p(0.08, 0.17, 0, 0.012, 0.22, 0.012, '#5d6b78');
    p(0.13, 0.22, 0, 0.12, 0.008, 0.008, '#5d6b78');
    person(D, 0.12, 0, n, y + 0.06);
  });
}
// A motor yacht: white hull with a coloured stripe, two decks of cabins.
export function motorYacht(D, x, z, rot, y, c, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.025, 0, 0.6, 0.07, 0.18, '#f6f6f2');
    p(0, 0.03, 0, 0.605, 0.015, 0.182, c);
    p(-0.05, 0.085, 0, 0.28, 0.05, 0.13, '#f6f6f2');
    p(-0.05, 0.09, 0, 0.284, 0.02, 0.134, '#2b3440');
    p(-0.08, 0.12, 0, 0.14, 0.02, 0.1, '#f6f6f2');
    person(D, 0.18, 0, n, y + 0.06);
  });
}
// A small ferry: dark hull, a passenger cabin, the bridge and a red funnel.
export function smallFerry(D, x, z, rot, y) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.03, 0, 0.8, 0.09, 0.22, '#2f4f6f');
    p(0.05, 0.11, 0, 0.45, 0.08, 0.19, '#f2f2ee');
    p(0.05, 0.12, 0, 0.454, 0.02, 0.194, '#2b3440');
    p(0.2, 0.18, 0, 0.12, 0.06, 0.16, '#f2f2ee');
    p(-0.1, 0.19, 0, 0.06, 0.08, 0.06, '#d9302a');
  });
}
// A wooden rowing boat with its oars and the rower.
export function rowingBoat(D, x, z, rot, y, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.012, 0, 0.18, 0.03, 0.07, '#9b6b44');
    p(0, 0.03, 0, 0.012, 0.004, 0.2, '#c9a77a');
    seated(D, 0, 0, n, y + 0.025);
  });
}
// A small motor boat with a windscreen, its driver and a wake.
export function motorBoat(D, x, z, rot, y, n) {
  D.at(x, z, rot, () => {
    const p = afloat(D, y);
    p(0, 0.015, 0, 0.24, 0.04, 0.09, '#f6f6f2');
    p(0.03, 0.045, 0, 0.004, 0.025, 0.08, '#bfe0ef');
    seated(D, -0.04, 0, n, y + 0.035);
    p(-0.15, 0.002, 0, 0.1, 0.004, 0.03, '#e8f4fa');
  });
}

// A street food or ice-cream cart: a box on two wheels with a handle and a striped
// parasol. About 0.14 by 0.08, front (serving side) +z.
export function foodCart(D, x, z, rot, n, y = 0) {
  const c = pickN(['#e2574c', '#3a78c2', '#2e8b57', '#f08aa8'], n, 1);
  D.at(x, z, rot, () => {
    wheels(D, 0.04, [-0.03], 0.018, y);
    D.box(0.13, 0.06, 0.07, 0, y + 0.025, 0, '#f4efe6');                           // cart
    D.box(0.132, 0.012, 0.072, 0, y + 0.055, 0, c);                                 // band
    D.box(0.012, 0.012, 0.05, 0.075, y + 0.06, 0, '#4a4f55');                        // handle
    D.box(0.006, 0.12, 0.006, 0, y + 0.085, 0, '#8a8f94');                           // parasol pole
    D.cyl(0, 0.08, 0.04, 0, y + 0.18, 0, c, 8);                                     // parasol
  });
}

// A public outdoor gym on a rubber pad: a pull-up frame, parallel bars, a sit-up bench.
// About 0.46 by 0.3.
export function outdoorGym(D, x, z, rot, n, y = 0) {
  const pad = pickN(['#4f7a5a', '#3f6f9a', '#a0523a', '#4f7a5a'], n, 2), kit = pickN(['#2f9a6a', '#f2c43d', '#3a78c2', '#e2574c'], n, 3), post = '#8a9096';
  D.at(x, z, rot, () => {
    const g = y + 0.004;
    D.box(0.46, 0.004, 0.3, 0, y, 0, pad);
    for (const s of [-1, 1]) D.box(0.012, 0.16, 0.012, -0.15, g, s * 0.08, post);  // pull-up frame
    D.box(0.012, 0.012, 0.172, -0.15, g + 0.155, 0, kit);
    for (const a of [-0.06, 0.06]) for (const s of [-1, 1]) D.box(0.01, 0.07, 0.01, 0.03 + a, g, s * 0.045, post); // parallel bars
    for (const s of [-1, 1]) D.box(0.14, 0.01, 0.01, 0.03, g + 0.07, s * 0.045, kit);
    D.beam(0.13, g + 0.02, 0, 0.21, g + 0.055, 0, 0.012, kit);                       // sit-up bench
    for (const a of [0.14, 0.2]) D.box(0.01, a === 0.14 ? 0.02 : 0.05, 0.03, a, g, 0, post);
  });
}

// ------------------------------------------------------------- trains

// Trains get more modern as the city grows: steam, diesel, electric, fast, then a
// bullet train. TRAINS lists them with the population each arrives at and how many
// cars long it is. One car fills a tile; trainCar draws one, facing +z, standing on
// the rails at y. role: 'head' (locomotive or driving car), 'car', or 'tail'.
export const TRAINS = [
  { type: 'steam',    at: 0,      cars: 4, body: '#7a2a24', trim: '#d8c48a', loco: '#1f2226' },
  { type: 'diesel',   at: 5000,   cars: 5, body: '#2f6b4a', trim: '#e8dfc6', loco: '#f2c43d' },
  { type: 'electric', at: 30000,  cars: 6, body: '#c9ced4', trim: '#2f5fa8', loco: '#c23b2f' },
  { type: 'fast',     at: 150000, cars: 8, body: '#f2f2ee', trim: '#d9302a', loco: '#f2f2ee' },
  { type: 'bullet',   at: 500000, cars: 10, body: '#f4f5f6', trim: '#1f4fa8', loco: '#f4f5f6' },
];
export const trainFor = (pop) => TRAINS.reduce((t, s) => (pop >= s.at ? s : t), TRAINS[0]);

const TRAIN_W = 0.28, TRAIN_L = 0.94;
function bogies(D, y, color = '#2b2b2b') {
  for (const z of [-0.3, 0.3]) {
    D.box(0.2, 0.04, 0.16, 0, y, z, color);
    for (const dz of [-0.05, 0.05]) for (const s of [-1, 1]) D.box(0.012, 0.05, 0.05, s * 0.11, y - 0.005, z + dz, SIZE.wheel.color);
  }
}
// A passenger coach: body, a window band and a roof, on two bogies.
function coach(D, T, y, h, nose = 0) {
  const b = y + 0.04, L = TRAIN_L - nose;
  bogies(D, y);
  D.box(TRAIN_W, h, L, 0, b, -nose / 2, T.body);
  D.box(TRAIN_W + 0.004, h * 0.25, L - 0.06, 0, b + h * 0.5, -nose / 2, GLASS);       // windows
  D.box(TRAIN_W + 0.006, h * 0.08, L, 0, b + h * 0.3, -nose / 2, T.trim);             // stripe
  D.box(TRAIN_W - 0.04, 0.01, L - 0.04, 0, b + h, -nose / 2, '#9aa0a6');              // roof
}
// A tapering nose (fast and bullet trains): steps getting lower and narrower.
function nose(D, T, y, h, len, steps) {
  const b = y + 0.04;
  for (let k = 0; k < steps; k++) {
    const f = 1 - (k + 1) / (steps + 1), l = len / steps;
    D.box(TRAIN_W * (0.6 + 0.4 * f), h * (0.35 + 0.65 * f), l, 0, b, TRAIN_L / 2 - len + l * (k + 0.5), T.loco);
    if (k === 0) D.box(TRAIN_W * 0.9, h * 0.2, l, 0, b + h * (0.5 + 0.3 * f), TRAIN_L / 2 - len + l * 0.5, GLASS); // windscreen
  }
  D.box(TRAIN_W * 0.62, h * 0.1, len, 0, b + h * 0.18, TRAIN_L / 2 - len / 2, T.trim);
}
export function trainCar(D, x, z, rot, T, role, y) {
  D.at(x, z, rot, () => {
    const head = role === 'head', turn = role === 'tail' && T.type !== 'steam';      // a driving car at the back too, except behind steam
    if (turn) return D.at(0, 0, Math.PI, () => trainCar(D, 0, 0, 0, T, 'head', y));
    if (T.type === 'steam') {
      if (!head) return coach(D, T, y, 0.18);
      bogies(D, y, '#c23b2f');
      D.box(TRAIN_W, 0.05, TRAIN_L, 0, y + 0.04, 0, '#2b2b2b');                         // running board
      D.box(0.2, 0.17, 0.56, 0, y + 0.09, 0.16, T.loco);                                // boiler
      for (const z of [0.0, 0.22, 0.4]) D.box(0.21, 0.02, 0.02, 0, y + 0.18, z, '#c9a227'); // brass bands
      D.box(0.07, 0.12, 0.07, 0, y + 0.26, 0.36, T.loco);                               // chimney
      D.box(0.09, 0.02, 0.09, 0, y + 0.38, 0.36, '#2b2b2b');
      D.box(0.06, 0.05, 0.08, 0, y + 0.26, 0.12, '#c9a227');                            // dome
      D.box(TRAIN_W, 0.24, 0.3, 0, y + 0.09, -0.3, T.loco);                             // cab
      D.box(TRAIN_W + 0.004, 0.07, 0.2, 0, y + 0.22, -0.3, GLASS);
      D.box(TRAIN_W + 0.02, 0.02, 0.34, 0, y + 0.33, -0.3, '#2b2b2b');
      D.box(TRAIN_W, 0.04, 0.03, 0, y + 0.05, TRAIN_L / 2 - 0.01, '#c23b2f');           // buffer beam
      D.sphere(0.03, 0, y + 0.42, 0.36, '#e8e8e8');                                     // a puff of steam
      D.sphere(0.04, 0, y + 0.48, 0.28, '#f2f2f2');
      return;
    }
    if (T.type === 'diesel' || T.type === 'electric') {
      if (!head) return coach(D, T, y, 0.2);
      bogies(D, y);
      D.box(TRAIN_W, 0.24, TRAIN_L, 0, y + 0.04, 0, T.loco);
      D.box(TRAIN_W + 0.004, 0.07, 0.04, 0, y + 0.2, TRAIN_L / 2 - 0.02, GLASS);         // cab windows
      D.box(TRAIN_W + 0.004, 0.07, 0.04, 0, y + 0.2, -TRAIN_L / 2 + 0.02, GLASS);
      D.box(TRAIN_W + 0.006, 0.03, TRAIN_L, 0, y + 0.1, 0, T.trim);                     // stripe
      for (let k = 0; k < 4; k++) D.box(TRAIN_W + 0.004, 0.05, 0.04, 0, y + 0.16, -0.25 + k * 0.17, '#4a4f55'); // grilles
      if (T.type === 'electric') {                                                     // pantograph
        D.box(0.16, 0.012, 0.12, 0, y + 0.29, 0.1, '#5d646b');
        D.beam(0, y + 0.3, 0.04, 0, y + 0.42, 0.14, 0.006, '#5d646b');
        D.box(0.2, 0.008, 0.02, 0, y + 0.42, 0.14, '#5d646b');
      } else D.box(0.1, 0.03, 0.1, 0, y + 0.28, -0.15, '#3a3f45');                    // exhaust
      return;
    }
    if (!head) return coach(D, T, y, T.type === 'bullet' ? 0.17 : 0.19);
    const len = T.type === 'bullet' ? 0.55 : 0.3, h = T.type === 'bullet' ? 0.17 : 0.19;
    coach(D, T, y, h, len);
    nose(D, T, y, h, len, T.type === 'bullet' ? 6 : 3);
  });
}
