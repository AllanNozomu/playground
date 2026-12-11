// Small math helpers.

/** Deterministic seeded PRNG (returns floats in [0, 1)). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/** Frame-rate independent smoothing factor. */
export const damp = (k, dt) => 1 - Math.exp(-k * dt);

/** Smoothly rotate an angle toward a target along the shortest arc. */
export function dampAngle(current, target, k, dt) {
  const TAU = Math.PI * 2;
  const diff = ((((target - current + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return current + diff * damp(k, dt);
}

export const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
