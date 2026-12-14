#!/usr/bin/env node
// TinyCity checks. From games/tinycity:  node tools/test.mjs [quick|heavy] [options]
//
//   quick (default)  after every change, seconds. Checks only what the uncommitted
//                    changes touch: growth.js/tiers.js -> 4 cities (one per terrain);
//                    models.js, parts.js, src/kinds/ -> the kinds whose code or
//                    entry changed (4 variants each; an entry also checks growth).
//   heavy            before a push, or when asked. 20 cities (5 seeds × 4 terrains)
//                    with a random walk up and down; every kind, 12 variants; and a
//                    geometry hash per kind, compared with the last heavy run.
//
//   --all            check everything at this tier's size, whatever changed
//   --since=REF      compare with REF instead of HEAD (e.g. origin/main)
//   --kinds=a,b      check these model kinds (skips change detection for models)
//   --only=growth|models
//   --jobs=N         worker threads (default: half the cores)
//   --fresh          regrow every city, ignoring the cache of growth results
//   -v               print every problem, not just the first 10 per check
//
// Prints one line per check; exits 1 if any check fails. WARN lines don't fail.
import { Worker } from 'node:worker_threads';
import { cpus, setPriority } from 'node:os';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { allKinds, touched, growthFields, ROOT } from './lib/kinds.mjs';
import { progress } from './lib/progress.mjs';

const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const heavy = args.includes('heavy');
const verbose = args.includes('-v');
const only = opt('only');
const jobs = Math.max(1, +opt('jobs') || Math.floor(cpus().length / 2));
try { setPriority(10); } catch {}                     // stay out of the way of everything else
const t0 = performance.now();

// ---- what to run
const ch = touched(opt('since') || 'HEAD'), all = heavy || args.includes('--all') || ch.tools;
let growth = all || ch.growth;
let kinds = opt('kinds') ? opt('kinds').split(',') : all || ch.kinds === 'all' ? allKinds() : ch.kinds ? [...ch.kinds] : [];
if (only === 'growth') kinds = [];
if (only === 'models') growth = false;
const CITIES = heavy
  ? ['meadowbrook', 'Ashford', 'Millvale', 'Stonewick', 'Brookden'].flatMap((seed) => ['plains', 'desert', 'snow', 'beach'].map((biome) => ({ seed, biome })))
  : [['meadowbrook', 'plains'], ['Ashford', 'desert'], ['Millvale', 'snow'], ['Fieldden', 'beach']].map(([seed, biome]) => ({ seed, biome }));

console.log(`${heavy ? 'heavy' : 'quick'} · ${ch.files.length ? `changed: ${[...new Set(ch.files.map((f) => (f.startsWith('tools/') ? 'tools/…' : f)))].join(', ')}` : 'no changes since ' + (opt('since') || 'HEAD')}`);
if (!growth && !kinds.length) {
  console.log(ch.page ? 'Only page code changed: no automated check. Screenshot it: node tools/shot.mjs <link>' : 'Nothing to check.');
  process.exit(0);
}

// ---- growth results cached on disk: a city's checks depend only on these files and
// the kind entries' growth fields, so while none of them changes, its result is reused
// instead of growing it again (a model edit in src/kinds/ keeps the cache).
const OUT = ROOT + 'tools/out', CACHE = OUT + '/growth-cache.json';
const GROWTH_INPUTS = ['src/growth.js', 'src/tiers.js', 'src/rng.js', 'src/kinds/registry.js', 'tools/lib/growth-checks.mjs', 'tools/lib/node-hooks.mjs'];
const srcHash = createHash('sha1');
for (const f of GROWTH_INPUTS) srcHash.update(readFileSync(ROOT + f));
srcHash.update(growthFields());
const srcKey = srcHash.digest('hex').slice(0, 16), cacheKey = (c) => `${srcKey}/${c.seed}/${c.biome}/${heavy ? 'heavy' : 'quick'}`;
const cache = !args.includes('--fresh') && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

// ---- a small worker pool
const queue = [], results = [];
let reused = 0;
if (growth) for (const c of CITIES) {
  const hit = cache[cacheKey(c)];
  if (hit) { results.push({ job: 'growth', ...hit }); reused++; }
  else queue.push({ job: 'growth', file: './lib/growth-checks.mjs', ...c, heavy });
}
if (kinds.length) {                                    // spread kinds over the workers, big ones first
  const n = Math.min(jobs * 2, kinds.length), parts = Array.from({ length: n }, () => []);
  kinds.forEach((k, i) => parts[i % n].push(k));
  for (const p of parts) queue.push({ job: 'models', file: './lib/model-checks.mjs', kinds: p, variants: heavy ? 12 : 4, hash: heavy });
}
const bar = progress(queue.length, 'jobs');
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  while (queue.length) {
    const { file, ...data } = queue.shift();
    results.push(await new Promise((res, rej) => {
      const w = new Worker(new URL(file, import.meta.url), { workerData: data });
      w.once('message', (m) => res({ job: data.job, ...m }));
      w.once('error', (e) => res({ job: data.job, crash: `${data.seed || data.kinds.join(',')}: ${e.message}` }));
    }));
    bar.tick();
  }
}));
bar.end();

// ---- report
let failed = false;
const line = (state, name, detail, items = []) => {
  if (state === 'FAIL') failed = true;
  console.log(`${state.padEnd(4)} ${name.padEnd(30)} ${detail}`);
  for (const i of verbose ? items : items.slice(0, 10)) console.log(`       ${i}`);
  if (!verbose && items.length > 10) console.log(`       … ${items.length - 10} more (-v)`);
};
for (const r of results) if (r.crash) line('FAIL', 'worker crashed', '', [r.crash]);

const G = results.filter((r) => r.job === 'growth' && !r.crash);
if (G.length) {
  const checks = ['pop never drops', 'no dead-end bridges', 'lots line up with blocks', 'landmark count', 'landmarks placed by 1M', 'landmarks on their sites', 'same state up and down'];
  for (const c of checks) {
    const items = G.flatMap((r) => r.fails[c] || []);
    line(items.length ? 'FAIL' : 'PASS', `growth: ${c}`, items.length ? `${items.length} problem(s)` : `${G.length} cities${reused ? ` (${reused} from cache)` : ''}`, items);
  }
  for (const c of new Set(G.flatMap((r) => Object.keys(r.warns || {})))) {
    const items = G.flatMap((r) => r.warns[c] || []);
    line('WARN', `growth: ${c}`, `${items.length} warning(s)`, items);
  }
  // Keep this run's results for the next (only this source version: old keys go).
  const keep = Object.fromEntries(Object.entries(existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}).filter(([k]) => k.startsWith(srcKey + '/')));
  for (const r of G) { const [seed, biome] = r.name.split('/'); const { job, ...res } = r; keep[cacheKey({ seed, biome })] = res; }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(CACHE, JSON.stringify(keep));
  if (heavy) {                                         // state fingerprints per city, against the last heavy run
    const file = OUT + '/growth.json', prints = Object.fromEntries(G.map((r) => [r.name, r.prints]));
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    writeFileSync(file, JSON.stringify(prints));
    if (!prev) line('INFO', 'growth: state fingerprints', `saved for ${G.length} cities (compared on the next heavy run)`);
    else {
      const diff = G.flatMap((r) => {
        const old = prev[r.name];
        if (!old) return [`${r.name}: new city`];
        const at = Object.keys(r.prints).map(Number).sort((a, b) => a - b).find((p) => old[p] !== r.prints[p]);
        return at === undefined ? [] : [`${r.name}: first differs at ${at.toLocaleString('en-US')}`];
      });
      line(diff.length ? 'INFO' : 'PASS', 'growth: states vs last heavy', diff.length ? `${diff.length} city(ies) changed` : 'unchanged', diff);
    }
  }
}

const Mr = results.filter((r) => r.job === 'models' && !r.crash);
if (Mr.length) {
  const built = Mr.reduce((s, r) => s + r.built, 0), what = heavy || kinds.length > 12 ? `${kinds.length} kinds` : kinds.join(', ');
  const errors = Mr.flatMap((r) => r.errors), zf = Mr.flatMap((r) => r.zfight), over = Mr.flatMap((r) => r.over);
  line(errors.length ? 'FAIL' : 'PASS', 'models: build', `${built.toLocaleString('en-US')} models (${what})`, errors);
  line(zf.length ? 'FAIL' : 'PASS', 'models: no z-fighting', zf.length ? `${zf.length} place(s)` : 'none', zf);
  if (over.length) line('WARN', 'models: inside the lot', `${over.length} draw past their lot edge, in tiles (by-design kinds: OVERHANG_OK in lib/kinds.mjs)`, over);
  if (heavy) {                                         // geometry hash per kind, against the last heavy run
    const hashes = Object.assign({}, ...Mr.map((r) => r.hashes)), dir = OUT, file = dir + '/geometry.json';
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(hashes, null, 1));
    if (!prev) line('INFO', 'models: geometry hash', `saved for ${Object.keys(hashes).length} kinds (compared on the next heavy run)`);
    else {
      const diff = Object.keys(hashes).filter((k) => prev[k] !== hashes[k]);
      line(diff.length ? 'INFO' : 'PASS', 'models: geometry vs last heavy', diff.length ? `${diff.length} kind(s) changed` : 'unchanged', diff);
    }
  }
}
if (ch.page) console.log('NOTE page code changed: screenshot it with node tools/shot.mjs <link>');
console.log(`${failed ? 'FAILED' : 'OK'} in ${((performance.now() - t0) / 1000).toFixed(1)} s (${jobs} workers)`);
process.exit(failed ? 1 : 0);
