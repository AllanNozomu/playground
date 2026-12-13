// Which model kinds exist, at which lot sizes, and which ones a change touched.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SPECIALS } from '../../src/tiers.js';

export const ROOT = new URL('../../', import.meta.url).pathname;   // games/tinycity/
const MODELS = ROOT + 'src/models.js';

// Every kind getModel can draw: the names in its `({ farm, well, ... })[b.kind]` table, plus house.
export function allKinds() {
  const src = readFileSync(MODELS, 'utf8');
  const m = src.match(/\(\{([^}]*)\}\)\[b\.kind\]/);
  if (!m) throw new Error('kinds: getModel table not found in models.js');
  return ['house', ...m[1].split(',').map((s) => s.split(':')[0].trim()).filter(Boolean)];   // `parish: church` is the kind parish
}

// Lot sizes [w, h] each kind really gets. SPECIALS gives most; the rest come from growth.js.
const EXTRA = {
  house: [[1, 1]], big: [[2, 2], [3, 3]], industry: [[1, 1], [2, 2], [3, 3]], farm: [[1, 1]],
  mansion: [[2, 2]], house2: [[2, 1]], lhouse: [[2, 2]], station: [[3, 1], [5, 1], [7, 3]],
  railterminal: [[7, 7]], suspensionbridge: [[5, 1], [9, 1]], icerink: [[2, 1]],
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
  let kinds = null;
  if (has(/^src\/(figures|rng)\.js$/)) kinds = 'all';
  else if (files.has('src/models.js')) kinds = kindsFromDiff(git('diff', '-U0', since, '--', 'src/models.js'));
  return {
    files: [...files],
    kinds,
    growth: has(/^src\/(growth|tiers|rng)\.js$/),
    page: has(/^(src\/(renderer|main|preview)\.js|src\/style\.css|index\.html)$/),
    tools: has(/^tools\//),
  };
}

// Top-level declarations of a source file, in order: { name, line (where the
// declaration starts), start (with the comment lines just above it), end (last
// non-blank line before the next one), text (line .. up to the next declaration) }.
// Shared by kindsFromDiff and tools/where.mjs.
export function scanDecls(file) {
  const lines = readFileSync(file, 'utf8').split('\n'), out = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(?:export )?(?:async )?(?:function\*? |class |const |let )(\w+)/);
    if (m) out.push({ name: m[1], line: i + 1 });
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

// Map changed lines of models.js to the kinds that draw them: a kind's own function,
// or any kind that calls (directly or not) a changed helper. Shared code reached
// through getModel itself (Builder, FENCED, ...) means all kinds.
const HOUSE_STYLES = new Set(['house', 'block', 'apartment', 'tower']);
function kindsFromDiff(diff) {
  const scan = scanDecls(MODELS), decls = scan.map((d) => [d.name, d.line]);
  const body = new Map(scan.map((d) => [d.name, d.text]));
  const owner = (ln) => { let o = null; for (const [n, s] of decls) { if (s > ln) break; o = n; } return o; };
  const changed = new Set();
  for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = +m[1], n = m[2] === undefined ? 1 : +m[2];
    for (let ln = start; ln <= start + Math.max(0, n - 1); ln++) { const o = owner(ln); if (o) changed.add(o); }
  }
  if (process.env.DEBUG_KINDS) console.error('changed in models.js:', [...changed].join(', '));
  const kinds = new Set(allKinds());
  const out = new Set(), seen = new Set(), queue = [...changed];
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    if (name === 'getModel' || name === 'modelKey') return 'all';
    if (HOUSE_STYLES.has(name)) { out.add('house'); continue; }  // getModel picks these by height
    if (kinds.has(name)) { out.add(name); continue; }           // a kind's own function: stop here
    const re = new RegExp(`\\b${name}\\b`);
    for (const [n, text] of body) if (n !== name && !seen.has(n) && re.test(text)) queue.push(n);
  }
  return out;
}
