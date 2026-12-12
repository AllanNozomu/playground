// Groups a kind's 64 variants into styles by shape, ignoring colour, for models.html.
// Each model becomes a "shape": how much surface falls into each cube of a grid
// (GRID tiles, scaled up for big lots so scattered trees don't split a park into 64).
// Two shapes are alike when most of their surface overlaps (weighted Jaccard,
// SAME or more); variants join the first style whose first variant they match.
// The numbers were tuned by hand: water tower 2, small houses ~5, towers ~6, parks
// with random trees 1, colour-only kinds 1.

export const GRID = 0.2, SAME = 0.7;

export function shapeOf(model, grid) {
  const s = new Map();
  for (const k of ['plain', 'wall', 'glass']) {
    const p = model[k]?.attributes.position.array;
    if (!p) continue;
    for (let i = 0; i + 8 < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2];
      const ux = p[i + 3] - ax, uy = p[i + 4] - ay, uz = p[i + 5] - az;
      const vx = p[i + 6] - ax, vy = p[i + 7] - ay, vz = p[i + 8] - az;
      const area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (area < 1e-7) continue;
      // Spread the triangle's area over sample points about half a cell apart.
      const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / (grid / 2)));
      const w = area / (n * (n + 1) / 2);
      for (let a = 0; a < n; a++) for (let b = 0; a + b < n; b++) {
        const s1 = (a + 1 / 3) / n, s2 = (b + 1 / 3) / n;
        const key = Math.floor((ax + ux * s1 + vx * s2) / grid) + ',' + Math.floor((ay + uy * s1 + vy * s2) / grid) + ',' + Math.floor((az + uz * s1 + vz * s2) / grid);
        s.set(key, (s.get(key) || 0) + w);
      }
    }
  }
  return s;
}

export function similarity(a, b) {
  let lo = 0, hi = 0;
  for (const [k, x] of a) { const y = b.get(k) || 0; lo += Math.min(x, y); hi += Math.max(x, y); }
  for (const [k, y] of b) if (!a.has(k)) hi += y;
  return hi ? lo / hi : 1;
}

// build(v) returns a model ({plain, wall, glass}); done(v) is called after each one
// (to free it). Yields to the page between variants; stops when cancelled() is true.
// Resolves to [[v, …], …], one array per style, in order of first appearance.
export async function groupStyles({ build, done = () => {}, n = 64, lot = 1, progress = () => {}, cancelled = () => false }) {
  const grid = GRID * Math.max(1, lot / 2), styles = [], shapes = [];
  let t = performance.now();
  for (let v = 0; v < n; v++) {
    if (cancelled()) return null;
    const shape = shapeOf(build(v), grid);
    done(v);
    const k = shapes.findIndex((s) => similarity(s, shape) >= SAME);
    if (k >= 0) styles[k].push(v); else { styles.push([v]); shapes.push(shape); }
    if (performance.now() - t > 30) { progress(v + 1, n); await new Promise((r) => setTimeout(r)); t = performance.now(); }
  }
  return cancelled() ? null : styles;
}
