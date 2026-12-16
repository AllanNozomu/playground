# Pixel Kitchen

## Delegating work to subagents

Hand each task to a subagent with its own context instead of doing it in the
main session. Pick the model by the kind of task:

- **Really simple data edits with no images**: removing or adding an
  ingredient in a recipe, renaming an item, or deleting an item → a subagent
  on the lowest-powered model (`haiku`).
- **Content: new ingredients, dishes or recipes, or any pixel art** → a
  subagent on `sonnet`. These tasks only touch `items/<id>.json`,
  `items.json` and `recipes.json`.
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
- Layout: `items.json` holds `palette`, `categories` and `items` (the list of
  item ids, in catalog order). Each item is its own file, `items/<id>.json`,
  formatted as `JSON.stringify(item, null, 2) + "\n"`. Edit them with a node
  script that parses and rewrites the file.
- A subagent reads and edits only the `items/<id>.json` files of the items it
  works on, never all of them. To look at art, run
  `node tools/sheet.mjs out.png id1 id2 ...` and open the PNG.
- Subagents working on different items may run in parallel, as long as only
  one of them at a time edits `items.json` (the id list) or `recipes.json`.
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

Run from this folder. It must print `[]` (and exit 0):

```sh
node tools/check.mjs
```

It checks the files and ids, art, start flags, unlocks, categories, recipe
problems, and that every recipe can be made from the starting items.

To check a new recipe, look up its ingredients (sorted or not, comma
separated); it prints what they make, or `nothing`:

```sh
node tools/check.mjs --lookup rice,nori
```
