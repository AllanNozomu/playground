# Pixel Kitchen

Drag items onto the counter and press **Combine** to discover new ones.
Serve the folder over HTTP (the page loads its JSON with `fetch`).

## Files

- `items.json`: palette, catalog categories and the list of item ids (catalog order).
- `items/<id>.json`: one file per item (name, category, unlocks, art).
- `tools/check.mjs`, `tools/sheet.mjs`: validation and a PNG contact sheet of sprites.
- `recipes.json`: what combines into what.
- `recipes.js`: turns the recipes into a lookup table (no game logic).
- `game.js`: catalog, drag and drop, combining.

## Adding an item

Create `items/<id>.json` and add the id to the `"items"` list in `items.json`,
at the position where it should appear in the catalog.

```json
{ "id": "onion", "name": "Onion", "cat": "food", "unlocks": ["oil"], "art": ["16 rows of 16 chars"] }
```

- `cat`: one of the `categories` ids.
- `start: true`: available from the beginning.
- `unlocks`: items revealed the first time this item is made.
- `flavorName`: how a flavored dish is named, e.g. `"Roast {flavor}"` gives "Roast Chicken" (default `"{flavor} {name}"`).
- `art`: each character is a `palette` key; `.` is transparent.

## Adding a recipe (`recipes.json`)

```json
{ "makes": "omelette", "ingredients": ["egg", "fryingpan", { "anyOf": ["tomato", "onion"], "flavor": true }] }
```

`ingredients` is a list where **every** entry is required (AND). An entry is
either an item id or a group:

| Group | Means |
|---|---|
| `{ "oneOf": [...] }` | exactly one of these |
| `{ "anyOf": [...] }` | at least one of these (`min` / `max` to change the bounds) |
| `{ "optional": [...] }` | none or any of these (`min` / `max` too) |
| `{ "allOf": [...] }` | all of these (useful inside another group) |

- A group's list can name a shared list from `"groups"` instead, e.g. `{ "oneOf": "fruit" }`.
- Groups nest: `{ "oneOf": ["tuna", { "allOf": ["salmon", "knife"] }] }`.
- `"flavor": true` on a group means the items picked from it make a flavor of
  the dish. The catalog shows one tile (e.g. Pie); hovering it lists the
  flavors made so far. A flavored dish made without any flavor item is "Plain".
- The counter must hold exactly the items of one combination: extra items mean no match.
- Two recipes that match the same set of items are reported in the browser console.

## Receitas reais (`receitas.json`)

The page `receitas.html` lists real-life recipes, with pixel icons from the game's items. `receitas.json` is a list; add recipes by hand:

```json
{
  "id": "bolo-de-banana",
  "nome": "Bolo de Banana",
  "icone": "cake",
  "ingredientes": [{ "texto": "2 bananas maduras", "item": "banana" }, { "texto": "Canela a gosto" }],
  "preparo": [{ "texto": "Amasse as bananas com um garfo.", "item": "banana" }, "Misture tudo."],
  "dica": "Texto opcional."
}
```

- `id` is used in the link (`receitas.html#bolo-de-banana`).
- `icone` and `item` are item ids from `items.json`; both are optional (no icon shows a blank space). Unknown ids only log a console warning.
- A `preparo` step is a plain string or `{ "texto", "item" }`. `dica` is optional.
- Icons show even if the item is not unlocked in the game.
- Recipe-only icons (ingredients not in the game, e.g. `aveia`, `fermento`, `canela`, `cenoura`) live in `icones/<id>.json` as `{ "id", "name", "art" }`, with the same art rules and `palette`. They are not listed in `items.json` and don't appear in the game; an `item`/`icone` id not in `items.json` is loaded from there.
- An `ingredientes` or `preparo` entry can be `{ "titulo": "Cobertura" }`: a small subheading inside the list. Step numbers continue across headings and don't count them.
- `fonte` is optional: a source URL (http/https), shown at the bottom as a "Fonte" link that opens in a new tab.
