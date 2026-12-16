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
