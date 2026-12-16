// Validate the game data. Run from the game folder: node tools/check.mjs [--lookup a,b,c]
// Prints a JSON array of problems ([] when fine); exits non-zero when not empty.
import fs from 'fs';
import { createRequire } from 'module';

const root = new URL('..', import.meta.url).pathname;
const { buildRecipes, recipeKey } = createRequire(import.meta.url)(root + 'recipes.js');
const readJson = f => JSON.parse(fs.readFileSync(root + f, 'utf8'));

const index = readJson('items.json');
const rd = readJson('recipes.json');
const problems = [];

const files = fs.existsSync(root + 'items') ? fs.readdirSync(root + 'items').filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) : [];
const listed = new Set(index.items);
if (listed.size !== index.items.length) problems.push('items.json lists a duplicate id');
for (const f of files) if (!listed.has(f)) problems.push(`items/${f}.json is not listed in items.json`);

const items = [];
for (const id of index.items) {
  if (!files.includes(id)) { problems.push(`items/${id}.json is missing`); continue; }
  let it;
  try { it = readJson(`items/${id}.json`); } catch (e) { problems.push(`items/${id}.json: ${e.message}`); continue; }
  if (it.id !== id) problems.push(`items/${id}.json has id "${it.id}"`);
  items.push(it);
}

const ids = new Set(items.map(i => i.id));
const cats = new Set((index.categories || []).map(c => c.id));
const pal = new Set(Object.keys(index.palette).concat('.'));
const made = new Set(rd.recipes.map(r => r.makes));

for (const i of items) {
  if (!Array.isArray(i.art) || i.art.length !== 16) problems.push(`${i.id}: art must have 16 rows`);
  for (const r of i.art || []) {
    if (r.length !== 16) problems.push(`${i.id}: art row "${r}" is not 16 wide`);
    for (const c of r) if (!pal.has(c)) problems.push(`${i.id}: art color "${c}" not in palette`);
  }
  if (!!i.start === made.has(i.id)) problems.push(`${i.id}: start flag ${i.start ? 'set but a recipe makes it' : 'missing but no recipe makes it'}`);
  for (const u of i.unlocks || []) if (!ids.has(u)) problems.push(`${i.id}: unlocks unknown item "${u}"`);
  if (!cats.has(i.cat)) problems.push(`${i.id}: unknown category "${i.cat}"`);
}

const built = buildRecipes(rd, ids);
problems.push(...built.problems);

// Every recipe must be makeable from the start items (fixed point).
const groups = rd.groups || {};
const avail = new Set(items.filter(i => i.start).map(i => i.id));
const entries = (list) => typeof list === 'string' ? (groups[list] || []) : list;
function ok(term) {
  if (typeof term === 'string') return avail.has(term);
  if (term.allOf) return entries(term.allOf).every(ok);
  if (term.optional) return true;
  const list = term.oneOf || term.anyOf;
  if (!list) return true;
  return entries(list).filter(ok).length >= (term.min || 1);
}
for (let changed = true; changed;) {
  changed = false;
  for (const r of rd.recipes) if (!avail.has(r.makes) && r.ingredients.every(ok)) { avail.add(r.makes); changed = true; }
}
for (const r of rd.recipes) if (!avail.has(r.makes)) problems.push(`recipe for "${r.makes}" cannot be made from the starting items`);

const arg = process.argv.indexOf('--lookup');
if (arg > 0) {
  const hit = built.lookup[recipeKey(process.argv[arg + 1].split(','))];
  console.log(hit ? JSON.stringify(hit) : 'nothing');
} else {
  console.log(JSON.stringify(problems, null, 2));
  if (problems.length) process.exit(1);
}
