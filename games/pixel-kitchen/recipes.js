// Recipe engine: turns recipes.json into a lookup from "the exact set of items
// on the counter" to what it makes. See README.md for the recipe format.

// Every way a term can be satisfied: [{ items: [...ids], flavor: [...ids] }].
function expandTerm(term, groups) {
  if (typeof term === 'string') return [{ items: [term], flavor: [] }];
  if (Array.isArray(term)) return product(term.map(t => expandTerm(t, groups)));

  const kind = ['allOf', 'anyOf', 'oneOf', 'optional'].find(k => k in term);
  if (!kind) throw new Error('Unknown recipe term: ' + JSON.stringify(term));
  let list = term[kind];
  if (typeof list === 'string') {
    if (!groups[list]) throw new Error('Unknown group: ' + list);
    list = groups[list];
  }
  const parts = list.map(t => expandTerm(t, groups));

  let options;
  if (kind === 'allOf') {
    options = product(parts);
  } else {
    const min = kind === 'oneOf' ? 1 : term.min ?? (kind === 'optional' ? 0 : 1);
    const max = kind === 'oneOf' ? 1 : term.max ?? list.length;
    options = [];
    for (let mask = 0; mask < 1 << list.length; mask++) {
      const picked = parts.filter((_, i) => mask & (1 << i));
      if (picked.length >= min && picked.length <= max) options.push(...product(picked));
    }
  }
  return term.flavor ? options.map(o => ({ items: o.items, flavor: [...o.items] })) : options;
}

// All combinations taking one option from each list (skipping repeated items).
function product(lists) {
  let out = [{ items: [], flavor: [] }];
  for (const list of lists) {
    const next = [];
    for (const a of out) for (const b of list) {
      if (b.items.some(id => a.items.includes(id))) continue;
      next.push({ items: [...a.items, ...b.items], flavor: [...a.flavor, ...b.flavor] });
    }
    out = next;
  }
  return out;
}

const recipeKey = ids => [...ids].sort().join('+');

// Returns { lookup: key -> { makes, flavor }, flavors: item -> Set(flavorKey), problems: [...] }.
// Flavor key: the flavor ids sorted and joined by '+', or '' when a recipe has no flavor group.
function buildRecipes(data, itemIds) {
  const groups = data.groups || {};
  const lookup = {}, flavors = {}, problems = [];
  for (const r of data.recipes) {
    if (!itemIds.has(r.makes)) problems.push(`recipe makes unknown item "${r.makes}"`);
    for (const opt of expandTerm(r.ingredients, groups)) {
      for (const id of opt.items) if (!itemIds.has(id)) problems.push(`${r.makes}: unknown ingredient "${id}"`);
      const key = recipeKey(opt.items);
      const flavor = recipeKey(opt.flavor);
      const prev = lookup[key];
      if (prev && (prev.makes !== r.makes || prev.flavor !== flavor)) {
        problems.push(`"${key}" makes both ${prev.makes} and ${r.makes}`);
        continue;
      }
      lookup[key] = { makes: r.makes, flavor };
      if (r.ingredients.some(hasFlavor)) (flavors[r.makes] ||= new Set()).add(flavor);
    }
  }
  return { lookup, flavors, problems: [...new Set(problems)] };
}

function hasFlavor(term) {
  if (typeof term === 'string') return false;
  if (Array.isArray(term)) return term.some(hasFlavor);
  if (term.flavor) return true;
  const list = term.allOf || term.anyOf || term.oneOf || term.optional;
  return Array.isArray(list) && list.some(hasFlavor);
}

if (typeof module !== 'undefined') module.exports = { buildRecipes, recipeKey };
