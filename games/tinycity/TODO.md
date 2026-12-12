# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs

- [ ] **Beach landmarks that never get placed.** On Fieldden (beach) the marina
  (12k) and the seaport (80k) never find a lot; on Brookden (beach) the port (9k)
  doesn't either. Older than v5. Shown as a WARN by `node tools/test.mjs heavy`
  and in `CATALOG.md` → "Never placed by 1M".

- [ ] **Models reaching past their lot.** 0.05–0.2 tiles over the edge: fire
  station, lattice tower, power plant (3x3, 7x3, 7x7), lake park, forest park,
  water park, botanic garden (probably trees and fences). Shown as a WARN by the
  model checks.

## Improvements (P3)

Developer tooling and code structure: nothing in the game changes.

- [ ] **Model workbench.** A page, not linked from the game
  (`games/tinycity/workbench.html`), to build and check models in a controlled
  place:
  - Pick by URL: `?kind=zoo&w=7&h=7&v=0-7&biome=snow` shows one model or a grid of
    variants, with orbit, zoom and the game's lighting (reuse `ModelPreview` and
    `getModel`).
  - Overlays to toggle: the tile grid and footprint, the front (+z) arrow and the
    bounding box. Red marks for parts that stick out of the lot and for coplanar
    faces (z-fighting).
  - Optional context: houses and a street around the model, to judge scale and
    the street side.
  - A sandbox mode for the game, e.g. `?place=zoo@40,40`, to drop a landmark onto
    a real map without growing the city first.

- [ ] **One registry entry per kind.** Today one kind is spread over about 7
  places:
  - `tiers.js`: `SPECIALS`;
  - `models.js`: the model function, the `getModel` table, and the `FENCED`,
    `VISITORS`, `SWIMMERS` and `KEEP_OUT` tables;
  - `growth.js`: `NOT_LANDMARK`, `REC` and `PLAIN_KINDS`;
  - `main.js`: `LANDMARK_NAMES` and `STAT_GROUPS`.

  Replace them with a `defineKind('zoo', { name, landmark, stat, stages, rules,
  fence, visitors, model })` per kind, in modules grouped by family
  (`kinds/parks.js`, `kinds/sports.js`, …). Generate the old tables from it.
  Keep `SPECIALS` in a stable, append-only order, since determinism depends on it.
  JS rather than JSON, because the entry holds the model function. Rules stay
  declarative.

- [ ] **Declarative placement rules.** Turn the hard-coded branches in
  `placeSpecial` into named scoring and filter terms that each kind combines:
  `place: center|mid|edge`, `zone: 'industry'`, `awayFrom: { rec: 5, landmarks: 14 }`,
  `near: 'river'`, `woods`, `clearsCore`, … A new rule is written once as a term,
  then any kind can use it.

- [ ] **Parts library.** Move the shared model helpers out of `models.js` into
  `parts.js` (`perimeterFence`, `meshFence`, `bench`, `crowd`, `carPark`,
  `shopFront`, `cafeTable`, `hedgeMaze`, `zooTree`, `lounger`, …) and list them
  in CLAUDE.md, so new models are mostly assembly. Split the rest of `models.js`
  (5,300 lines) into files by family.

- [ ] **Prove growth refactors change nothing.** The model side exists
  (`node tools/test.mjs heavy` compares a geometry hash per kind with the last
  run). Add the same for growth: save the state fingerprints of the heavy cities
  and compare them on the next run.

- [ ] **Declared model options.** `opts(b, { pool: 1/3, fence: 1/2, wall: HOUSE_WALLS })`
  instead of `hashN(v, k) % n` dice rolls: an even spread (`hashN` is skewed), a
  `modelKey` built from the options (no missed cache keys, as the deep house
  almost had), and a list the workbench can step through. Changes how existing
  variants look.

- [ ] **Lot layout helpers.** `layout(b)` gives the lot's edges, the street side
  and grid slots, so models stop branching by hand on 2x1/7x3/7x7.

- [ ] **Orientation-safe roofs.** `roof(B, {w, d, h, ridge: 'x' | 'z'})` instead of
  `B.gable` plus a rotation and swapped sizes. This bug class came up twice
  (11 crosswise gables, then the deep house).

- [ ] **Grown cities cached on disk for the heavy tests**, keyed by a hash of
  `growth.js` + `tiers.js`, so repeated heavy runs skip regrowing.
