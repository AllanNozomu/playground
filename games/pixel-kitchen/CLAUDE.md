# Pixel Kitchen

## Delegating work to subagents

Hand each task to a subagent with its own context instead of doing it in the
main session. Pick the model by the kind of task:

- **Really simple data edits with no images**: removing or adding an
  ingredient in a recipe, renaming an item, or deleting an item → a subagent
  on the lowest-powered model (`haiku`).
- **Content: new ingredients, dishes or recipes, or any pixel art** → a
  subagent on `sonnet`. These tasks only touch `items.json` and
  `recipes.json`.
- **New functionality: new features, pages or screens, or any change to how
  the code or game works** (`game.js`, `recipes.js`, `index.html`,
  `style.css`, the data format) → a subagent on a stronger model (`sonnet`).

The subagent starts cold, so its prompt must be self-contained:

- the exact items, recipes and art to add or change, with `id`s, names and
  categories, and where in the file each one goes;
- the rules below, and the validation command;
- the commit rules: stage only the files it changed and commit locally. It must
  not push. End the message with a `Co-Authored-By` line naming the model that
  did the work.

After it reports back, rerun the validation yourself before telling the user
the work is done.

## Branches and pull requests

- Do new content work (new ingredients, dishes, recipes, art) on its own
  branch, named like `pixel-kitchen/<topic>`, never directly on `main`.
- When a big chunk of new content is finished, push that branch and open a
  pull request into `main`. Never push `main` itself; the user merges.

## Data rules

- See `README.md` for the item and recipe format.
- `items.json` is formatted as `JSON.stringify(data, null, 2) + "\n"`. Edit it
  with a node script that parses and rewrites it.
- Art is 16 rows of exactly 16 characters. Each character is a `palette` key or
  `.` (transparent). Base items (anything no recipe makes) have
  `"start": true`. Items that a recipe makes have no `start` and stay locked
  until cooked.
- Pixel art shows one item, big and centred, filling most of the tile. A
  dish made of several of the same piece (brigadeiro, pão de queijo,
  cookies, sushi) shows just one piece. Avoid a generic plate under the food
  unless the plate is part of the dish (e.g. kare rice).
- `recipes.json` holds one recipe per line. Two recipes must never match the
  same set of items.

## Validation

Run from this folder. It must print `[]`:

```sh
node -e 'const d=require("./items.json");const rd=require("./recipes.json");const {buildRecipes}=require("./recipes.js");const ids=new Set(d.items.map(i=>i.id));const {problems}=buildRecipes(rd,ids);const pal=new Set(Object.keys(d.palette).concat("."));const made=new Set(rd.recipes.map(r=>r.makes));for(const i of d.items){if(i.art.length!==16)problems.push(i.id+" rows");for(const r of i.art){if(r.length!==16)problems.push(i.id+" width");for(const c of r)if(!pal.has(c))problems.push(i.id+" color "+c)}if(!!i.start===made.has(i.id))problems.push(i.id+" start flag");for(const u of i.unlocks||[])if(!ids.has(u))problems.push(i.id+" unlocks "+u)}console.log(problems)'
```

Then check each new recipe in the same way: look up the sorted ingredient ids,
joined by `+`, in `buildRecipes(...).lookup`.
