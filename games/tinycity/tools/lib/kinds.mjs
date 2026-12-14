// Which model kinds exist, at which lot sizes, and which ones a change touched.
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SPECIALS } from '../../src/tiers.js';
import { KINDS } from '../../src/kinds/index.js';      // three-free: no hooks needed

export const ROOT = new URL('../../', import.meta.url).pathname;   // games/tinycity/

// The source files models are drawn from: models.js (Builder, getModel), parts.js
// (shared parts) and the kind families in src/kinds/ (not the registry or index).
export const MODEL_FILES = ['src/models.js', 'src/parts.js',
  ...readdirSync(ROOT + 'src/kinds').filter((f) => f.endsWith('.js') && f !== 'registry.js' && f !== 'index.js').sort().map((f) => 'src/kinds/' + f)];
const REGISTRY = ['src/kinds/registry.js', 'src/kinds/index.js'];

// Every kind getModel can draw: the entries in src/kinds/.
export function allKinds() {
  return [...KINDS.keys()];
}

// The entry fields growth.js reads (REC, PLAIN_KINDS, NOT_LANDMARK), for the growth cache.
export const growthFields = () => JSON.stringify([...KINDS].map(([k, e]) => [k, e.landmark, e.plain, e.rec]));

// Lot sizes [w, h] each kind really gets. SPECIALS gives most; the rest come from growth.js.
const EXTRA = {
  house: [[1, 1]], big: [[2, 2], [3, 3]], industry: [[1, 1], [2, 2], [3, 3]], farm: [[1, 1]],
  mansion: [[2, 2]], house2: [[2, 1]], lhouse: [[2, 2]], station: [[3, 1], [5, 1], [7, 3]],
  railterminal: [[7, 7]], suspensionbridge: [[5, 1], [9, 1]], icerink: [[2, 1]], field: [[1, 1]],
};
export function sizesOf(kind) {
  const seen = new Map();
  for (const s of SPECIALS) if (s.kind === kind && s.w > 0 && s.h > 0) {
    const [w, h] = s.opens ? [s.opens, s.opens] : [s.w, s.h];      // opens: built smaller on its site first
    seen.set(`${w}x${h}`, [w, h]);
  }
  for (const wh of EXTRA[kind] || []) seen.set(wh.join('x'), wh);
  return seen.size ? [...seen.values()] : [[1, 1], [2, 1], [2, 2], [3, 3]];
}
// Kinds that reach past their lot on purpose: into the water (ports, ships, rigs, the
// marina), over the river (the bridge), wall adverts (house, big), the ski slope.
export const OVERHANG_OK = new Set(['port', 'seaport', 'marina', 'oilrig', 'ship', 'cruise', 'suspensionbridge', 'house', 'big', 'skiresort']);

// Storeys to try: house and big change style with height (house, block, apartment, tower).
export const floorsOf = (kind, v) => kind === 'house' || kind === 'big'
  ? [1, 2, 3, 5, 8, 14, 20, 40, 80][v % 9] : 1 + (v % 3);

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// What changed in games/tinycity since `since` (default: HEAD, i.e. uncommitted work).
// Returns { files, kinds: Set | 'all' | null, growth, page, tools }.
export function touched(since = 'HEAD') {
  try { git('rev-parse', '--git-dir'); } catch { return { files: [], kinds: 'all', growth: true, page: false, tools: false }; } // not in git: check all
  const files = new Set([
    ...git('diff', '--name-only', '--relative', since, '--', '.').split('\n'),
    ...git('ls-files', '--others', '--exclude-standard', '--', '.').split('\n'),
  ].filter(Boolean));
  const has = (re) => [...files].some((f) => re.test(f));
  let kinds = null, entries = false;
  if (has(/^src\/(figures|rng)\.js$/) || REGISTRY.some((f) => files.has(f))) kinds = 'all';
  else if (MODEL_FILES.some((f) => files.has(f))) {
    const r = kindsFromDiff((f) => (files.has(f) ? diffOf(since, f) : ''));
    kinds = r.kinds; entries = r.entries;
  }
  return {
    files: [...files],
    kinds,
    growth: has(/^src\/(growth|tiers|rng)\.js$/) || REGISTRY.some((f) => files.has(f)) || entries,
    page: has(/^(src\/(renderer|main|preview)\.js|src\/style\.css|index\.html)$/),
    tools: has(/^tools\//),
  };
}

// A new file (untracked) diffs against nothing: every line is new.
function diffOf(since, f) {
  const d = git('diff', '-U0', since, '--', f);
  if (d) return d;
  const n = readFileSync(ROOT + f, 'utf8').split('\n').length;
  return `@@ -0,0 +1,${n} @@`;
}

// Top-level declarations of a source file, in order: { name, line (where the
// declaration starts), start (with the comment lines just above it), end (last
// non-blank line before the next one), text (line .. up to the next declaration) }.
// A kind's registry entry, `defineKind('zoo', …)`, is the declaration `defineKind:zoo`
// with `entry: 'zoo'`. Shared by kindsFromDiff and tools/where.mjs.
export function scanDecls(file) {
  const lines = readFileSync(file, 'utf8').split('\n'), out = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(?:export )?(?:async )?(?:function\*? |class |const |let )(\w+)/);
    if (m) out.push({ name: m[1], line: i + 1 });
    const e = l.match(/^defineKind\('(\w+)'/);
    if (e) out.push({ name: 'defineKind:' + e[1], entry: e[1], line: i + 1 });
  });
  out.forEach((d, i) => {
    const next = out[i + 1]?.line ?? lines.length + 1;
    d.text = lines.slice(d.line - 1, next - 1).join('\n');
    let s = d.line;
    while (s > 1 && /^\s*\/\//.test(lines[s - 2]) && (!out[i - 1] || s - 1 > out[i - 1].line)) s--;
    d.start = s;
    let e = next - 1;
    while (e > d.line && (/^\s*$/.test(lines[e - 1]) || /^\/\//.test(lines[e - 1]))) e--;
    d.end = e;
  });
  return out;
}

// Map changed lines of the model files to the kinds that draw them: a kind's entry
// or its own function, or any kind that calls (directly or not) a changed helper,
// across files. Shared code reached through getModel itself (Builder, modelKey,
// drawModel, ...) means all kinds. `entries`: a registry entry changed (growth reads
// some of their fields, so growth is checked too).
const ALL_OF = new Set(['getModel', 'modelKey', 'drawModel', 'Builder', 'makeMaterials', 'paint']);
function kindsFromDiff(diffOf) {
  const decls = [], changed = new Set();
  for (const f of MODEL_FILES) {
    const scan = scanDecls(ROOT + f);
    decls.push(...scan);
    const owner = (ln) => { let o = null; for (const d of scan) { if (d.line > ln) break; o = d; } return o; };
    for (const m of diffOf(f).matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = +m[1], n = m[2] === undefined ? 1 : +m[2];
      for (let ln = start; ln <= start + Math.max(0, n - 1); ln++) { const o = owner(ln); if (o) changed.add(o.name); }
    }
  }
  if (process.env.DEBUG_KINDS) console.error('changed:', [...changed].join(', '));
  const kinds = new Set(allKinds()), byName = new Map(decls.map((d) => [d.name, d]));
  // Functions that draw a kind: its entry's `model` (house: house, block, apartment, tower).
  const drawer = new Map();
  for (const d of decls) if (d.entry) for (const m of d.text.matchAll(/\b(\w+)\(B, b\)|model: (\w+)/g)) {
    const fn = m[1] || m[2];
    if (byName.has(fn)) (drawer.get(fn) || drawer.set(fn, new Set()).get(fn)).add(d.entry);
  }
  const out = new Set(), seen = new Set(), queue = [...changed];
  let entries = false;
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    if (ALL_OF.has(name)) return { kinds: 'all', entries: true };
    const d = byName.get(name);
    if (d?.entry) { out.add(d.entry); entries = true; continue; }
    if (drawer.has(name)) { for (const k of drawer.get(name)) out.add(k); continue; }   // a kind's own function: stop here
    const re = new RegExp(`(?<![\\w.])${name}\\b`);
    for (const x of decls) if (x.name !== name && !seen.has(x.name) && re.test(x.text)) queue.push(x.name);
  }
  for (const k of out) if (!kinds.has(k)) out.delete(k);
  return { kinds: out, entries };
}
