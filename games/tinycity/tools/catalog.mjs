#!/usr/bin/env node
// Writes CATALOG.md: every kind, when it appears, its lot sizes and stages, where
// it goes, and how many there really are at 10k / 100k / 1M people (grown in the
// four quick-test cities, one per terrain) with their average spacing at 1M.
// From games/tinycity:  node tools/catalog.mjs      (about 20 s)
// Regenerate whenever tiers.js changes, and at every version.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PARTS } from './lib/parts.mjs';
import { ROADS, FIELDS, CITY } from './lib/roads.mjs';
import { City, isLandmark } from '../src/growth.js';
import { SPECIALS } from '../src/tiers.js';
import { allKinds, sizesOf, ROOT } from './lib/kinds.mjs';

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
  const lot = (s) => (s.opens ? `${s.opens}x${s.opens}` : `${s.w}x${s.h}`);   // opens: built smaller on its site first
  const sizes = [...new Set(real.filter((s) => s.w).map(lot))];
  const grows = real.filter((s) => s.replaces === kind || s.growsIn || s.grows || s.dockGrow);
  let stages = grows.length >= 1 && real.length > 1 && (grows.length > 1 || grows[0].dockGrow) ? real.map((s) => `${lot(s)} ${k(s.at)}`).join(' → ')
    : real.length > 3 ? `${real.length} entries, ${k(real[0].at)}–${k(real[real.length - 1].at)}` : real.map((s) => `${s.w ? lot(s) + ' ' : ''}${k(s.at)}`).join(', ');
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
// Road and bridge types, or farm fields, with their close-ups.
function roadTable(list = ROADS, dir = 'roads') {
  return table(list.map((r) => ({
    preview: existsSync(`${ROOT}previews/${dir}/${r.name}.jpg`) ? `<img src="previews/${dir}/${r.name}.jpg" width="160" alt="${r.label}">` : '',
    label: r.label, note: r.note, pop: r.pop.toLocaleString('en'),
  })), [['Preview', 'preview'], ['Type', 'label'], ['What it is', 'note'], ['Pictured at', 'pop']]);
}

// Reusable parts with the kinds that draw each (directly or through helpers).
function partRows() {
  const lines = readFileSync(ROOT + 'src/models.js', 'utf8').split('\n'), decls = [];
  lines.forEach((l, i) => { const m = l.match(/^(?:export )?function (\w+)\(/); if (m) decls.push([m[1], i]); });
  const body = new Map(decls.map(([n, s], i) => [n, lines.slice(s, decls[i + 1]?.[1] ?? lines.length).join('\n')]));
  const kinds = allKinds().filter((k) => body.has(k)), kindSet = new Set(kinds);
  // Functions each kind reaches through helper calls (not through other kinds).
  const names = [...body.keys()], calls = new Map(names.map((n) => [n, names.filter((m) => m !== n && new RegExp(`\\b${m}\\(`).test(body.get(n)))]));
  const reach = (k) => { const seen = new Set([k]), todo = [k]; while (todo.length) for (const m of calls.get(todo.pop())) if (!seen.has(m) && !kindSet.has(m)) { seen.add(m); todo.push(m); } return [...seen].map((n) => body.get(n)).join('\n'); };
  const reached = new Map(kinds.map((k) => [k, reach(k)]));
  const FENCED = readFileSync(ROOT + 'src/models.js', 'utf8').match(/const FENCED = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const fenced = [...FENCED.matchAll(/^\s+(\w+):/gm)].map((m) => m[1]);
  const renderer = readFileSync(ROOT + 'src/renderer.js', 'utf8');
  // Kiosks, outdoor gyms and trash cans come from the AMENITIES table, not calls.
  const AM = readFileSync(ROOT + 'src/models.js', 'utf8').match(/const AMENITIES = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const amUsers = (key) => [...AM.matchAll(/(\w+): \{([^}]*)\}/g)].filter((m) => new RegExp(`\\b${key}:`).test(m[2])).map((m) => m[1]);
  const AM_KEY = { kiosk: 'kiosk', outdoorGym: 'gym', trashCan: 'bin' };
  return PARTS.map((p) => {
    const re = new RegExp(`\\b${p.name}\\(`);
    const users = p.name === 'perimeterFence' ? fenced : AM_KEY[p.name] ? amUsers(AM_KEY[p.name]) : kinds.filter((k) => re.test(reached.get(k)));
    const street = p.file === 'figures.js' && new RegExp(`F\\.${p.name}\\(|\\b${p.name}\\(`).test(renderer);
    return { ...p, users, street };
  });
}
const parts = partRows();
// One table per group.
function partTables() {
  const groups = [...new Set(PARTS.map((p) => p.group))];
  return groups.map((g) => `### ${g}\n\n` + table(parts.filter((p) => p.group === g).map((p) => ({
    preview: existsSync(`${ROOT}previews/parts/${p.name}.jpg`) ? `<img src="previews/parts/${p.name}.jpg" width="160" alt="${p.name}">` : '',
    name: p.name, file: p.file, sample: '`' + p.draw.replace(/\|/g, '\\|') + '`',
    users: (p.users.length ? `${p.users.length}: ${p.users.slice(0, 8).join(', ')}${p.users.length > 8 ? '…' : ''}` : '–') + (p.street ? ' · street life' : ''),
  })), [['Preview', 'preview'], ['Part', 'name'], ['File', 'file'], ['Used by', 'users'], ['Sample call', 'sample']])).join('\n\n');
}

const out = `# TinyCity catalogue

Generated by \`node tools/catalog.mjs\` from \`src/tiers.js\` and four grown cities
(${CITIES.map(([s, b]) => `${s}/${b}`).join(', ')}). Don't edit by hand: regenerate.

## What's in here

- **Landmarks**: one-off buildings a city gets at a set population (the well at 25,
  the zoo at 35k, the sky spire at 400k), listed in the city's landmark panel with
  a name. Some grow in stages: replaced by a bigger lot later.
- **Spread buildings**: common buildings added many times as the city grows (shops,
  sports fields, playgrounds, water towers, ships), each placed as far as possible
  from others of its kind. Also from \`SPECIALS\`, but not shown as landmarks.
- **Grown buildings**: what the simulation builds by itself, not from \`SPECIALS\`:
  houses, family houses, mansions, towers, farms and industry. They make up
  almost all of the city.
- **Reusable parts**: not buildings. The people, vehicles, animals, plants,
  furniture and fences that many models draw inside their lots (\`src/figures.js\`
  and helpers in \`src/models.js\`). Reuse them in a new model instead of
  drawing your own.
- **Roads and bridges**: drawn by \`src/renderer.js\` as part of the ground, not as
  models. Streets are upgraded as the city grows (dirt, street, avenue,
  boulevard) and bridges change style with the population.

## Columns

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

## Reusable parts (${PARTS.length})

Listed in \`tools/lib/parts.mjs\` with a sample call (the one drawn here). In
\`models.js\`, figures are called as \`person(B, …)\`; helpers as \`bench(B, …)\`.
**Used by**: the building kinds that draw it (directly or through other helpers);
"street life" means \`renderer.js\` also draws it on roads, pavements or fields.

${partTables()}

## Roads and bridges (${ROADS.length})

Close-ups of ${CITY.seed} (${CITY.biome}) with its buildings hidden, drawn by
\`node tools/previews.mjs\` (spots in \`tools/lib/roads.mjs\`, retaken when the
growth or drawing code changes). Road levels come from \`growth.js\`; looks from
\`renderer.js\` → \`syncGround\` (\`ROAD_COL\`, \`ROAD_W\`, \`bridgeStage\`) and \`drawHighway\`.

${roadTable()}

## Fields (${FIELDS.length})

Farm fields by crop (\`growth.js\` → \`plantFields\`), drawn on the ground by
\`renderer.js\` → \`syncGround\`, not as models: close-ups of the same city. On snow
maps the rows are white. Pictured by \`node tools/previews.mjs\` like the roads.

${roadTable(FIELDS, 'fields')}
`;
writeFileSync(ROOT + 'CATALOG.md', out);
// The same data for models.html.
const json = {
  kinds: [...landmarks.map((r) => ({ ...r, category: 'landmark' })), ...spread.map((r) => ({ ...r, category: 'spread' })), ...grown.map((r) => ({ ...r, category: 'grown' }))]
    .map(({ preview, ...r }) => ({ ...r, sizes: sizesOf(r.kind) })),
  parts: parts.map(({ name, group, file, draw, users, street }) => ({ name, group, file, draw, users, street })),
};
writeFileSync(ROOT + 'previews/catalog.json', JSON.stringify(json) + '\n');
console.log(`CATALOG.md: ${landmarks.length} landmarks, ${spread.length} spread, ${grown.length} grown kinds`);
