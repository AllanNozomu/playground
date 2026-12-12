#!/usr/bin/env node
// Writes CATALOG.md: every kind, when it appears, its lot sizes and stages, where
// it goes, and how many there really are at 10k / 100k / 1M people (grown in the
// four quick-test cities, one per terrain) with their average spacing at 1M.
// From games/tinycity:  node tools/catalog.mjs      (about 20 s)
// Regenerate whenever tiers.js changes, and at every version.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { City, isLandmark } from '../src/growth.js';
import { SPECIALS } from '../src/tiers.js';
import { allKinds, ROOT } from './lib/kinds.mjs';

const CITIES = [['meadowbrook', 'plains'], ['Ashford', 'desert'], ['Millvale', 'snow'], ['Fieldden', 'beach']];
const POPS = [10000, 100000, 1000000];
const FLAGS = ['big', 'faceRoad', 'rotatable', 'grows', 'growsIn', 'clearsCore', 'woods', 'bridge', 'water', 'sea', 'dock', 'rail', 'airport', 'terminal', 'offshore'];

// Display names, read from main.js (it needs a browser, so it isn't imported).
const main = readFileSync(ROOT + 'src/main.js', 'utf8');
const block = main.slice(main.indexOf('const LANDMARK_NAMES'), main.indexOf('};', main.indexOf('const LANDMARK_NAMES')));
const NAMES = Object.fromEntries([...block.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));

const k = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : String(n));
const allowedIn = (specs, biome) => specs.some((s) => (!s.only || s.only.includes(biome)) && !s.not?.includes(biome));

// ---- grow the cities, counting each kind and measuring spacing
const counts = new Map(), spacing = new Map(), placedIn = new Map();
const add = (map, key, i, v) => { const a = map.get(key) || []; (a[i] ??= []).push(v); map.set(key, a); };
for (const [seed, biome] of CITIES) {
  const c = new City(seed, biome);
  POPS.forEach((p, i) => {
    const st = c.growTo(p), by = new Map();
    for (const b of st.buildings) if (b.kind !== 'gone') (by.get(b.kind) || by.set(b.kind, []).get(b.kind)).push(b);
    for (const kind of new Set([...allKinds(), ...by.keys()])) add(counts, kind, i, { biome, n: by.get(kind)?.length || 0 });
    if (p === 1e6) for (const [kind, list] of by) {
      (placedIn.get(kind) || placedIn.set(kind, new Set()).get(kind)).add(biome);
      if (list.length < 2) continue;
      const cx = (b) => b.x + b.w / 2, cy = (b) => b.y + b.h / 2;
      const near = list.map((a) => Math.min(...list.filter((b) => b !== a).map((b) => Math.hypot(cx(a) - cx(b), cy(a) - cy(b)))));
      (spacing.get(kind) || spacing.set(kind, []).get(kind)).push(near.reduce((s, d) => s + d, 0) / near.length);
    }
  });
}

// Average count over the cities whose terrain allows the kind.
const avg = (kind, i, specs) => {
  const rows = (counts.get(kind)?.[i] || []).filter((r) => !specs.length || allowedIn(specs, r.biome));
  if (!rows.length) return '–';
  const v = rows.reduce((s, r) => s + r.n, 0) / rows.length;
  return v === 0 ? '0' : v < 10 ? String(+v.toFixed(1)) : String(Math.round(v));
};

// ---- one row per kind
const bySpec = new Map();
for (const s of SPECIALS) (bySpec.get(s.kind) || bySpec.set(s.kind, []).get(s.kind)).push(s);
// SWAP in growth.js (not exported): a kind replaced by another on one terrain, e.g.
// tennis -> ice rink on snow. Read it from the source and apply it to the specs.
const growthSrc = readFileSync(ROOT + 'src/growth.js', 'utf8');
const swapSrc = growthSrc.match(/const SWAP = (\{.*\});/)?.[1] || '{}';
for (const [, biome, pairs] of swapSrc.matchAll(/(\w+): \{([^}]*)\}/g)) for (const [, from, to] of pairs.matchAll(/(\w+): '(\w+)'/g)) {
  const specs = bySpec.get(from) || [];
  bySpec.set(to, specs.map((x) => ({ ...x, kind: to, only: [biome] })));
  bySpec.set(from, specs.map((x) => ({ ...x, not: [...(x.not || []), biome] })));
}
const terrain = (specs) => {
  const only = [...new Set(specs.flatMap((s) => s.only || []))], not = [...new Set(specs.flatMap((s) => s.not || []))];
  return only.length ? only.join(', ') + ' only' : not.length ? 'not ' + not.join(', ') : 'all';
};
// One row per kind; names fall back as in main.js (capitalised kind).
const row = (kind) => {
  const specs = bySpec.get(kind) || [], real = specs.filter((s) => !s.retire);
  const first = real.length ? k(Math.min(...real.map((s) => s.at))) : '–';
  const sizes = [...new Set(real.filter((s) => s.w).map((s) => `${s.w}x${s.h}`))];
  const grows = real.filter((s) => s.replaces === kind || s.growsIn || s.grows);
  let stages = grows.length > 1 ? real.map((s) => `${s.w}x${s.h} ${k(s.at)}`).join(' → ')
    : real.length > 3 ? `${real.length} entries, ${k(real[0].at)}–${k(real[real.length - 1].at)}` : real.map((s) => `${s.w ? s.w + 'x' + s.h + ' ' : ''}${k(s.at)}`).join(', ');
  const retire = specs.find((s) => s.retire);
  if (retire) stages += ` · retires ${k(retire.at)}`;
  const flags = [...new Set(real.flatMap((s) => FLAGS.filter((f) => s[f])))];
  const spreadRec = real.some((s) => s.spread === 'rec'), spread = real.some((s) => s.spread);
  if (spreadRec) flags.unshift('spread: rec'); else if (spread) flags.unshift('spread');
  const other = real.find((s) => s.replaces && s.replaces !== kind && s.replaces !== 'rec-none');
  if (other) flags.push(`replaces ${other.replaces}`);
  const sp = spacing.get(kind);
  const due = real.length && real.some((s) => s.at <= 1e6);
  const missing = due && isLandmark({ kind }) ? CITIES.filter(([, b]) => allowedIn(real, b) && !placedIn.get(kind)?.has(b)).map(([s, b]) => `${s}/${b}`) : [];
  return {
    preview: existsSync(`${ROOT}previews/${kind}.jpg`) ? `<img src="previews/${kind}.jpg" width="160" alt="${kind}">` : '',
    kind, name: NAMES[kind] || kind.charAt(0).toUpperCase() + kind.slice(1), first, stages: stages || sizes.join(', ') || '–', place: [...new Set(real.map((s) => s.place).filter(Boolean))].join(', ') || '–',
    terrain: terrain(real), flags: flags.join(', ') || '–', counts: POPS.map((_, i) => avg(kind, i, real)).join(' / '),
    spacing: sp ? (sp.reduce((s, d) => s + d, 0) / sp.length).toFixed(1) : '–', missing: missing.join(', '),
  };
};

const kinds = [...new Set([...allKinds(), ...bySpec.keys()])];
const landmarks = kinds.filter((x) => bySpec.has(x) && isLandmark({ kind: x })).map(row).sort((a, b) => parseFloat(a.first) * (a.first.endsWith('k') ? 1000 : 1) - parseFloat(b.first) * (b.first.endsWith('k') ? 1000 : 1));
const spread = kinds.filter((x) => bySpec.has(x) && !isLandmark({ kind: x })).map(row).sort((a, b) => a.kind.localeCompare(b.kind));
const grown = kinds.filter((x) => !bySpec.has(x)).map(row).sort((a, b) => a.kind.localeCompare(b.kind));

const table = (rows, cols) => [`| ${cols.map((c) => c[0]).join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${cols.map((c) => r[c[1]]).join(' | ')} |`)].join('\n');
const out = `# TinyCity catalogue

Generated by \`node tools/catalog.mjs\` from \`src/tiers.js\` and four grown cities
(${CITIES.map(([s, b]) => `${s}/${b}`).join(', ')}). Don't edit by hand: regenerate.

- **First**: the population at which it's first due (it may wait for a free lot).
- **Stages**: lot size and population of each step when it grows or is replaced;
  "N entries" means it's added N times as the city grows.
- **Count**: how many there really are at 10k / 100k / 1M people, averaged over
  the cities whose terrain allows it. **Spacing**: average distance in tiles to
  the nearest one of the same kind at 1M.
- Flags and places are explained in \`CLAUDE.md\` → Placing landmarks.
- **Preview**: \`previews/<kind>.jpg\`, drawn by \`node tools/previews.mjs\` (largest lot, variant 0, plains).

## Landmarks (${landmarks.length})

${table(landmarks, [['Preview', 'preview'], ['Kind', 'kind'], ['Name', 'name'], ['First', 'first'], ['Stages', 'stages'], ['Place', 'place'], ['Terrain', 'terrain'], ['Flags', 'flags'], ['Count', 'counts'], ['Never placed by 1M', 'missing']])}

## Spread buildings (${spread.length})

${table(spread, [['Preview', 'preview'], ['Kind', 'kind'], ['First', 'first'], ['Stages', 'stages'], ['Place', 'place'], ['Terrain', 'terrain'], ['Flags', 'flags'], ['Count', 'counts'], ['Spacing', 'spacing']])}

## Grown by the simulation, not from SPECIALS (${grown.length})

Homes, farms and industry come from \`growth.js\` (\`tryNewBuilding\`, \`buildHome\`, \`newFarm\`, …), not from a population list.

${table(grown, [['Preview', 'preview'], ['Kind', 'kind'], ['Count', 'counts'], ['Spacing', 'spacing']])}
`;
writeFileSync(ROOT + 'CATALOG.md', out);
console.log(`CATALOG.md: ${landmarks.length} landmarks, ${spread.length} spread, ${grown.length} grown kinds`);
