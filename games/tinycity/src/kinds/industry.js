// Industry and energy: factories, power plants, mines, the oil refinery and rigs, pumpjacks, lumber, windmills, the launch site and observatory.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';
import {
  pick, look, gableRoof, layout, plane, helipad, placed, person, IND_TRUCKS, windTurbine, BRIGHT,
  rnd01, drawPath, mix, car, truck, forklift, horse,
} from '../parts.js';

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

defineKind('powerplant', {
  name: 'Power plant',
  lot: 'industrial',
  fence: { gate: 0.6, booth: true },
  model: powerplant,
});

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

defineKind('carplant', { landmark: false, stat: 'Factories', visitors: 6, model: carplant });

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


defineKind('aircraftfactory', { landmark: false, stat: 'Factories', visitors: 6, model: aircraftfactory });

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

defineKind('industry', { landmark: false, plain: true, stat: 'Factories', lot: 'industrial', model: industry });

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

defineKind('windmill', { model: windmill });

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
defineKind('lumbercamp', {
  name: 'Lumber camp',
  landmark: false,
  stat: 'Lumber camps and sawmills',
  model: lumbercamp,
});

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
defineKind('sawmill', { name: 'Sawmill', landmark: false, stat: 'Lumber camps and sawmills', model: sawmill });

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
defineKind('coalmine', { name: 'Coal mine', landmark: false, model: coalmine });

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

defineKind('quarry', { name: 'Stone quarry', landmark: false, model: quarry });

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
defineKind('launchsite', { name: 'Space launch site', fence: { gate: 0.6, booth: true }, model: launchsite });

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


defineKind('observatory', { name: 'Space observatory', fence: { gate: 0.6, booth: true }, model: observatory });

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

defineKind('pumpjack', { landmark: false, model: pumpjack });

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

defineKind('oilrefinery', { name: 'Oil refinery', stat: 'Factories', visitors: 4, model: oilrefinery });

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

defineKind('oilrig', { name: 'Oil platform', model: oilrig });
