// Tile grid: walkability + A* pathfinding.
// Tile (x, z) covers world area [x, x+1] x [z, z+1]; its center is (x + 0.5, z + 0.5).

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

export class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(value, priority) {
    const a = this.items;
    a.push({ value, priority });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].priority <= a[i].priority) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].priority < a[m].priority) m = l;
        if (r < a.length && a[r].priority < a[m].priority) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top.value;
  }
}

export class Grid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.blocked = new Uint8Array(w * h);
  }

  inBounds(x, z) { return x >= 0 && z >= 0 && x < this.w && z < this.h; }
  isWalkable(x, z) { return this.inBounds(x, z) && !this.blocked[z * this.w + x]; }
  block(x, z) { if (this.inBounds(x, z)) this.blocked[z * this.w + x] = 1; }
  unblock(x, z) { if (this.inBounds(x, z)) this.blocked[z * this.w + x] = 0; }

  static chebyshev(a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)); }

  /** Can something on tile a hit something on tile b (adjacent, no corner cutting)? */
  canMelee(a, b) {
    if (!a || !b) return false;
    const dx = b.x - a.x, dz = b.z - a.z;
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== 1) return false;
    if (dx !== 0 && dz !== 0) return this.isWalkable(a.x + dx, a.z) && this.isWalkable(a.x, a.z + dz);
    return true;
  }

  /**
   * Tiles next to `target` from which it can be hit, closest to `from` first.
   * `isFree(x, z)` filters out tiles taken by other creatures.
   */
  meleeSpots(target, from, isFree = null) {
    const spots = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const x = target.x + dx, z = target.z + dz;
        if (!this.isWalkable(x, z) || !this.canMelee({ x, z }, target)) continue;
        if (isFree && !isFree(x, z)) continue;
        const d = (x - from.x) ** 2 + (z - from.z) ** 2 + (dx && dz ? 0.3 : 0);
        spots.push({ x, z, d });
      }
    }
    return spots.sort((a, b) => a.d - b.d);
  }

  static tileCenter(x, z) { return { x: x + 0.5, z: z + 0.5 }; }
  static worldToTile(wx, wz) { return { x: Math.floor(wx), z: Math.floor(wz) }; }

  /**
   * Closest walkable tile to (x, z). Ties are broken by distance to `from`
   * (usually the player), so clicking a wall picks the side you are on.
   */
  nearestWalkable(x, z, from = null, maxR = 10) {
    if (this.isWalkable(x, z)) return { x, z };
    for (let r = 1; r <= maxR; r++) {
      let best = null, bestD = Infinity, bestF = Infinity;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const nx = x + dx, nz = z + dz;
          if (!this.isWalkable(nx, nz)) continue;
          const d = dx * dx + dz * dz;
          const f = from ? (nx - from.x) ** 2 + (nz - from.z) ** 2 : 0;
          if (d < bestD || (d === bestD && f < bestF)) {
            best = { x: nx, z: nz }; bestD = d; bestF = f;
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /**
   * A* with 8-directional movement (no cutting corners past blocked tiles).
   * Returns an array of tiles from the step after start to the target,
   * [] if already there, or null if unreachable.
   */
  findPath(sx, sz, tx, tz) {
    if (!this.isWalkable(tx, tz)) return null;
    if (sx === tx && sz === tz) return [];

    const W = this.w, N = W * this.h;
    const g = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const start = sz * W + sx, goal = tz * W + tx;

    const heuristic = (x, z) => {
      const dx = Math.abs(x - tx), dz = Math.abs(z - tz);
      // Octile distance, nudged up slightly to prefer straighter paths on ties.
      return (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)) * 1.001;
    };

    const open = new MinHeap();
    g[start] = 0;
    open.push(start, heuristic(sx, sz));

    while (open.size) {
      const cur = open.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % W, cz = (cur / W) | 0;

      for (const [dx, dz] of DIRS) {
        const nx = cx + dx, nz = cz + dz;
        if (!this.isWalkable(nx, nz)) continue;
        const diagonal = dx !== 0 && dz !== 0;
        if (diagonal && (!this.isWalkable(cx + dx, cz) || !this.isWalkable(cx, cz + dz))) continue;
        const ni = nz * W + nx;
        if (closed[ni]) continue;
        const ng = g[cur] + (diagonal ? Math.SQRT2 : 1);
        if (ng < g[ni]) {
          g[ni] = ng;
          came[ni] = cur;
          open.push(ni, ng + heuristic(nx, nz));
        }
      }
    }

    if (came[goal] === -1) return null;
    const path = [];
    for (let i = goal; i !== start; i = came[i]) path.push({ x: i % W, z: (i / W) | 0 });
    return path.reverse();
  }
}
