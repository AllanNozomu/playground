// Growth checks for one city (seed × terrain). One city is grown once and every check
// runs on the states it passes through, so checks share the expensive part.
// Runs as a worker thread: workerData = { seed, biome, heavy }.
import { workerData, parentPort } from 'node:worker_threads';
import { register } from 'node:module';
import { createHash } from 'node:crypto';

// See every step of growTo (globalThis.__step), not only the state at each target.
register('./node-hooks.mjs', import.meta.url, { data: { steps: true } });
const { City, N, S, cityStats, isLandmark } = await import('../../src/growth.js');
const { SPECIALS } = await import('../../src/tiers.js');

// Fingerprint of a state: every per-tile array, the buildings, population and step.
export function digest(st) {
  const h = createHash('sha1');
  for (const k of Object.keys(st).sort()) if (ArrayBuffer.isView(st[k])) h.update(new Uint8Array(st[k].buffer, st[k].byteOffset, st[k].byteLength));
  h.update(JSON.stringify(st.buildings)).update(`${st.pop}:${st.step}`);
  return h.digest('hex');
}

// A wet road tile with at most one road neighbour: a bridge that stops in the water.
function deadBridges(st) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = x + y * N;
    if (!st.road[t] || !st.water[t]) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
      const X = x + dx, Y = y + dy, u = X + Y * N;
      return X >= 0 && Y >= 0 && X < N && Y < N && (st.road[u] || st.highway?.[u]);
    }).length;
    if (nb <= 1) out.push(`${x},${y}`);
  }
  return out;
}

// Lots 3+ on a side line up with the blocks: a 7-wide side may cover one road line,
// a 7x7 a cross, a 3x3 none. The airport, the suspension bridge (it spans a road on
// purpose) and buildings at sea are exempt. A water landmark that found no lot on the
// grid (b.offGrid) may also cover the road line along its shore edge.
function misaligned(st) {
  const out = [];
  for (const b of st.buildings) {
    if (b.kind === 'gone' || b.kind === 'airport' || b.kind === 'suspensionbridge' || st.sea[b.x + b.y * N] || Math.max(b.w, b.h) < 3) continue;
    let lat = 0;
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) if ((b.x + dx) % S === 0 || (b.y + dy) % S === 0) lat++;
    let allowed = (b.w === 7 ? b.h : 0) + (b.h === 7 ? b.w : 0) - (b.w === 7 && b.h === 7 ? 1 : 0);
    if (b.offGrid) allowed += b.offGrid === 'x' ? b.h : b.w;   // a water landmark shifted onto the shore's road line
    if (b.kind === 'station' && Math.max(b.w, b.h) === 5) allowed += 1;   // the 5-tile station spans the street across the line
    if (lat > allowed) out.push(`${b.kind} ${b.w}x${b.h}@${b.x},${b.y} covers ${lat} road-line tiles (max ${allowed})`);
  }
  return out;
}

// Every landmark due by now was placed (or skipped for this terrain). Spread buildings
// (shops, water towers, ...) may simply find no room in a full city: not reported.
function missingSpecials(st) {
  const out = [];
  SPECIALS.forEach((s, i) => { if (s.at <= st.pop && !st.specialDone[i] && isLandmark(s)) out.push(`${s.kind} (${s.at.toLocaleString('en-US')})`); });
  return out;
}

export function checkCity({ seed, biome, heavy }) {
  const name = `${seed}/${biome}`, fails = {}, warns = {};
  const fail = (check, msg) => (fails[check] ??= []).push(`${name}: ${msg}`);
  const warn = (check, msg) => (warns[check] ??= []).push(`${name}: ${msg}`);
  const c = new City(seed, biome), up = new Map();

  // Up: the ×1.3 sweep to 1M. Population never drops, checked after every step;
  // no dead-end bridges on the way.
  let drops = 0;
  globalThis.__step = (st, before) => {
    if (st.pop < before && drops++ < 3) fail('pop never drops', `${before} -> ${st.pop} at step ${st.step}`);
  };
  const sweep = [];
  for (let p = 30; ; p = Math.min(1e6, Math.ceil(p * 1.3))) {
    const st = c.growTo(p);
    up.set(p, digest(st));
    sweep.push(p);
    if (p >= 2000) for (const at of deadBridges(st).slice(0, 2)) fail('no dead-end bridges', `at ${at}, pop ${st.pop}`);
    if (p === 1e6) break;
  }

  // At 1M: layout and landmarks.
  const st = c.st;
  for (const m of misaligned(st).slice(0, 3)) fail('lots line up with blocks', m);
  for (const m of missingSpecials(st)) fail('landmarks placed by 1M', `never placed: ${m}`);
  // Planned sites (planLandmarks): each landmark opens inside its own, at the first try.
  for (const k of st.planMiss) warn('landmarks on their sites', `no site planned for ${k}`);
  SPECIALS.forEach((s, i) => {
    if (st.planOf[i] >= 0 && st.specialFails[i]) fail('landmarks on their sites', `${s.kind} (${s.at.toLocaleString('en-US')}) turned down ${st.specialFails[i]}×`);
  });
  for (const b of st.buildings) {
    const own = st.plans.filter((p) => p.kind === b.kind);
    if (b.kind === 'gone' || !own.length) continue;
    if (!own.some((p) => b.x >= p.x && b.y >= p.y && b.x + b.w <= p.x + p.w && b.y + b.h <= p.y + p.h))
      fail('landmarks on their sites', `${b.kind} ${b.w}x${b.h} at ${b.x},${b.y} outside its planned site`);
  }
  const L = st.buildings.filter(isLandmark);
  if (L.length !== cityStats(st).landmarks) fail('landmark count', `list ${L.length} vs stats ${cityStats(st).landmarks}`);
  if (L.filter((b) => b.kind === 'station').length > 3) fail('landmark count', 'more than 3 train stations');

  // Same states whichever way you arrive: back down, and a fresh city.
  const near = (q) => sweep.find((p) => p >= q);
  for (const q of [near(100000), near(3000)]) if (digest(c.growTo(q)) !== up.get(q)) fail('same state up and down', `differs at ${q} going down`);
  const mid = near(20000);
  if (digest(new City(seed, biome).growTo(mid)) !== up.get(mid)) fail('same state up and down', `fresh city differs at ${mid}`);

  if (heavy) {                                         // a random walk up and down, each state against a fresh city
    let s = 700 + (seed.length * 37) % 250, r = seed.length * 7919;
    const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 2 ** 32), toP = (v) => Math.round(10 ** (v / 1000 * 6));
    const fresh = new Map();
    for (let i = 0; i < 40; i++) {
      s = Math.max(300, Math.min(1000, s + Math.round((rnd() - 0.55) * 40)));
      const p = toP(s), a = digest(c.growTo(p));
      if (!fresh.has(p)) fresh.set(p, digest(new City(seed, biome).growTo(p)));
      if (a !== fresh.get(p)) fail('same state up and down', `random walk differs at ${p}`);
    }
  }
  // The state fingerprint at each population of the sweep up: test.mjs heavy compares
  // them with the last heavy run, to prove a growth refactor changed nothing.
  return { name, fails, warns, prints: Object.fromEntries(up) };
}

if (parentPort && workerData?.job === 'growth') parentPort.postMessage(checkCity(workerData));
