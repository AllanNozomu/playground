// Seeded 2D value noise + fractal (fBm) layering. No dependencies.

const SIZE = 256; // lattice wraps every 256 units

export function createNoise(rng) {
  const values = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < values.length; i++) values[i] = rng();

  const at = (x, z) => values[((z & (SIZE - 1)) * SIZE) + (x & (SIZE - 1))];
  const smooth = (t) => t * t * (3 - 2 * t);

  /** Smooth noise in 0..1. */
  function noise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z);
    const fx = smooth(x - xi), fz = smooth(z - zi);
    const a = at(xi, zi), b = at(xi + 1, zi), c = at(xi, zi + 1), d = at(xi + 1, zi + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  /** Several octaves of noise added together: big shapes plus small detail. */
  function fbm(x, z, octaves = 4) {
    let sum = 0, amp = 1, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }

  return { noise, fbm };
}
