// Model checks, in Node (no browser: getModel only builds geometry, nothing is drawn).
// Runs as a worker thread: workerData = { job: 'models', kinds, variants, hash }.
// For each kind × real lot size × variant × terrain: it must build, must have no
// coplanar faces of different colours (z-fighting), and should stay inside its lot.
import { workerData, parentPort } from 'node:worker_threads';
import { register } from 'node:module';
import { createHash } from 'node:crypto';
import { sizesOf, floorsOf, OVERHANG_OK } from './kinds.mjs';

register('./node-hooks.mjs', import.meta.url, { data: { zfight: true } });
const M = await import('../../src/models.js');

const BIOMES = ['plains', 'desert', 'snow', 'beach'];
const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const G = 0.025;                                       // z-fight sampling grid, in tiles

// Flat faces at the same height, overlapping, in different colours. Downward faces
// and the ground plane are skipped. Same scan as the old Chrome zfight script.
function zfightScan(B, found, label) {
  const lv = new Map();
  for (const k in B.parts) for (const g of B.parts[k]) {
    const p = g.attributes.position.array, c = g.attributes.color.array;
    for (let i = 0; i + 8 < p.length; i += 9) {
      const ay = p[i + 1];
      if (Math.abs(p[i + 4] - ay) > 1e-5 || Math.abs(p[i + 7] - ay) > 1e-5) continue;
      const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-6 || area > 0) continue;
      const yk = Math.round(ay * 2000);
      if (yk <= 0) continue;
      let m = lv.get(yk); if (!m) lv.set(yk, (m = new Map()));
      const col = Math.round(c[i] * 50) * 10000 + Math.round(c[i + 1] * 50) * 100 + Math.round(c[i + 2] * 50);
      for (let gx = Math.ceil(Math.min(ax, bx, cx) / G); gx * G <= Math.max(ax, bx, cx); gx++)
        for (let gz = Math.ceil(Math.min(az, bz, cz) / G); gz * G <= Math.max(az, bz, cz); gz++) {
          const x = gx * G + 0.003, z = gz * G + 0.007;
          const w1 = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area, w2 = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area;
          if (w1 < 0.001 || w2 < 0.001 || 1 - w1 - w2 < 0.001) continue;
          const key = gx * 100000 + gz, o = m.get(key);
          if (o === undefined) m.set(key, col);
          else if (o !== col) {
            const id = `${label} at y=${ay.toFixed(3)}`;
            if (!found.has(id)) found.set(id, `(${x.toFixed(2)}, ${z.toFixed(2)})`);
          }
        }
    }
  }
}

export async function checkModels({ kinds, variants, hash }) {
  const errors = new Map(), zf = new Map(), over = new Map(), hashes = {};
  let built = 0, label = '';
  globalThis.__zf = (B) => zfightScan(B, zf, label);
  for (const kind of kinds) {
    const h = createHash('sha1');
    for (const biome of BIOMES) {
      M.setBiome(biome);
      for (const [w, hh] of sizesOf(kind)) for (let v = 0; v < variants; v++) {
        const b = { kind, w, h: hh, x: 10, y: 10, v: v * 977 + 13 + biome.length * 576, rot: v % 4, cut: v % 4, floors: floorsOf(kind, v), comm: v % 5 === 0 };
        label = `${kind} ${w}x${hh}`;
        try {
          const m = M.getModel(b);
          built++;
          let mx = 0, mz = 0;
          for (const k of ['plain', 'wall', 'glass']) {
            const pos = m[k]?.attributes.position.array;
            if (!pos) continue;
            if (hash) h.update(bytes(pos)).update(bytes(m[k].attributes.color.array));
            for (let i = 0; i < pos.length; i += 3) { mx = Math.max(mx, Math.abs(pos[i])); mz = Math.max(mz, Math.abs(pos[i + 2])); }
          }
          // Inside the lot, either way round (some models are drawn turned, e.g. the deep house):
          // how far past the edge, in tiles, for the closer fit.
          const past = (a, c) => ({ by: Math.max(mx - a / 2, mz - c / 2), axis: mx - a / 2 >= mz - c / 2 ? 'x' : 'z' });
          const p1 = past(w, hh), p2 = past(hh, w), fit = p1.by <= p2.by ? p1 : p2;
          if (!OVERHANG_OK.has(kind) && fit.by > 0.06) over.set(label, `${fit.by.toFixed(2)} past the lot edge (${fit.axis})`);
        } catch (e) {
          errors.set(`${label} (${biome})`, String(e.message).split('\n')[0]);
        }
      }
    }
    if (hash) hashes[kind] = h.digest('hex').slice(0, 16);
  }
  M.setBiome('plains');
  return { built, errors: [...errors].map(([k, v]) => `${k}: ${v}`), zfight: [...zf].map(([k, v]) => `${k} ${v}`), over: [...over].map(([k, v]) => `${k} ${v}`), hashes };
}

if (parentPort && workerData?.job === 'models') parentPort.postMessage(await checkModels(workerData));
