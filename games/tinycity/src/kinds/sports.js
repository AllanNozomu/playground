// Sports: stadiums, ballparks, athletics, pitches and courts, the ice rink, race tracks, the ski resort.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  pick, crowd, layout, carPark, placed, person, BRIGHT, mix, seated, truck, raceCar, kart, kiosk,
  gableRoof, drawPath, parkTree, palmTree,
} from '../parts.js';
import { hashN } from '../figures.js';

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

defineKind('stadium', { stat: 'Stadiums', lot: 'paved', amenities: { kiosk: 2, paved: true }, model: stadium });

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

defineKind('athletics', { name: 'Athletics stadium', stat: 'Stadiums', model: athletics });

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

defineKind('bigstadium', {
  name: 'Grand stadium',
  stat: 'Stadiums',
  amenities: { kiosk: 3, paved: true },
  model: bigstadium,
});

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
  const N = 12, dA = Math.PI / 2 / N;                                                // stands: three stepped tiers, one seat colour
  for (let t = 0; t < 3; t++) {                                                      // rising away from the field, same offsets on lines and round
    const o = 0.32 + t * 0.3, hgt = 0.12 + t * 0.18, e = (t % 2) * 0.002;
    for (const s of [-1, 1]) {                                                       // along both foul lines, from the home-plate corner outwards
      const a = s > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4, dx = Math.cos(a), dz = Math.sin(a);
      const nx = s * Math.SQRT1_2, nz = Math.SQRT1_2, tm = 1.4;
      B.box('plain', 2.8, hgt + e, 0.3, hx + dx * tm + nx * o, 0, hz + dz * tm + nz * o, seat, { rot: -a });
    }
    for (let i = 0; i < N; i++) {                                                    // curve behind home plate, joined to the lines
      const a = Math.PI / 4 + (i + 0.5) * dA;
      B.box('plain', 2 * (o + 0.15) * Math.tan(dA / 2) + 0.02, hgt + (i % 2) * 0.002 + e, 0.3, hx + Math.cos(a) * o, 0, hz + Math.sin(a) * o, seat, { rot: -a - Math.PI / 2 });
    }
  }
  const M = 24, dM = Math.PI / 2 / M;                                                // outfield bleachers behind the wall, open to the sky, gap for the scoreboard
  for (let t = 0; t < 2; t++) {
    const rc = 3.8 + t * 0.26, hgt = 0.14 + t * 0.14;
    for (let i = 0; i < M; i++) {
      const a = -Math.PI * 0.75 + (i + 0.5) * dM;
      if (Math.abs(a + Math.PI / 2) < 0.27) continue;
      B.box('plain', 2 * (rc + 0.13) * Math.tan(dM / 2) + 0.02, hgt + (i % 2) * 0.002, 0.26, hx + Math.cos(a) * rc, 0, hz + Math.sin(a) * rc, seat, { rot: -a - Math.PI / 2 });
      if (hashN(v, i * 11 + t * 5) % 3 === 0) continue;
      seated(B, hx + Math.cos(a) * rc, hz + Math.sin(a) * rc, v + i * 17 + t, hgt);
    }
  }
  const RF = 0.78, rd = 0.85;                                                        // cantilevered roof over the main stands, thin posts at the back
  for (let i = 0; i < N; i++) {
    const a = Math.PI / 4 + (i + 0.5) * dA;
    B.box('plain', 2 * (rd + 0.4) * Math.tan(dA / 2) + 0.02, 0.03, 0.8, hx + Math.cos(a) * rd, RF + (i % 2) * 0.002, hz + Math.sin(a) * rd, '#e8ecef', { rot: -a - Math.PI / 2 });
    if (i % 3 === 1) B.cyl(0.02, 0.025, RF, hx + Math.cos(a) * 1.15, 0, hz + Math.sin(a) * 1.15, '#9aa3ab', 6);
  }
  for (const sg of [-1, 1]) {
    const a = sg > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4, dx = Math.cos(a), dz = Math.sin(a), nx = sg * Math.SQRT1_2, nz = Math.SQRT1_2;
    B.box('plain', 1.8, 0.03, 0.8, hx + dx * 0.9 + nx * rd, RF, hz + dz * 0.9 + nz * rd, '#e8ecef', { rot: -a });
    for (const tm of [0.35, 0.95, 1.6]) B.cyl(0.02, 0.025, RF, hx + dx * tm + nx * 1.15, 0, hz + dz * tm + nz * 1.15, '#9aa3ab', 6);
  }
  B.box('plain', 0.9, 0.22, 0.3, hx, 0.482, hz + 0.92, '#3a3f45');                 // press box over the top tier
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

defineKind('ballpark', { name: 'Ballpark', stat: 'Stadiums', amenities: { kiosk: 3, paved: true }, model: ballpark });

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

defineKind('racecourse', { name: 'Racecourse', fence: { gate: 0.8, picket: true }, model: racecourse });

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

defineKind('tennis', { landmark: false, rec: true, stat: 'Sports fields', model: tennis });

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

defineKind('soccer', { landmark: false, rec: true, stat: 'Sports fields', model: soccer });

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

defineKind('baseball', { landmark: false, rec: true, stat: 'Sports fields', model: baseball });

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

defineKind('circuit', { name: 'Racing circuit', fence: { gate: 0.8 }, model: circuit });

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

defineKind('karttrack', { name: 'Kart track', fence: { gate: 0.6 }, model: karttrack });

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

defineKind('skiresort', { name: 'Ski resort', model: skiresort });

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

defineKind('icerink', { landmark: false, rec: true, stat: 'Sports fields', model: icerink });

// Golf course on 7x7 tiles: five holes, each a mowed, striped fairway from a raised
// tee to a round green with a flag, sand bunkers by the greens, a pond, trees in the
// rough, a cart path, golfers and carts, and the clubhouse with a practice green and
// car park on the street side (+z). The variant mirrors the holes and recolours.
// Desert maps: sandy rough and palms. Flat layers sit 0.003 apart (no z-fighting).
const GOLF_Y = { rough: 0.01, fwA: 0.013, fwB: 0.016, path: 0.006, pond: 0.019, sand: 0.022, collar: 0.025, green: 0.028, tee: 0.031 };
function golfCart(B, x, z, rot, color) {
  placed(B, x, z, rot, () => {
    for (const s of [-1, 1]) for (const t of [-1, 1]) B.box('plain', 0.012, 0.022, 0.022, s * 0.032, 0, t * 0.035, '#1d1f22');
    B.box('plain', 0.06, 0.025, 0.12, 0, 0.012, 0, color);                         // body
    B.box('plain', 0.056, 0.02, 0.03, 0, 0.037, 0.005, '#3a3a3a');                    // seat
    B.box('plain', 0.03, 0.04, 0.025, 0, 0.037, -0.045, '#2f5d8a');                   // golf bag behind
    for (const s of [-1, 1]) for (const t of [-0.04, 0.035]) B.box('plain', 0.004, 0.07, 0.004, s * 0.026, 0.037, t, '#d9d9d9');
    B.box('plain', 0.066, 0.008, 0.1, 0, 0.107, -0.003, '#f2f2ee');                   // roof
  });
}
function golf(B, b) {
  const v = b.v, Y = GOLF_Y, desert = B.biome === 'desert';
  const f = mix(v + 7919) & 1 ? -1 : 1;                                            // mirror the holes
  const P = ([x, z]) => [x * f, z];
  const flags = pick([['#d9302a', '#f2c43d'], ['#f2c43d', '#d9302a'], ['#f08a3c', '#f2f2ee']], v, 2);
  B.box('plain', 7, Y.rough, 7, 0, 0, 0, desert ? '#d8c08a' : '#5f9346');
  // Holes: tee, fairway start, (fairway end, unused: it runs to the green), green centre and
  // radius, bunkers [dx, dz, r] around the green and on the fairway.
  const holes = [
    { tee: [-2.9, 2.6], a: [-2.75, 2.15], b: [-2.6, -1.6], g: [-2.55, -2.45], r: 0.42, sand: [[0.5, 0.12, 0.15], [-0.05, 0.5, 0.12]], fw: [[0.42, 1.0, 0.14]] },
    { tee: [-1.65, -3.05], a: [-1.2, -2.95], b: [0.7, -2.5], g: [1.45, -2.35], r: 0.4, sand: [[-0.1, 0.48, 0.14]], fw: [] },
    { tee: [2.95, -3.0], a: [2.85, -2.5], b: [2.6, 0.7], g: [2.55, 1.45], r: 0.4, sand: [[-0.5, 0.05, 0.14], [-0.35, -0.38, 0.1]], fw: [[-0.45, 0.6, 0.13]] },
    { tee: [1.35, 1.75], a: [1.05, 1.35], b: [-0.6, -0.4], g: [-1.0, -0.95], r: 0.38, sand: [[0.5, -0.2, 0.13]], fw: [] },
    { tee: [-1.55, 2.55], a: [-1.4, 2.1], b: [-1.2, 0.75], g: [-1.25, 0.15], r: 0.34, sand: [[0.42, -0.15, 0.12]], fw: [] },
  ].map((h) => {
    const a = P(h.a), g = P(h.g), d = Math.hypot(g[0] - a[0], g[1] - a[1]);           // the fairway runs on under the green's collar
    const end = [g[0] - (g[0] - a[0]) / d * h.r * 0.6, g[1] - (g[1] - a[1]) / d * h.r * 0.6];
    return { ...h, tee: P(h.tee), a, b: end, g, sand: h.sand.map(([x, z, r]) => [x * f, z, r]), fw: h.fw.map(([x, z, r]) => [x * f, z, r]) };
  });
  const segDist = (x, z, [x1, z1], [x2, z2]) => {
    const dx = x2 - x1, dz = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - x1 - dx * t, z - z1 - dz * t);
  };
  const FW = 0.66;                                                                 // fairway width
  holes.forEach((h, i) => {
    const [x1, z1] = h.a, [x2, z2] = h.b, len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(3, Math.round(len / 0.26));
    const rot = Math.atan2(-(z2 - z1), x2 - x1);
    for (let k = 0; k < n; k++) {                                                  // mowed stripes across the fairway
      const t = (k + 0.5) / n, lo = k % 2 === 0;
      B.box('plain', len / n + (lo ? 0.004 : 0), lo ? Y.fwA : Y.fwB, FW, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t, lo ? '#7fc55c' : '#6db24c', { rot });
    }
    const [gx, gz] = h.g;
    B.cyl(h.r + 0.07, h.r + 0.07, Y.collar, gx, 0, gz, '#78bf56', 22);             // collar and green
    B.cyl(h.r, h.r, Y.green, gx, 0, gz, '#93d86b', 22);
    const px = gx + (((v >>> (i * 3)) & 3) - 1.5) * 0.08 * h.r, pz = gz + ((((v >>> (i * 3 + 1)) & 3) - 1.5) * 0.08) * h.r;
    B.cyl(0.014, 0.014, 0.003, px, Y.green, pz, '#1b1b1b', 8);                    // the hole, pin and flag
    B.cyl(0.004, 0.004, 0.24, px, Y.green, pz, '#f2f2ee', 4);
    B.box('plain', 0.07, 0.045, 0.004, px + 0.036, Y.green + 0.19, pz, flags[i % 2]);
    for (const [dx, dz, r] of h.sand) B.cyl(r, r, Y.sand, gx + dx, 0, gz + dz, '#ead9a6', 14);
    const along = (t) => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
    for (const [dx, dz, r] of h.fw) { const [fx, fz] = along(0.55); B.cyl(r, r, Y.sand, fx + dx * 0.9, 0, fz + dz * 0.3, '#ead9a6', 14); }
    const [tx, tz] = h.tee;                                                        // the tee box and its markers
    B.box('plain', 0.3, Y.tee, 0.3, tx, 0, tz, '#8fd165', { rot });
    for (const s of [-1, 1]) B.sphere(0.014, tx + Math.sin(rot) * s * 0.1, Y.tee + 0.01, tz + Math.cos(rot) * s * 0.1, flags[1]);
  });
  // Pond between the holes, with reeds.
  const pond = P([0.75, -0.95]);
  B.cyl(0.5, 0.52, Y.pond, pond[0], 0, pond[1], '#4f9fd0', 20);
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3; B.cyl(0.006, 0.006, 0.07, pond[0] + Math.cos(a) * 0.5, 0, pond[1] + Math.sin(a) * 0.5, '#6f8f3a', 3); }
  // Clubhouse on the street side: veranda, roof, flagpole; practice green; car park.
  const cx = 1.75 * f, cz = 2.45, cw = 1.3, cd = 0.55;
  B.box('wall', cw, 0.34, cd, cx, 0, cz, pick(['#f2efe8', '#efe3cf', '#e9eef2'], v, 4), { cell: 0.16, floorH: 0.17 });
  gableRoof(B, { w: cw + 0.1, d: cd + 0.1, h: 0.2 }, cx, 0.34, cz, pick(['#2e6b4a', '#7a3b2e', '#3d4f63'], v, 6));
  B.box('plain', cw * 0.7, 0.02, 0.2, cx, 0.22, cz - cd / 2 - 0.1, '#e7e1d2');      // veranda roof over the course side
  for (const s of [-1, 1]) B.box('plain', 0.02, 0.22, 0.02, cx + s * cw * 0.33, 0, cz - cd / 2 - 0.18, '#e7e1d2');
  B.box('plain', cw * 0.7, Y.tee + 0.003, 0.2, cx, 0, cz - cd / 2 - 0.1, '#b9a98c');  // veranda floor
  for (let k = 0; k < 3; k++) cafe(B, cx - 0.3 + k * 0.3, cz - cd / 2 - 0.1, v + k);
  B.cyl(0.006, 0.006, 0.6, cx + f * (cw / 2 + 0.12), 0, cz + 0.25, '#d9d9d9', 4);
  B.box('plain', 0.12, 0.07, 0.004, cx + f * (cw / 2 + 0.18), 0.5, cz + 0.25, flags[0]);
  const pg = P([0.35, 2.65]);                                                       // practice putting green
  B.cyl(0.32, 0.32, Y.green, pg[0], 0, pg[1], '#93d86b', 18);
  for (const [dx, dz] of [[-0.12, -0.08], [0.14, 0.1]]) B.cyl(0.003, 0.003, 0.09, pg[0] + dx, Y.green, pg[1] + dz, '#f2f2ee', 3);
  person(B, pg[0] - 0.1, pg[1] + 0.12, v + 3, Y.green); person(B, pg[0] + 0.18, pg[1] - 0.05, v + 5, Y.green);
  carPark(B, cx, 3.18, 1.6, 0.56, v);
  // Cart path from the clubhouse round the course.
  const path = [P([1.2, 2.2]), P([1.9, 1.7]), P([2.05, 0.4]), P([2.05, -1.6]), P([2.3, -2.55]), P([0.2, -1.85]), P([-0.55, -2.1]), P([-1.6, -2.25]), P([-2.0, -1.0]), P([-2.0, 1.3]), P([-1.9, 2.95]), P([-0.4, 3.0]), P([0.9, 2.9])];
  drawPath(B, path, 0.08, desert ? '#c9b48a' : '#d8d2c2', Y.path);
  const nearPath = (x, z) => path.some((p, i) => i + 1 < path.length && segDist(x, z, p, path[i + 1]) < 0.16);
  // Golfers: putting on the greens, driving from the tees, walking with a caddie cart.
  holes.forEach((h, i) => {
    const [gx, gz] = h.g, a = (v >>> i) % 6;
    for (let k = 0; k < 2 + (i % 2); k++) {
      const ang = a + k * 2.1, r = h.r * 0.6;
      person(B, gx + Math.cos(ang) * r, gz + Math.sin(ang) * r, v + i * 7 + k, Y.green, pick(['#f2f2ee', '#e2574c', '#3a78c2', '#f2c43d', '#9b6fd1'], v + i + k, 1));
    }
    if (i % 2 === 0) {
      const [tx, tz] = h.tee;
      person(B, tx, tz, v + i * 11, Y.tee, '#f2f2ee');
      B.beam(tx + 0.02, Y.tee + 0.07, tz, tx + 0.09, Y.tee + 0.11, tz - 0.02, 0.004, '#c9c9c9', 3);   // club raised in the backswing
    }
  });
  const carts = ['#f2f2ee', '#f2f2ee', '#3aa776', '#f2c43d'];
  [[2, 0.35], [0, 0.65], [3, 0.5]].forEach(([i, t], k) => {
    const h = holes[i], [x1, z1] = h.a, [x2, z2] = h.b;
    const nx = -(z2 - z1), nz = x2 - x1, nl = Math.hypot(nx, nz), side = 0.45;
    const x = x1 + (x2 - x1) * t + (nx / nl) * side, z = z1 + (z2 - z1) * t + (nz / nl) * side;
    golfCart(B, x, z, Math.atan2(x2 - x1, z2 - z1), pick(carts, v, k * 2));
    person(B, x + 0.07, z + 0.03, v + 40 + k, 0.01, pick(['#e2574c', '#3a78c2', '#f2f2ee'], v, k));
  });
  // Trees in the rough: between and along the holes, off the play, the path and the buildings.
  const clear = (x, z) => holes.every((h) => segDist(x, z, h.a, h.b) > FW / 2 + 0.2 && Math.hypot(x - h.g[0], z - h.g[1]) > h.r + 0.3 &&
      Math.hypot(x - h.tee[0], z - h.tee[1]) > 0.35 && h.sand.every(([dx, dz, r]) => Math.hypot(x - h.g[0] - dx, z - h.g[1] - dz) > r + 0.2)) &&
    Math.hypot(x - pond[0], z - pond[1]) > 0.7 && !nearPath(x, z) && !(z > 1.8 && Math.abs(x - cx) < 1.2) && Math.hypot(x - pg[0], z - pg[1]) > 0.55;
  let i = 0;
  for (let gz = -3.25; gz <= 3.3; gz += 0.38) for (let gx = -3.25; gx <= 3.3; gx += 0.38) {
    i++;
    const r1 = (mix(v + i * 31) % 1000) / 1000, r2 = (mix(v + i * 37 + 5) % 1000) / 1000, r3 = (mix(v + i * 41 + 9) % 1000) / 1000;
    const x = gx + (r1 - 0.5) * 0.25, z = gz + (r2 - 0.5) * 0.25, s = 0.8 + r3 * 0.45;
    const edge = 3.5 - 0.2 * s, rim = Math.max(Math.abs(x), Math.abs(z)) > 2.9;
    if (Math.abs(x) > edge || Math.abs(z) > edge || !clear(x, z) || r3 < (rim ? 0.15 : 0.62)) continue;
    if (desert) { if (Math.max(Math.abs(x), Math.abs(z)) < 3.2) palmTree(B, x, z, 0.3 + r1 * 0.12); } // fronds reach 0.27
    else parkTree(B, x, z, r2, s, r1 < 0.35);
  }
}
function cafe(B, x, z, v) {
  B.cyl(0.03, 0.03, 0.006, x, 0.06, z, '#f2f2ee', 8);
  B.cyl(0.005, 0.005, 0.06, x, Y0, z, '#5d6b78', 4);
  seated(B, x - 0.05, z, v, Y0 + 0.02);
}
const Y0 = GOLF_Y.tee + 0.003;

defineKind('golf', { name: 'Golf course', stat: 'Sports fields', model: golf });
