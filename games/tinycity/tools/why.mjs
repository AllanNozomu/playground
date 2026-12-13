#!/usr/bin/env node
// Why a landmark never gets placed. From games/tinycity:
//   node tools/why.mjs <seed> <biome> <kind> [pop]     e.g.  node tools/why.mjs Fieldden beach marina
//
// Grows the city to pop (default 1,000,000) and, for the first and the last time
// placeSpecial tried that kind, counts why each candidate lot was turned down (lots
// off the block grid or the bus site are not counted). The game code on disk is not
// changed: tools/lib/node-hooks.mjs adds the counters in memory.
import { register } from 'node:module';
register('./lib/node-hooks.mjs', import.meta.url, { data: { why: true } });
const { City } = await import('../src/growth.js');

const [seed, biome, kind, pop = '1000000'] = process.argv.slice(2);
if (!kind) { console.log('usage: node tools/why.mjs <seed> <biome> <kind> [pop]'); process.exit(1); }

let tries = 0, first = null, firstPop = 0, last = null, lastPop = 0, cur = null, at = 0;
globalThis.__whyStart = (spec, s) => {
  cur = spec.kind === kind ? new Map() : null;
  if (cur) { tries++; last = cur; at = spec.at; lastPop = s.pop; if (!first) { first = cur; firstPop = lastPop; } }
};
globalThis.__why = (reason) => { if (cur) cur.set(reason, (cur.get(reason) || 0) + 1); };

const city = new City(seed, biome);
const st = city.growTo(+pop);
const placed = st.buildings.filter((b) => b && b.kind === kind);
console.log(`${seed}/${biome} at ${st.pop.toLocaleString('en-US')} people: ${kind} (from ${at.toLocaleString('en-US')}) ` +
  (placed.length ? `placed ${placed.length}× (${placed.map((b) => `${b.w}x${b.h} at ${b.x},${b.y}`).join(', ')})` : 'not placed') + `, ${tries} tries`);
const show = (m, p, label) => {
  console.log(`${label} (at ${p.toLocaleString('en-US')} people), lots turned down by reason:`);
  const blocked = [...m].filter(([r]) => r.startsWith('a building')).sort((a, b) => b[1] - a[1]);
  const rest = [...m].filter(([r]) => !r.startsWith('a building'));
  const n = blocked.reduce((s, [, k]) => s + k, 0);
  if (n) rest.push([`a building it may not clear (${blocked.slice(0, 5).map(([r, k]) => `${r.split(': ')[1]} ${k}`).join(', ')}${blocked.length > 5 ? ', …' : ''})`, n]);
  for (const [r, k] of rest.sort((a, b) => b[1] - a[1])) console.log(`  ${String(k).padStart(6)}  ${r}`);
};
if (first) show(first, firstPop, 'First try');
if (last && last !== first) show(last, lastPop, 'Last try');
