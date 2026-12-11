// Auto-play showcase: endless random objects played automatically.
//
// How it stays stuck-free and still uses several slots at once:
// - Policy: whenever a slot is free, place a cannon of a visible color C such
//   that (ammo of the new cannon + ammo still loaded in C cannons already in
//   slots) <= exposed C cubes right now. Several cannons of the same color
//   are allowed as long as that holds.
//   Why it is safe: each C shot uses 1 C ammo and removes 1 exposed C cube
//   (while possibly exposing more); shots of other colors only expose more. So
//   "exposed C >= loaded C ammo" stays true and every placed cannon finishes.
// - A round is created by running that policy in a hidden simulation, which
//   invents each cannon at the moment it is placed. The cannons are then dealt
//   into queues in that order.
// - On screen, the same policy runs in fixed time steps (STEP). The game is
//   deterministic, so the replay reaches the same states and places the same
//   cannons at the same steps as the simulation.

import { Game } from './game.js';
import { SHAPES, PALETTE } from './shapes.js';
import { buildGrid, sizeForTarget, ammoChoices } from './generator.js';
import { makeRng, makeNoise } from './rng.js';

export const STEP = 1 / 60;
const PLACE_DELAY = 0.22; // seconds between placements (looks like a player)

export class AutoPlayer {
  constructor() { this.cool = 0.6; }

  // Safe options per color: budget = exposed - ammo already loaded for that
  // color; unassigned = cubes of that color no loaded cannon will take.
  static options(game) {
    const loaded = new Array(game.grid.numColors).fill(0);
    let empty = true;
    for (const s of game.slots) if (s) { loaded[s.color] += s.ammo; empty = false; }
    const strong = [], weak = [];
    for (let c = 0; c < game.grid.numColors; c++) {
      const budget = game.grid.exposedCount(c) - loaded[c];
      const unassigned = game.grid.remainingByColor[c] - loaded[c];
      if (budget < 1 || unassigned < 1) continue;
      const opt = { color: c, budget, unassigned, duplicate: loaded[c] > 0 };
      // Avoid tiny cannons unless that is all that's left of the color.
      (budget >= Math.min(10, unassigned) ? strong : weak).push(opt);
    }
    // Tiny cannons only when nothing is firing (otherwise wait for reveals).
    return strong.length ? strong : empty ? weak : [];
  }

  // Runs one policy step; calls choose(options) when it should place.
  step(game, choose) {
    this.cool -= STEP;
    if (this.cool > 0 || game.state !== 'playing') return;
    if (!game.slots.includes(null)) return;
    const options = AutoPlayer.options(game);
    if (!options.length) return;
    choose(options);
    this.cool = PLACE_DELAY;
  }
}

// On-screen chooser: take the next planned cannon (lowest id at a queue front).
export function replayChoose(game) {
  return () => {
    const q = game.nextSolutionQueue();
    if (q >= 0) game.place(q);
  };
}

// Picks showcase shapes so that ones not seen for a while are more likely:
// weight = (rounds since last seen)^2; never-seen shapes get the maximum age,
// and the shape just shown has weight 0 (no immediate repeat). Persisted.
export class ShapeScheduler {
  constructor(storageKey) {
    this.key = storageKey;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* ignore */ }
    this.round = saved?.round ?? 0;
    this.lastSeen = saved?.lastSeen ?? {};
  }

  weights() {
    const neverAge = SHAPES.length * 2;
    return SHAPES.map((s) => {
      const last = this.lastSeen[s.name];
      const age = last === undefined ? neverAge : this.round - last;
      return age * age;
    });
  }

  next() {
    const w = this.weights();
    const total = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * total, idx = 0;
    for (; idx < w.length - 1; idx++) { r -= w[idx]; if (r <= 0) break; }
    this.round++;
    this.lastSeen[SHAPES[idx].name] = this.round;
    try { localStorage.setItem(this.key, JSON.stringify({ round: this.round, lastSeen: this.lastSeen })); } catch { /* ignore */ }
    return idx;
  }
}

export function generateShowcase(seed, round, shapeIndex) {
  const rng = makeRng(seed);
  const noise = makeNoise(seed ^ 0x5bd1e995);
  const shape = shapeIndex === undefined ? rng.pick(SHAPES) : SHAPES[shapeIndex];
  const strategy = rng.pick(shape.strategies);
  const numColors = rng.int(6, PALETTE.length);
  const cols = rng.shuffle(PALETTE.map((_, i) => i)).slice(0, numColors);
  const size = sizeForTarget(shape, rng.int(2500, 9000), noise);
  const grid = buildGrid(shape, size, strategy, cols, rng, noise);

  // Hidden simulation that invents cannons as the policy places them.
  const sim = new Game({ grid: grid.clone(), queues: [[]], solution: [], colors: cols });
  const player = new AutoPlayer();
  const choices = ammoChoices();
  const cannons = [];
  let guard = 0;
  while (sim.grid.count > 0 && guard++ < 2e6) {
    player.step(sim, (options) => {
      // Weight by free budget; same-color duplicates are welcome when safe.
      const opt = rng.weighted(options, options.map((o) => Math.min(o.budget, 200)));
      const { color, budget, unassigned } = opt;
      let ammo = Math.min(rng.pick(choices), budget, unassigned);
      if (ammo < unassigned && ammo >= 10) ammo = Math.floor(ammo / 5) * 5;
      const left = unassigned - ammo;
      if (left > 0 && left < 10 && ammo + left <= budget) ammo += left;
      const cannon = { id: cannons.length, color, ammo };
      cannons.push(cannon);
      sim.placeCannon(cannon);
    });
    sim.update(STEP);
    sim.drainEvents();
  }

  const queues = Array.from({ length: 5 }, () => []);
  for (const c of cannons) rng.pick(queues).push(c);

  return {
    level: 0,
    label: `Showcase #${round}`,
    shapeName: shape.name,
    strategy,
    colors: cols.filter((c) => grid.remainingByColor[c] > 0),
    grid,
    solution: cannons,
    queues,
    simulated: sim.grid.count === 0,
  };
}

// Headless check: replays a showcase round exactly like the screen does.
export function verifyShowcase(seed) {
  const g = new Game(generateShowcase(seed, 0));
  const p = new AutoPlayer();
  const choose = replayChoose(g);
  let steps = 0;
  while (g.state === 'playing' && steps++ < 2e6) {
    p.step(g, choose);
    g.update(STEP);
    g.drainEvents();
  }
  return { seed, shape: g.data.shapeName, cubes: g.totalCubes, cannons: g.data.solution.length,
    seconds: Math.round(steps * STEP), ok: g.state === 'won' };
}
