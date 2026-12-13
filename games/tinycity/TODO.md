# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

- [ ] **Fix the "landmarks placed by 1M" WARN.** The tests warn when a landmark
  never finds a lot by 1M people. Today: rail terminal (Meadowbrook, plains),
  marina and seaport (Fieldden, beach), port (Brookden, beach, heavy only). Also in
  `CATALOG.md` → "Never placed by 1M". Older than v5 for the beach ones; the rail
  terminal since bars and clothes shops lost their 2x2 size.
  - [ ] A small debug option (e.g. `tools/why.mjs seed biome kind`) that tries the
    landmark at 1M and counts why each candidate lot was turned down (water side,
    reserved, a building it may not clear, road).
  - [ ] Rail terminal: `growth.js` → `placeTerminal` tries only 4 sites (the two
    ends of the line × two block offsets) and gives up on any building that isn't
    a house, farm or industry. Let it also clear spread buildings (shops,
    playgrounds, fields), rehoused like the rest, or try more sites along the line.
  - [ ] Marina, seaport, port: run the debug option, then loosen the rule it
    points to (likely the sea-side check in `placeSpecial`, `wet` / `wetSide`, or
    the beach reserve).
  - [ ] Then the WARN is gone in `node tools/test.mjs heavy`; turn it into a FAIL
    so a new one is caught.

- [ ] **Late ports never grow.** The 70k `dockGrow` entry is marked done even when
  no dock exists yet (`growDock` returns true without `st.dock`), so a port that
  opens after 70k (Woodwick: about 1M) stays a 2x2 dockyard. Fixing it changes
  those cities from then on.

- [ ] **Bar 2x1: tables, benches and lights float.** `models.js` → `bar`, the
  beer garden (`models.html?kind=bar&size=2x1&v=18`, every variant):
  - Table tops at y 0.045 and benches at y 0.025, both 0.012 thick, with no legs.
    Add legs (or make them solid boxes down to the lawn), as `cafeTable` and
    `bench` do.
  - The string lights hang at y 0.25 along the back (z -0.42) with nothing
    holding them. Add two or three thin poles, or hang them from the bar's wall.
  - The people seated at y 0.035 then sit on the benches.

- [ ] **Mansion: the car stands on the fountain.** `models.js` → `mansion` puts the
  car at a fixed (-0.2, 0.42), 0.21 from the centre of the circular drive: on the
  lawn island inside it (radius 0.24), against the fountain (radius 0.12), in every
  variant (`models.html?kind=mansion&size=2x2&v=26`). Put it on the drive ring
  (radius 0.24–0.42), e.g. at (-0.33, 0.35) turned along the curve.

- [ ] **Mansion: two trees grow through the side wings.** `models.js` → `mansion`
  puts trees at (±0.9, -0.3) with a crown of radius 0.13 (x 0.77–1.03,
  z -0.43 to -0.17). That is inside the wings (x 0.52–0.92, z -0.63 to -0.21,
  roof to 0.94), with the trunk in the wall, in every variant
  (`models.html?kind=mansion&size=2x2&v=4`). The crowns also cross the side hedge
  and the lot edge (x 1.0). Move them clear of the wings, e.g. between the two front
  trees on each side (x ±0.75, z 0.15 and 0.65), or drop them. Keep them off the
  hedges, the drive and the car.

- [ ] **Models reaching past their lot.** The model check warns `<kind> <size>
  reaches X × Z from the centre`: the farthest point drawn, in tiles, along x and z
  from the lot's centre. The lot ends at half its size (a 2x1 at 1.00 × 0.50), and
  more than 0.06 past that is reported, so the part shows on the street or the
  next lot. What sticks out (12 variants, plains):
  - Fire station 2x1: the apron (`firestation`, 1.9 wide at x -0.15) ends at
    x -1.10, 0.10 past the side. Shorten it to 1.8 or centre it.
  - Power plant 3x3: a cooling tower's base (radius 0.58) is 0.07 out.
  - Power plant 7x3 and 7x7: the transformer yard (1.3 wide at x 3.0) and its
    grey frames, 0.15–0.17 past the side. Move it in by 0.2.
  - Lattice tower 2x2: a brown part at ground level at the front (z 1.07), 0.07 out.
  - Lake park, forest park, botanic garden: dirt paths (`drawPath`) run 0.08–0.10
    past the edge at their entrances; end them at the edge.
  - Lake park, forest park, water park, botanic garden: tree crowns by the edge,
    0.06–0.14 out. Keep tree centres at least one crown radius inside.
  - Then the WARN should be gone. Also make it say what it means, e.g.
    `fire station 2x1: 0.10 past the lot edge (x)`, instead of the raw extent.

- [ ] **Small park: outdoor gym on the path, and more to see.** In some variants
  the outdoor gym stands on the park's crossing paths
  (`models.html?kind=park&size=2x2&v=7`): the paths lie flat at ground level, so
  `amenities` takes them for open floor, and `park` has no `KEEP_OUT`. Fix with a
  `KEEP_OUT.park` for the path strips (or keep gyms off non-green floor). Then add:
  benches along the paths, flower pots, and small street stalls (a food or
  ice-cream cart). Shared parts first if they're new (`tools/lib/parts.mjs`).

- [ ] **Plaza: people, no trash cans.** The 1x1 plaza
  (`models.html?kind=plaza&size=1x1&v=7`) shows its trash cans but nobody, though
  `VISITORS.plaza` asks for 6: find why `visitors` places none (the fountain and
  the amenities may take the open floor, or the paving sits above the 0.04 floor
  limit). Remove the bins: `AMENITIES.plaza` → `{ kiosk: 1 }` (check the kiosk still
  fits with the people).

- [ ] **Remove trash cans from the whole project** (not wanted). Every use:
  - `src/figures.js` → `trashCan` (the figure);
  - `src/models.js`: `trashCan = fig(F.trashCan)`, the `bin` entry of `AMENITY`,
    every `bin:` in `AMENITIES` (parks, plaza, playground, market, bus station,
    amusement park, water park, zoo, stadiums, ballpark…), and the kombini's can
    by the door;
  - `src/renderer.js`: the can at every bus stop and the one next to beach kiosks
    (check the beach amenity hashes still give kiosks and gyms as before);
  - tools and docs: `tools/lib/parts.mjs` entry, `AM_KEY` in `tools/catalog.mjs`,
    `previews/parts/trashCan.jpg`, the `CLAUDE.md` Models note, the `CHANGELOG.md`
    entries that mention trash cans. Then `node tools/previews.mjs`,
    `node tools/catalog.mjs`, and screenshots of a park, the beach and a bus stop.
  The plaza item above then only needs its people.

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

- [ ] **1x1 L house: the garage and the tree go into the walls.** `models.js` →
  `bigHouse` (the "L-shaped house with a garage" style of `house`,
  `models.html?kind=house&size=1x1&v=4&floors=1`). The main block ends at
  z = -0.04, but the garage (z -0.08 to 0.20) and its roof slab (-0.10 to 0.22)
  start inside it. The tree (radius 0.1 at z 0.36) reaches back to z 0.26, into the
  front of the wing (to z 0.28) and under its eaves. Start the garage at
  z ≥ -0.04 and move the tree forward or make it smaller, keeping it inside the lot
  and clear of the fence at z 0.47.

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

- [ ] **Models page: step through variants style by style.** Variant − / + now
  walks the raw numbers 0–63, which jump between styles (house v51 is "Gabled
  house", v52 may be the L-shaped one). Instead walk all variants of one style,
  then the next style, wrapping round, and label it "Gabled house · variant 3 of
  44". Keep the raw number in bug reports and links (`v=51`) so they still open the
  same model. Only `src/models-page.js` (it already has `styleGroups`); about half
  an hour.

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

- [ ] **Progress status while the release script runs.** Today the heavy tests
  and the previews print nothing until they finish. Show one live status line
  that updates in place, e.g.
  `[2/5 heavy tests] 12/32 jobs · 0:48 elapsed`:
  - `tools/release.mjs`: number its steps and print a line as each one starts,
    e.g. `Step 2/5: running the heavy tests`. The steps are checks and the
    question, heavy tests, previews, catalog, commit and tag, plus push with
    `--push` (6 then). These lines replace today's `== heavy tests` headers and
    print on a terminal or not. The live line adds the total time since the start.
  - `tools/test.mjs`: jobs done out of the total from the worker pool (20 growth
    cities plus the model batches), with the time so far.
  - `tools/previews.mjs`: pictures done out of the total.
  - Only on a terminal (`process.stdout.isTTY`), so logs and other agents' runs
    keep the plain one-line-per-check output.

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
