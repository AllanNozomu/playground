// Level generator. Builds the voxel object, then a cannon sequence that is
// guaranteed to clear it, then deals that sequence into queues.
//
// Guarantee: a cannon of color C with ammo <= (exposed C cubes when it starts)
// never runs dry, because every shot removes exactly one exposed C cube and
// can only expose more. The sequence is produced by simulating exactly that
// with the same deterministic targeting the game uses, so playing the
// solution in order (one cannon at a time) always clears the object.
// Dealing it into queues by appending keeps each queue in solution order, so
// the next solution cannon is always at the front of its queue.

import { VoxelGrid } from './voxel.js';
import { SHAPES, PALETTE, colorize } from './shapes.js';
import { makeRng, makeNoise } from './rng.js';

export function levelParams(level) {
  const L = Math.max(1, level);
  return {
    targetCubes: Math.min(3000 + (L - 1) * 1000, 12000), // ~10K by level 8
    numColors: L <= 1 ? 5 : L <= 3 ? 6 : L <= 5 ? 7 : 8,
    numQueues: 5,
    shapeIndex: (L - 1) % SHAPES.length,
  };
}

// Smallest base size whose shape holds at least `target` cubes.
export function sizeForTarget(shape, target, noise) {
  for (let s = 6; s < 60; s++) {
    const [nx, ny, nz] = shape.dims(s);
    const S = s / 2, H = { x: nx / 2, y: ny / 2, z: nz / 2 };
    let n = 0;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      if (shape.region({ x: x + 0.5 - H.x, y: y + 0.5 - H.y, z: z + 0.5 - H.z }, S, H, noise) >= 0) n++;
    }
    if (n >= target) return s;
  }
  return 60;
}

export function buildGrid(shape, size, strategy, cols, rng, noise) {
  const [nx, ny, nz] = shape.dims(size);
  const grid = new VoxelGrid(nx, ny, nz, PALETTE.length);
  const S = size / 2;
  const H = { x: nx / 2, y: ny / 2, z: nz / 2 };
  for (let i = 0; i < grid.size; i++) {
    const [x, y, z] = grid.coords(i);
    const p = { x: x + 0.5 - H.x, y: y + 0.5 - H.y, z: z + 0.5 - H.z };
    const r = shape.region(p, S, H, noise);
    if (r >= 0) grid.set(i, r);
  }
  grid.finalize(); // cells currently hold region ids; needed for depth
  colorize(grid, shape, strategy, cols, rng, noise);
  grid.finalize();
  return grid;
}

// Mostly under 100 shots so there are many cannons; the odd big one adds variety.
export function ammoChoices() {
  return [20, 25, 30, 40, 40, 50, 50, 60, 70, 75, 80, 90, 120];
}

export function buildSolution(grid, rng) {
  const sim = grid.clone();
  const choices = ammoChoices();
  const solution = [];
  let last = -1;
  while (sim.count > 0) {
    const candidates = [], weights = [];
    for (let c = 0; c < sim.numColors; c++) {
      const e = sim.exposedCount(c);
      if (e === 0) continue;
      const remaining = sim.remainingByColor[c];
      // Prefer colors that can fill a decent cannon, and switching colors.
      let w = Math.min(e, 100);
      if (e < 25 && remaining > e) w *= 0.15;
      if (c === last) w *= 0.45;
      candidates.push(c); weights.push(w);
    }
    if (!candidates.length) throw new Error('generator: nothing exposed but cubes remain');
    const color = rng.weighted(candidates, weights);
    const exposed = sim.exposedCount(color);
    const remaining = sim.remainingByColor[color];
    let ammo = Math.min(rng.pick(choices), exposed, remaining);
    // Keep numbers round (multiples of 5) unless it is the color's last cannon.
    if (ammo < remaining && ammo >= 10) ammo = Math.floor(ammo / 5) * 5;
    const left = remaining - ammo;
    if (left > 0 && left < 10 && ammo + left <= exposed) ammo += left;
    for (let k = 0; k < ammo; k++) {
      const t = sim.pickTarget(color);
      sim.remove(t);
    }
    solution.push({ color, ammo });
    last = color;
  }
  return solution;
}

export function generateLevel(level) {
  const params = levelParams(level);
  const rng = makeRng(level * 7919 + 12345);
  const noise = makeNoise(level * 31 + 7);
  const shape = SHAPES[params.shapeIndex];
  const strategy = rng.pick(shape.strategies);
  const cols = rng.shuffle(PALETTE.map((_, i) => i)).slice(0, params.numColors);
  const size = sizeForTarget(shape, params.targetCubes, noise);
  const grid = buildGrid(shape, size, strategy, cols, rng, noise);
  const solution = buildSolution(grid, rng).map((c, id) => ({ id, ...c }));

  const queues = Array.from({ length: params.numQueues }, () => []);
  for (const cannon of solution) rng.pick(queues).push(cannon);
  // Avoid empty queues on tiny levels.
  for (const q of queues) {
    if (q.length) continue;
    const donor = queues.reduce((a, b) => (b.length > a.length ? b : a));
    if (donor.length > 1) q.push(donor.pop()); // the tail keeps relative order
  }

  return {
    level,
    shapeName: shape.name,
    strategy,
    colors: cols.filter((c) => grid.remainingByColor[c] > 0),
    grid,
    solution,
    queues,
  };
}
