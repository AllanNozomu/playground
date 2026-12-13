# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

## Improvements (P2)

- [ ] **Statistics: mark every building of a row, not only rows under 50.**
  Clicking a row in the statistics marks its buildings on the map, but only when
  there are fewer than `MARK_MAX` = 50 (`main.js` → `markStat`, `renderStats`).
  Remove that limit. Only building rows can be marked: not cars, people,
  animals or other street life.
  - Check the CPU and memory cost first. `renderer.js` → `setMarks` builds, per
    building, up to 3 highlight meshes (on the cached model geometry) and its own
    outline and pin geometry, one draw call each. Marking ~3,500 homes at 200k
    would add more than 10,000 draw calls. With no limit: one merged geometry, or
    instanced outlines and pins, for the whole list. Measure frame time and memory
    in headless Chrome at 1M with the largest row marked, before and after.
- [ ] **Sawmill and lumber camp: keep them, and count them in the statistics.**
  Neither has a row in the statistics (`main.js` → `STAT_GROUPS`). Today the town
  outgrows them: `tiers.js` retires the lumber camp at 6,000 and the sawmill at
  20,000 (`retire: true`). Stop retiring these two only: drop their two
  `retire` entries in `tiers.js` and keep the mechanism itself (the `retire` flag,
  `growth.js` → `retireKind`, the checks in `placeSpecial` and the landmarks list
  that skip retired kinds) for the mines below. Changes growth from 6,000: note it
  in `DECISIONS.md`. Growth checks and the heavy run must pass.
- [ ] **Early industries that the town outgrows: a coal mine and a stone quarry.**
  Like the lumber camp used to: placed early near the edge, then retired at a
  later population with `retire: true` (`retireKind` puts houses on their tiles).
  A coal mine (headframe, conveyor, coal heaps, rail wagons) and a stone quarry
  (a pit with terraces, a crusher, trucks). Pick biomes and `at`/retire values from
  `CATALOG.md` (what else is at the edge then); append at the end of `tiers.js`.
- [ ] **More schools, universities and other public buildings as the city grows.**
  A city has one school and one university all the way to 1M. Counts today at
  100k / 1M (Fieldden and Brookden, the same in both):
  - Only 1 even at 1M: school, university, library, clinic, post office, market,
    cemetery, bus station, museum, theatre.
  - Already more than one: fire station 3 / 4, police 3 / 4, hospital 1 / 2,
    train station 2 / 3, mall 2 / 3, stadium 1 / 2, churches 3 / 7, water towers 8 / 13.
  - Suggested: schools as a spread kind (neighbourhood schools, 2x1, from ~5k,
    about one per 25-40k people, so ~3 at 100k and ~12-15 at 1M), the first
    school stays the landmark (a separate kind, as `parish` is for churches).
    Universities: a 2nd and 3rd campus (e.g. 300k, 700k). Also worth more copies:
    clinics (one per ~100k), libraries (branch libraries, ~3 by 1M), post offices
    (~3 by 1M). Museums and theatres can stay single, or a 2nd at 500k+.
  - Append the new `SPECIALS` at the end of `tiers.js` (growth changes from their
    first `at`; note it in `DECISIONS.md`). Spread copies use `NOT_LANDMARK`, and
    a statistics row for each in `main.js` → `STAT_GROUPS`.
- [ ] **Design to revisit: plan every landmark's site at world creation.** In
  `createWorld`, place every `SPECIALS` landmark and its bigger stages on a site
  before the first step; if any doesn't fit, try a new layout from
  `Rng(seed + attempt)` until all fit (the same seed always gives the same layout).
  - Feasible: each entry's preferred ring is known up front (`coreRadius`, `reach`,
    `DIST_PREF` depend only on population: use its `at`). `faceRoad`: pave the
    needed lattice line when it arrives. `grows`/`growsIn`: reserve the final size,
    as `st.busSite` and the airport site do.
  - Cost: reserved lots are empty from the start (a 7x7 at 300k is a hole in a
    village); they could show as fields or meadows until needed, cleared without
    the population dropping. Every city on every terrain changes completely.
  - Measured (8 cities): only the port, its growth, the marina and the seaport ever
    failed a try; the seaport and marina now have sites kept since the start
    (`st.harbours`). Extend that to the river port before doing all of them.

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
