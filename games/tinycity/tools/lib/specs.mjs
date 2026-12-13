// Catalogue facts that need no grown city: read from SPECIALS (tiers.js) and the
// source each time, so they are never stale. Used by tools/catalog.mjs (CATALOG.md,
// previews/catalog.json) and tools/where.mjs.
import { readFileSync } from 'node:fs';
import { PARTS } from './parts.mjs';
import { SPECIALS } from '../../src/tiers.js';
import { allKinds, ROOT } from './kinds.mjs';

export const FLAGS = ['big', 'faceRoad', 'rotatable', 'grows', 'growsIn', 'clearsCore', 'woods', 'bridge', 'water', 'sea', 'dock', 'rail', 'airport', 'terminal', 'offshore'];

// Display names, read from main.js (it needs a browser, so it isn't imported).
const main = readFileSync(ROOT + 'src/main.js', 'utf8');
const block = main.slice(main.indexOf('const LANDMARK_NAMES'), main.indexOf('};', main.indexOf('const LANDMARK_NAMES')));
export const NAMES = Object.fromEntries([...block.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));

export const k = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : String(n));
export const allowedIn = (specs, biome) => specs.some((s) => (!s.only || s.only.includes(biome)) && !s.not?.includes(biome));

// The SPECIALS entries of each kind.
export const bySpec = new Map();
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
export const terrain = (specs) => {
  const only = [...new Set(specs.flatMap((s) => s.only || []))], not = [...new Set(specs.flatMap((s) => s.not || []))];
  return only.length ? only.join(', ') + ' only' : not.length ? 'not ' + not.join(', ') : 'all';
};

// What SPECIALS says about a kind: name, first population, stages, place, terrain,
// flags. `real` (the entries that build something) is returned for the caller's counts.
// Names fall back as in main.js (capitalised kind).
export function specFacts(kind) {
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
  return {
    real,
    name: NAMES[kind] || kind.charAt(0).toUpperCase() + kind.slice(1), first, stages: stages || sizes.join(', ') || '–',
    place: [...new Set(real.map((s) => s.place).filter(Boolean))].join(', ') || '–',
    terrain: terrain(real), flags: flags.join(', ') || '–',
  };
}

// Reusable parts with the kinds that draw each (directly or through helpers).
export function partRows() {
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
  // Kiosks and outdoor gyms come from the AMENITIES table, not calls.
  const AM = readFileSync(ROOT + 'src/models.js', 'utf8').match(/const AMENITIES = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const amUsers = (key) => [...AM.matchAll(/(\w+): \{([^}]*)\}/g)].filter((m) => new RegExp(`\\b${key}:`).test(m[2])).map((m) => m[1]);
  const AM_KEY = { kiosk: 'kiosk', outdoorGym: 'gym' };
  return PARTS.map((p) => {
    const re = new RegExp(`\\b${p.name}\\(`);
    const users = p.name === 'perimeterFence' ? fenced : AM_KEY[p.name] ? amUsers(AM_KEY[p.name]) : kinds.filter((k) => re.test(reached.get(k)));
    const street = p.file === 'figures.js' && new RegExp(`F\\.${p.name}\\(|\\b${p.name}\\(`).test(renderer);
    return { ...p, users, street };
  });
}
