# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

- [ ] **Fix the "landmarks placed by 1M" WARN: water landmarks.** Still never
  placed: marina and seaport (Fieldden, beach), port (Brookden, beach, heavy
  only). `node tools/why.mjs Fieldden beach marina` shows why: the coast (and in
  Brookden the wide river) doesn't line up with the block grid. A 3x3 or 7x3 lot
  must start at a block start, so near the water it either has water inside it or
  stops one tile short of the water (the beach or a road line between), and needs
  2–3 water tiles right beside it. Choose one, each changes beach cities from
  when these landmarks appear:
  - Let water landmarks (`water`, `sea`) start one tile off the block grid on
    their water side, so the lot ends at the shore.
  - Count water one tile further out for them (across the beach or an unbuilt
    road line); the model would then reach across that tile to the water.
  - Lay the sea's coast along a road line (`createWorld`), so blocks end at the
    shore; changes every beach map.
  - Then turn the WARN into a FAIL in `tools/test.mjs` so a new case is caught.

- [ ] **Planes jitter as the population changes.** The airliners, light planes and
  helicopters "tweak" their position on every slider step. `renderer.js` → the
  "Aircraft standing still in the sky" block: `spot(k, salt)` scales each plane's
  place by `R = 8 + √pop · 0.1` and the height by `skyTop`, both of which change with
  every population, so every craft moves a little each time. Fix: give each craft
  a fixed place (e.g. `R` from the stage, or a fixed radius per `k`, clamped to the
  map) and a height that only changes when a taller building appears nearby; check
  by stepping the slider in a screenshot series.

- [ ] **Landmarks panel: coming next.** Next to the built landmarks, show the
  next few still to come, with the population at which each unlocks (from
  `SPECIALS` in `tiers.js`, skipping the other terrains' ones and spread
  buildings), e.g. "Hospital · at 13,000". Not the whole list: about the next 3,
  greyed, below the built ones; they move up when built. `main.js` →
  `renderLandmarks`.

- [ ] **1x1 L house without the garage.** `models.js` → `bigHouse` (the 1x1
  "L-shaped house with a garage", `models.html?kind=house&size=1x1&v=4`): drop the
  garage, its roof and door; keep the driveway or turn the free corner into garden
  (yard life, a flower bed). Rename its `look` to "L-shaped house".

- [ ] **A second style for 2x1 houses.** `models.js` → `house2` (and
  `house2Long` for the deep lots) draws one design today. Add another, picked from
  part of the variants with `look(B, …)` on both (e.g. "Gabled house" and a
  "Bungalow": one low storey under a hipped roof, a porch along the front, a
  carport instead of the garage). Check on `models.html?kind=house2`, wide and deep.

- [ ] **A 2x2 school.** Today one school, 2x1 (650 people). Add a 2x2 size:
  a bigger school with a sports court and a schoolyard, following the "another
  size of an existing kind" recipe in `CLAUDE.md` (`school` branches to a
  `bigSchool` at the top). Decide with the user whether it replaces the 2x1 as a
  growth stage (`replaces`/`growsIn`, e.g. at 20k) or is added as more schools
  (appended `SPECIALS` entries, e.g. 20k and 120k). Changes cities from then on.

- [ ] **Small park: more to see.** Benches along the paths, flower pots, and small
  street stalls (a food or ice-cream cart) in `models.js` → `park`. Shared parts
  first if they're new (`tools/lib/parts.mjs`).

- [ ] **Boats and missing figures on the models page.** The cargo and cruise ships
  are kinds (`ship`, `cruise`) and already listed. Missing:
  - The water life drawn inline in `renderer.js` → `syncGround` ("Life on the
    water"): jet ski with rider and wake, small sailing boat, fishing boat with a
    fisherman, motor yacht, small ferry, rowing boat, small motor boat, swimmers.
    Move each into `src/figures.js` as a shared figure (drawn through `drawer` like
    `F.trashCan` at bus stops), call it from the renderer, add it to
    `tools/lib/parts.mjs`. The water must look the same: compare screenshots of a
    beach map and a river before and after; `tally.boats` must not change.
  - Figures already in `figures.js` but not in `tools/lib/parts.mjs`: `cow`, `horse`,
    `dog`, `cat`, `scarecrow`, `elephant`, `giraffe`, `zebra`, `lion`, `rhino`,
    `leopard`, `gorilla`, `seaLion` (only sample calls to add). About 1–2 hours.

- [ ] **New ship style: gas tanker.** A third `ship` style next to "Tanker" and
  "Container ship" (`models.js` → `ship`, picked by `tanker = (v & 1) === 1`): an
  LNG carrier with 4–5 big round tanks (domes) along the deck, the bridge house at
  the stern, the same hull. Pick the style by `mix(v + k) % 3` (or keep the two
  as they are and take gas tankers from part of the tanker variants, so ships
  already in cities keep their look), with `look(B, 'Gas tanker')`. Check it in
  `models.html?kind=ship` and on a beach map; mind the domes' height under the
  suspension bridge. About an hour.

- [ ] **New model: hotel (2x1 and 2x2, several floors).** A spread building
  (not a landmark), following the recipe in `CLAUDE.md`:
  - `tiers.js`: entries appended at the end, 2x1 and 2x2 (`SHOP_SIZE`-like,
    `faceRoad`), e.g. from 3k to 300k; `growth.js` → `NOT_LANDMARK`; a name and a
    "Hotels" row in `main.js` → `STAT_GROUPS`.
  - Floors: spread buildings are drawn with `floors: 1` today. Give the hotel its
    own height, e.g. from `tierMaxFloors(pop)` when placed (more floors in bigger
    cities) or from the variant; `modelKey` must then key on it, and `modelHeight`
    should know it (grow-in animation).
  - The model: entrance canopy with the name, a lobby of glass, rows of rooms
    with balconies, a roof sign; the 2x2 with a pool or a terrace. Styles via
    `look(B, …)` if there are several designs.
  - Not to confuse with what exists: the "Hotel" style of the grown `big` 2x2
    buildings and the spa hotel landmark (7x3). About 2–3 hours.

## Changes (P1)

- [ ] **L-shaped houses own their whole 2x2.** Today an L house takes 3 tiles and
  leaves its missing corner (`b.cut`) outside the lot, so a separate 1x1 house can
  stand there (seen in `models.html?kind=lhouse&size=2x2&v=48`). Make it own all 4
  and use the corner as its garden: a pool, a dog and doghouse, flower beds, a yard
  table with chairs, a lawn.
  - `growth.js` → `buildHome`: the corner must be free too, or hold a small house
    that is cleared and rehoused like the other tiles; `addBuilding` and
    `splitHome` stop skipping `cut` (split into 4 houses or 3 and a yard).
  - `models.js` → `lhouse`: draw the garden on the `cut` tile (keep `cut` and
    `lhouseCut` for which corner it is; reuse `flowerBed`, `dogHouse`, `cafeTable`,
    the pool from the 2x2 family houses).
  - Changes every city from the first L house (about 500 people): note it in
    `DECISIONS.md`; growth checks and the heavy run must pass; screenshots at a few
    populations. About 2–4 hours.

- [ ] **New industry style: open container yard (2x2 and 3x3).** An open-sided
  warehouse (roof on posts) and a paved yard with stacked shipping containers in
  several colours, yard tractors and forklifts moving them. A new style of the
  grown `industry` kind at 2x2 (`industry2`) and 3x3 (`industry3`) with
  `look(B, 'Container yard')`, taken from part of the existing variants (or a new
  type number), so the 1x1 sizes stay as they are. New shared figures: `forklift`
  (and a yard tractor if the farm `tractor` doesn't fit), in `figures.js` with a
  sample call in `tools/lib/parts.mjs`. Check on `models.html?kind=industry` and in
  the industrial zone of a city. About 2 hours.

- [ ] **More churches, two styles.** Today one church (130 people, 2x1, centre):
  1 / 1 / 1 at 10k / 100k / 1M. Aim for **1 / 3 / 7**:
  - `tiers.js`: append church entries at the end (keep the first at 130), e.g.
    two between 10k and 100k (≈ 25k, 60k) and four between 100k and 1M
    (≈ 150k, 300k, 500k, 750k), placed `mid` (not all downtown), `faceRoad`,
    `rotatable`; maybe `spread: true` so they keep apart. Check the real counts
    in `CATALOG.md` after `node tools/catalog.mjs`, and tune.
  - Decide how the extra ones show: still landmarks in the panel (one row per
    church) or spread buildings (`NOT_LANDMARK`), as the "Churches" statistics row
    already counts them.
  - `models.js` → `church`: a second style with **two towers** flanking the front
    (twin-tower façade, rose window, a longer nave), and `look(B, …)` on both
    ("Single tower", "Two towers"). Check on `models.html?kind=church`.
  - Appending entries changes cities from about 25k on. About 1–2 hours.

## Improvements (P3)

Developer tooling and code structure: nothing in the game changes.

- [ ] **Crops as models** (when it's worth the usage; about half a day to a day).
  Draw each field tile's crop (wheat, greens, corn, lavender, orchard, pasture)
  with a `field` model in `models.js`, with the crops as named styles (`look`),
  instead of inline in `renderer.js` → `syncGround`. Growth doesn't change: fields
  stay tiles with `st.crop`, so cities and links stay the same.
  - `renderer.js`: field tiles as pseudo-buildings merged per chunk like
    buildings (`rebuildChunk`); their changes still mark the chunk dirty; no
    grow-in animation; shadows on.
  - Cows and horses statistics from a rule shared with the model, not a tally.
  - Snow rows, fences, scarecrows and tractors as today.
  - Then the fields appear on `models.html` and in the catalogue as a grown kind;
    remove `FIELDS` from `tools/lib/roads.mjs` and `previews/fields/`.
  - Check with screenshots at several populations and terrains that fields look
    the same. 50–150 field tiles per city, so the cost is negligible.
  - Not as real buildings in `growth.js`: that changes every city and old links,
    for about 2–3 days and no visible gain.

- [ ] **Model workbench.** `models.html` already lists every model with search,
  facts, sizes, variants, terrains, orbit and zoom. Still to add:
  - Overlays to toggle: the front (+z) arrow and the bounding box; red marks for
    parts that stick out of the lot and for coplanar faces (z-fighting).
  - Optional context: houses and a street around the model, to judge scale and
    the street side.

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
