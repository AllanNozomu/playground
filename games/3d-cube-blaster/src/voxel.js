// VoxelGrid: the logical cube object.
// cells[i] = color index (0..n) or -1 for empty.
// A filled cell is "exposed" when it touches outside air (flood-filled from the
// grid boundary). Only exposed cubes can be shot.

const DIRS = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
];

export class VoxelGrid {
  constructor(nx, ny, nz, numColors) {
    this.nx = nx; this.ny = ny; this.nz = nz;
    this.size = nx * ny * nz;
    this.numColors = numColors;
    this.cells = new Int8Array(this.size).fill(-1);
    this.outside = new Uint8Array(this.size);
    this.exposed = new Uint8Array(this.size);
    this.score = new Float32Array(this.size);
    this.exposedByColor = [];
    this.remainingByColor = new Int32Array(numColors);
    this.count = 0;
    const cx = (nx - 1) / 2, cy = (ny - 1) / 2, cz = (nz - 1) / 2;
    for (let i = 0; i < this.size; i++) {
      const [x, y, z] = this.coords(i);
      // Outermost first; slight bias toward the top so peeling reads naturally.
      this.score[i] = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 + y * 0.01;
    }
  }

  index(x, y, z) { return x + this.nx * (y + this.ny * z); }

  coords(i) {
    const x = i % this.nx;
    const y = Math.floor(i / this.nx) % this.ny;
    const z = Math.floor(i / (this.nx * this.ny));
    return [x, y, z];
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz;
  }

  // Calls fn(neighborIndex) for in-bounds neighbors; returns true if any
  // neighbor is out of bounds (i.e. the cell is on the grid boundary).
  forNeighbors(i, fn) {
    const [x, y, z] = this.coords(i);
    let boundary = false;
    for (const [dx, dy, dz] of DIRS) {
      const X = x + dx, Y = y + dy, Z = z + dz;
      if (!this.inBounds(X, Y, Z)) { boundary = true; continue; }
      fn(this.index(X, Y, Z));
    }
    return boundary;
  }

  set(i, color) { this.cells[i] = color; }

  // Call once after all cells are set.
  finalize() {
    this.count = 0;
    this.remainingByColor.fill(0);
    for (let i = 0; i < this.size; i++) {
      const c = this.cells[i];
      if (c >= 0) { this.count++; this.remainingByColor[c]++; }
    }
    this.outside.fill(0);
    this.exposed.fill(0);
    this.exposedByColor = Array.from({ length: this.numColors }, () => new Set());
    // Flood fill outside air from every boundary empty cell; boundary filled
    // cells are exposed directly.
    const queue = [];
    for (let i = 0; i < this.size; i++) {
      const [x, y, z] = this.coords(i);
      const onBoundary = x === 0 || y === 0 || z === 0 ||
        x === this.nx - 1 || y === this.ny - 1 || z === this.nz - 1;
      if (!onBoundary) continue;
      if (this.cells[i] < 0) {
        if (!this.outside[i]) { this.outside[i] = 1; queue.push(i); }
      } else {
        this.markExposed(i);
      }
    }
    this.floodOutside(queue);
  }

  markExposed(i) {
    if (this.exposed[i] || this.cells[i] < 0) return;
    this.exposed[i] = 1;
    this.exposedByColor[this.cells[i]].add(i);
  }

  floodOutside(queue) {
    while (queue.length) {
      const i = queue.pop();
      this.forNeighbors(i, (n) => {
        if (this.cells[n] >= 0) this.markExposed(n);
        else if (!this.outside[n]) { this.outside[n] = 1; queue.push(n); }
      });
    }
  }

  exposedCount(color) { return this.exposedByColor[color].size; }

  // Deterministic target choice shared by the game and the level generator.
  pickTarget(color) {
    let best = -1, bestScore = -Infinity;
    for (const i of this.exposedByColor[color]) {
      const s = this.score[i];
      if (s > bestScore || (s === bestScore && i < best)) { best = i; bestScore = s; }
    }
    return best;
  }

  // Remove an exposed cube; its cell becomes outside air.
  remove(i) {
    const c = this.cells[i];
    if (c < 0 || !this.exposed[i]) throw new Error('remove: cell not exposed');
    this.cells[i] = -1;
    this.exposed[i] = 0;
    this.exposedByColor[c].delete(i);
    this.remainingByColor[c]--;
    this.count--;
    this.outside[i] = 1;
    this.floodOutside([i]);
  }

  clone() {
    const g = new VoxelGrid(this.nx, this.ny, this.nz, this.numColors);
    g.cells.set(this.cells);
    g.finalize();
    return g;
  }
}
