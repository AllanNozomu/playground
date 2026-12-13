#!/usr/bin/env node
// Where is it? Line ranges to read instead of whole files. From games/tinycity:
//
//   node tools/where.mjs <name…> [-d2]   a function, const or kind in src/*.js:
//        its range, the same-file helpers it calls (with ranges; -d2 one level more),
//        who uses it, and for a kind or part its facts. Everything is read from the
//        code and SPECIALS on each run; only the counts at 10k/100k/1M and spacing
//        (they need grown cities) come from previews/catalog.json.
//   node tools/where.mjs --list <file>   outline: every top-level declaration with its range.
//
// Then read only that range (Read with offset/limit, or sed -n 'a,bp').
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { ROOT, scanDecls, allKinds } from './lib/kinds.mjs';
import { bySpec, specFacts, partRows } from './lib/specs.mjs';

const args = process.argv.slice(2);
const depth = args.includes('-d2') ? 2 : 1;
const SRC = readdirSync(ROOT + 'src').filter((f) => f.endsWith('.js')).map((f) => 'src/' + f);
const scans = new Map(SRC.map((f) => [f, scanDecls(ROOT + f)]));
const range = (d) => `${d.start}-${d.end}`;

if (args[0] === '--list') {
  const f = (args[1] || '').replace(/^.*?(src\/)/, '$1');
  const s = scans.get(f) || scans.get('src/' + f);
  if (!s) { console.log(`no such source file: ${args[1]} (one of ${SRC.join(', ')})`); process.exit(1); }
  for (const d of s) console.log(`${range(d).padEnd(11)} ${d.name}`);
  process.exit(0);
}
const names = args.filter((a) => !a.startsWith('-'));
if (!names.length) { console.log('usage: node tools/where.mjs <name…> [-d2] | --list <file>'); process.exit(1); }

const cat = existsSync(ROOT + 'previews/catalog.json') ? JSON.parse(readFileSync(ROOT + 'previews/catalog.json', 'utf8')) : { kinds: [], parts: [] };
const kinds = new Set(allKinds());
let partCache;
const parts = () => (partCache ??= partRows());
// The cached counts may be behind when growth or SPECIALS changed after the catalogue
// was written (uncommitted changes count too).
const stale = (() => {
  const cj = ROOT + 'previews/catalog.json';
  if (!existsSync(cj)) return true;
  const src = ['src/tiers.js', 'src/growth.js'];
  if (src.some((f) => statSync(ROOT + f).mtimeMs > statSync(cj).mtimeMs)) return true;
  try {
    const t = (...f) => +execFileSync('git', ['log', '-1', '--format=%ct', '--', ...f], { cwd: ROOT, encoding: 'utf8' }).trim() || 0;
    const dirty = (...f) => !!execFileSync('git', ['status', '--porcelain', '--', ...f], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (dirty('previews/catalog.json')) return false;     // just regenerated: the mtime test above decides
    return dirty(...src) || t(...src) > t('previews/catalog.json');
  } catch { return false; }
})();
const word = (n) => new RegExp(`(?<![\\w.'"])${n}\\b`);
// Code only: comments and string literals out, so a kind named in text or a
// `b.kind === 'zoo'` test doesn't count as a use.
const code = (t) => t.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''");
for (const ds of scans.values()) for (const d of ds) d.code = code(d.text);
const cap = (a, n = 20) => a.length > n ? [...a.slice(0, n), `… ${a.length - n} more`] : a;
// Functions with their ranges; one-line constants by name only.
const show = (ds) => ds.map((y) => (y.end > y.start ? `${y.name} ${range(y)}` : y.name));

for (const name of names) {
  let found = false;
  for (const [file, decls] of scans) {
    const d = decls.find((x) => x.name === name);
    if (!d) continue;
    found = true;
    console.log(`${file}:${range(d)}  ${name} (${d.end - d.start + 1} lines)`);
    // Same-file helpers it uses, nearest first.
    const seen = new Set([name]);
    let level = [d];
    for (let k = 1; k <= depth; k++) {
      const next = [];
      for (const x of level) for (const y of decls) if (!seen.has(y.name) && word(y.name).test(x.code)) { seen.add(y.name); next.push(y); }
      if (next.length) console.log(`  calls${k > 1 ? ` (depth ${k})` : ''}: ${show(next).join(', ')}`);
      level = next;
    }
    const users = decls.filter((x) => x.name !== name && word(name).test(x.code)).map((x) => x.name);
    const elsewhere = [...scans].filter(([f]) => f !== file).flatMap(([f, ds]) => ds.filter((x) => word(name).test(x.code)).map((x) => `${f.slice(4)}→${x.name}`));
    if (users.length || elsewhere.length) console.log(`  used by: ${cap([...users, ...elsewhere]).join(', ')}`);
  }
  if (bySpec.has(name) || kinds.has(name)) {
    const f = specFacts(name), c = cat.kinds.find((x) => x.kind === name);
    if (bySpec.has(name)) console.log(`  kind: ${f.name} · first ${f.first} · stages ${f.stages} · place ${f.place} · terrain ${f.terrain} · flags ${f.flags}`);
    console.log(c ? `  counts 10k/100k/1M: ${c.counts} · spacing ${c.spacing}${stale ? ' (from the last catalogue: node tools/catalog.mjs refreshes them)' : ''}` : '  counts: not in the catalogue yet (node tools/catalog.mjs)');
  }
  const p = parts().find((x) => x.name === name);
  if (p) console.log(`  part (${p.group}, ${p.file}): used by ${cap(p.users).join(', ') || 'none'}`);
  if (!found) {
    // Not a top-level declaration (e.g. `const a = …, name = …`, a table key): show where it's defined or used.
    const hits = [];
    for (const f of SRC) readFileSync(ROOT + f, 'utf8').split('\n').forEach((l, i) => { if (word(name).test(l)) hits.push(`${f}:${i + 1}  ${l.trim().slice(0, 100)}`); });
    console.log(hits.length ? `${name}: not a top-level declaration; ${hits.length} line(s) mention it:\n  ${hits.slice(0, 8).join('\n  ')}${hits.length > 8 ? '\n  …' : ''}` : `${name}: not found in src/`);
  }
}
