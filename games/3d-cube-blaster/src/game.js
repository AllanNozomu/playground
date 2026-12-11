// Game state: queues of cannons, 5 slots, firing, win/lose detection.
// Pure logic (no rendering) so it can be replayed headlessly in the self-test.

import { generateLevel } from './generator.js';

export const NUM_SLOTS = 5;
// Shots per second (at 1x speed): big cannons fire faster so each one
// empties in about 2.5 s.
export const fireRate = (ammo) => Math.min(Math.max(ammo / 2.5, 15), 200);

export class Game {
  // levelOrData: a level number, or prebuilt round data (auto-play showcase).
  constructor(levelOrData) {
    this.data = typeof levelOrData === 'number' ? generateLevel(levelOrData) : levelOrData;
    this.level = this.data.level;
    this.grid = this.data.grid;
    this.queues = this.data.queues.map((q) => q.map((c) => ({ ...c })));
    this.slots = Array(NUM_SLOTS).fill(null);
    this.state = 'playing'; // 'playing' | 'won' | 'stuck'
    this.events = [];
    this.totalCubes = this.grid.count;
    this.key = String(Math.random()); // identifies this round for the UI
  }

  canPlace() { return this.state === 'playing' && this.slots.some((s) => s === null); }

  // Move the front cannon of a queue into the first free slot.
  place(queueIndex) {
    const q = this.queues[queueIndex];
    if (!q || !q.length || !this.canPlace()) return false;
    this.placeCannon(q.shift(), queueIndex);
    return true;
  }

  // Put a cannon into the first free slot.
  placeCannon(cannon, queueIndex = -1) {
    const slot = this.slots.indexOf(null);
    this.slots[slot] = { ...cannon, cooldown: 0.15, rate: fireRate(cannon.ammo) };
    this.events.push({ type: 'place', slot, cannon: this.slots[slot], queueIndex });
    this.checkStuck();
  }

  hasTarget(color) { return this.grid.exposedCount(color) > 0; }

  update(dt) {
    if (this.state !== 'playing') return;
    for (let s = 0; s < NUM_SLOTS; s++) {
      const c = this.slots[s];
      if (!c) continue;
      c.cooldown -= dt;
      while (c.cooldown <= 0 && c.ammo > 0) {
        const t = this.grid.pickTarget(c.color);
        if (t < 0) { c.cooldown = 0; break; } // idle: nothing of this color visible
        this.grid.remove(t); // logical removal is immediate
        c.ammo--;
        c.cooldown += 1 / c.rate;
        this.events.push({ type: 'shot', slot: s, cell: t, color: c.color });
      }
      if (c.ammo <= 0) {
        this.slots[s] = null;
        this.events.push({ type: 'done', slot: s });
      }
    }
    if (this.grid.count === 0) {
      this.state = 'won';
      this.events.push({ type: 'won' });
      return;
    }
    this.checkStuck();
  }

  checkStuck() {
    if (this.state !== 'playing') return;
    if (this.slots.some((s) => s === null)) return;
    if (this.slots.some((s) => this.hasTarget(s.color))) return;
    this.state = 'stuck';
    this.events.push({ type: 'stuck' });
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // Next cannon of the stored solution: [queueIndex] if it is at a queue front.
  nextSolutionQueue() {
    let bestId = Infinity, bestQ = -1;
    this.queues.forEach((q, qi) => {
      if (q.length && q[0].id < bestId) { bestId = q[0].id; bestQ = qi; }
    });
    return bestQ;
  }
}

// Headless check: plays the stored solution one cannon at a time.
export function verifyLevel(level) {
  const g = new Game(level);
  let guard = 0;
  while (g.state === 'playing' && guard++ < 1e6) {
    if (g.slots.every((s) => s === null)) {
      const q = g.nextSolutionQueue();
      if (q < 0) break;
      g.place(q);
    }
    g.update(0.05);
  }
  return { level, shape: g.data.shapeName, strategy: g.data.strategy, cubes: g.totalCubes,
    cannons: g.data.solution.length, ok: g.state === 'won' };
}

export function selfTest(levels = 60) {
  const results = [];
  for (let L = 1; L <= levels; L++) results.push(verifyLevel(L));
  const failed = results.filter((r) => !r.ok);
  return { total: results.length, failed, results };
}
