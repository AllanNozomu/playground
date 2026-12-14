# TinyCity — notes for working on the code

A seeded city that grows from a hamlet to 1,000,000 people as you drag a slider.
Static site: three.js r170 from a CDN, no build step, no CI. Serve `games/tinycity/`
over HTTP and open `index.html`.

This file is a map: where things live, why they work as they do, and what breaks
easily. It points into the code by **file → function name** (names survive edits;
line numbers don't). When it and the code disagree, the code wins: fix this file.

## Ground rules (from the user)

- **Commit locally only, never push** unless the user asks in that conversation.
- **Stage explicit paths** (`git add -- games/tinycity/...`): other agents work in
  this repo at the same time.
- **Test in headless Chrome only**, never Firefox (it files bug reports).
- **No secrets or tokens** in the code. Don't put the user's personal details in
  requests to outside services.
- **Read narrowly.** The source files are big (`models.js` alone is ~100k tokens).
  Find the range first (`node tools/where.mjs <name>`, or `grep -n`), then read only
  those lines (`Read` with offset/limit). Never read a whole `src/*.js` or
  `CATALOG.md`; don't re-read a file you just edited (`git diff` shows your changes);
  after a compaction, look ranges up again. Pipe long command output through `tail`.
  For screenshots, look at `tools/out/sheet.png` only.
- **Build what was asked.** Offer extras in one line instead of adding them.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ideas the user wants later go in `TODO.md`, one checkbox item each.
- **Tests**: `node tools/test.mjs` after every change; `node tools/test.mjs heavy`
  only before a push or when asked (see Testing).
- **Decisions** go in `DECISIONS.md`, one line each, in the same commit. Read it
  before changing something that looks deliberate.
- **One version per push.** The user makes versions with `node tools/release.mjs
  [--push]`: it checks the changelog against the commits (y/n), runs the heavy
  tests, previews and catalog, bumps `src/version.js`, turns "Unreleased" in
  `CHANGELOG.md` into the version, commits "tinycity: vN+1" and tags
  `tinycity-vN+1`. If asked to prepare a version, make sure "Unreleased" covers
  `git log tinycity-vN..HEAD -- games/tinycity` in player terms, then run it (no
  `--push` unless asked). Between versions, add notable changes to "Unreleased".

## Files

| File | What it is |
|---|---|
| `src/growth.js` | The simulation. `City.growTo(pop)` returns the state for that population. Pure, deterministic, also runs in Node. |
| `src/tiers.js` | Numbers that drive growth: `TIERS`, `tierMaxFloors`, `coreRadius`, `reach`, `UPGRADE_CHANCE`, `capacity`, and `SPECIALS`, the list of every landmark and spread building with its population. |
| `src/models.js` | Builds one 3D model per building (`getModel(b)`, cached by `modelKey`). About 6,000 lines: one function per kind, named after the kind. |
| `src/figures.js` | Shared small figures drawn both in models and on the ground: people, cars, buses, animals, tractors, trains (`TRAINS`, `trainFor`), boats and swimmers (y is the water surface). |
| `src/renderer.js` | `CityView`: camera, zoom and pan, the ground (instanced and cached per chunk), buildings merged per 16×16 chunk, grow and shrink animations, boats, trains, giant ads. |
| `src/main.js` | UI: slider, URL parameters, landmark list and dialog, statistics panel, map card (name, terrain, new map), share, bug report, mobile menu. |
| `src/preview.js` | `ModelPreview`: the turntable in the landmark dialog. |
| `src/rng.js` | `Rng` (seeded), `hash01(x, y, salt)`, `hashString`, `valueNoise`. |
| `index.html`, `src/style.css` | Page and styles. Mobile layout is the `max-width: 600px` block. |
| `models.html`, `src/models-page.js`, `src/models-page.css` | Model viewer, not linked from the game: every kind and part with search, the catalogue's facts (`previews/catalog.json`) and an orbit/zoom 3D view. `?kind=zoo`, `?part=kiosk`. |
| `tools/` | Checks and screenshots (see Testing). Not part of the game. |
| `CATALOG.md`, `previews/` | Generated (`node tools/previews.mjs`, then `node tools/catalog.mjs`, which also writes `previews/catalog.json` for `models.html`): every kind with a picture, when it appears, sizes, stages, counts at 10k/100k/1M, spacing; reusable parts; road and bridge types; farm fields by crop. For "what's where", grep it or run `node tools/where.mjs <kind>` instead of reading `tiers.js`. |
| `CHANGELOG.md`, `DECISIONS.md`, `TODO.md` | What changed per version; why things are as they are; work to do. |

URL parameters (`main.js` → `showView`, `viewLink`): `seed`, `biome`
(plains|desert|snow|beach), `pop`, `x`, `y` (tile), `zoom`, plus a view direction.
Bug reports from the user come as such links. Open the same view to reproduce.
Model bug reports come from `models.html`'s bug button: kind or part, size,
variant, style, floors, terrain and a link (`size`, `v`, `floors`, `biome`, `cam` =
camera position and target) that reopens the same view, held still.

## How growth works (`growth.js`)

**Determinism is the core idea.** The city for (seed, biome, P) is *the first state
in a fixed sequence of steps whose capacity reaches P*. Shrinking replays from a
saved state (`City.snaps`, every 400 steps; `City.rewind`, every 128), so a building
that appears at population X always disappears at X.

- All randomness goes through `st.rng` (an `Rng`) or `hash01` of fixed inputs.
  Never use `Math.random`, `Date`, or iteration order that can change.
- `st.pop` is the sum of `capacity(b)` over buildings. **It must never go down
  during growth.** Anything that removes homes must put at least as many back:
  `tryUpgrade` (farm → house), `splitHome`, `retireKind`.
- Changing anything in growth changes every city after that point. That's fine
  for a feature, but **append new `SPECIALS` at the end** of `tiers.js`, so that
  older landmarks keep their order and their places.

**Terrain at the start** (`createWorld`): the river, the sea on beach maps, natural lakes (`makeLake`: one on plains and snow, three in the desert, reserved so roads go round them), woods, and the reserved corridors (rail, power, highway), the airport site and the central park. Beach maps also keep two straight stretches of coast (`st.harbours`, `pickHarbours`) for the seaport and the marina, behind a 4-deep reserved beach. The highway takes the three tiles around a road line `st.hwLine` (`HW_ACROSS`): a carriageway on each side, the unbuilt road line as the median (`S G G H X H G G S`). Cross streets pass under it every third line (`hwCrossing`), and the lots beside the junction (`st.hwJunction`) are kept for the roundabout (`drawHighway` in `renderer.js`).

**Grid.** N = 129 tiles, centre C = 64. Roads run on a lattice every S = 4 tiles,
so blocks are 3×3 (`onLattice` tiles are kept free for future roads).
`st.*` holds typed arrays per tile: `road`, `water`, `owner` (building id or -1),
`ground` (G_GRASS/FIELD/PARK/PLAZA), `trees`, `crop`, `reserved`, `rail`,
`highway`, `power`, `beach`, `sea`. Buildings: `{kind, x, y, w, h, floors, rot, v}`
where `v` is the variant seed. `rot` 0..3 means the front faces +y, +x, -y, -x (`DIRS`).

**One step** (`step`) makes **one** change, tried in this order:

1. **A landmark**: the first `SPECIALS` entry whose `at` ≤ pop and isn't done.
   If it doesn't fit, it backs off (`specialRetry`, doubling) and the step moves on.
2. **Infrastructure**, each with a 30% chance once unlocked: rail (from 1,500),
   power line (45,000), highway (100,000).
3. **Rarer rebuilds**: `redevelop` (3%, tier ≥ 4), `mergeIndustry` (3%),
   `buildMansion` (1%), `buildHome` (3%, family houses), `splitHome` (1%).
4. **Roads and farms**: `paveRoad` (12%), `newFarm`, `growFarm`.
5. **Upgrade or build**: with `UPGRADE_CHANCE[tier]` (0, 30%, 45%, 45%, 40%, 40%)
   add floors to a building near the centre (`tryUpgrade`). Otherwise
   `tryNewBuilding`: sample 20–40 free lots, score them by distance to the centre,
   plus noise, minus fields and trees, and build a house (or a farm while small,
   or industry in the industrial zone).
6. **If nothing fits**: `extendRoad`, then a forced upgrade.

**Size limits.** Height is capped by `tierMaxFloors(pop)`: 1, 2, 3, 6, 15, then up
to 80 at 1M. It falls off with distance beyond `coreRadius(pop)` (5 + √pop/14,
max 40). New lots stay within `reach(pop)` (6 + 0.13·√pop) until no other lot is
left.

### Placing landmarks: `placeSpecial`

A spec (`tiers.js` → `SPECIALS`) has `kind`, `at` and `w`×`h`, plus flags:

| Flag | Meaning |
|---|---|
| `place` | `center` (aim for distance 0), `mid` (0.8·coreRadius + 3), `edge` (reach + 3), `park` (next to the central park), `industry` (the industrial quarter), `power` (the power line). See `DIST_PREF`. |
| `rotatable`, `faceRoad` | May turn 90°. `faceRoad`: a long side must touch a road, and the front faces it. |
| `big` | May span road lines (see the road rules below). |
| `ground` | `plaza`, `lawn` or `park` under it. |
| `spread` | Common, not a landmark: placed as far as possible from others of its kind. `spread: 'rec'` (parks, fields, playgrounds) also keeps `REC_GAP` = 5 tiles from other recreation and stays out of the industrial zone. |
| `replaces: kind` | Knocks down the old building of that kind, anywhere (`demolishFor`). |
| `grows` | The bus station: grows in place inside a reserved 7×3 site (`st.busSite`, `pickBusSite`). |
| `growsIn` | Grows in place if it can (the new lot must contain the old one), else anywhere (the market hall). |
| `retire` | No building: removes every building of that kind and puts houses on their tiles (`retireKind`). |
| `clearsCore` | May clear small houses downtown and take over the street there (the cathedral). |
| `woods` | Prefers tiles with trees (the lumber camp). |
| `bridge` | No lot: spans the best river crossing, owns no tiles (`placeBridge`, the suspension bridge). |
| `only`, `not` | Biome filters, e.g. `only: ['beach']`. `SWAP` swaps a kind per biome (tennis → ice rink on snow). |
| `water`, `sea`, `dock`, `rail`, `airport`, `terminal`, `offshore` | Special placers: `placeStation`, `placeAirport`, `placeTerminal`, `placeOffshore`, `openDock`. |
| `stationGrow` | The main station (`b.main`, the first one) grows along the line to that length (`growStation`): 5 tiles over the next cross street, then a 7x3 terminal on whole blocks, moved along the line if it can't grow in place. |
| `opens`, `dockGrow` | The port: `opens` is the dockyard's first size (2 = 2x2) on its w×h site; the `dockGrow` entry grows it to the whole site (`growDock`). |

**Scoring** (higher wins): minus the distance from the preferred ring, minus 1 per
house it would knock down (0.5 with `replaces`, 0.15 with `clearsCore`), plus up to
3 of seeded noise (`hash01`), minus trees. Landmarks also like to be away from other
landmarks (`gapTo(marks)`).

**What a landmark may knock down** (the inner loop of `placeSpecial`):

- **Never**: water, the railway, the highway, the power line, reserved land (beach,
  airport, bus site), bridges, or a road tile next to a bridge (`bridgeEnd`, so a
  bridge is never left dead-ended).
- **Roads**: only `big` specs, and only *a road line that runs through the inside*
  of the lot (`between`), never along its edge. Because lots wider than 3 must start
  at a block start (`x % S === 1`), a 7-wide lot covers two blocks plus the one road
  between them. So **a 7×3 takes at most one 1×3 road piece, and a 7×7 takes a
  cross.** Only outside downtown (`distC > coreRadius`), unless it `grows` or has
  `clearsCore`. The streets cut off this way are tidied up by `clearStreets`.
  Smaller lots never remove roads.
- **Off the grid (water landmarks only)**: if a `water` spec finds no lot, a second
  pass (`spec.offGrid`) lets it start one tile off the block grid towards the
  water, covering the unbuilt road line on its shore edge (`b.offGrid`, which the
  "lots line up" check allows). Beaches and wide rivers rarely meet a block.
- **Buildings**: small houses (1×1, plus family houses, `HOMES`) outside downtown;
  farms in the suburbs; the building it `replaces`; industry for the industrial
  quarter. Spread buildings only clear houses of 3 floors or fewer. Everything it
  clears is rehoused: the landmark keeps the homes as `b.rehoused`, which counts in
  `capacity`, so the population doesn't drop.

### When things appear (populations from `SPECIALS`; `tiers.js` is the source of truth)

Per kind (first population, stages, place, terrain, counts at 10k/100k/1M):
`node tools/where.mjs <kind>`. The full list is `CATALOG.md` (grep it, don't read it whole).

**Stages** (`TIERS`): Hamlet 0 · Village 100 · Town 500 · Small city 2,000 · City 10,000 · Metropolis 50,000.

**Spread buildings** (shops, sports fields, playgrounds, water towers, pumpjacks,
ships…): every entry, size and real count is in `CATALOG.md`. Neighbourhood
recreation (`tiers.js`, the `kinds` loop) is added every 17% more people up to
100k, then every 15,000.

**Random choices.** `b.v` (the building's variant seed) picks colours and options in
`models.js` via `pick(arr, v, shift)` or `mix(v + k)`. In `renderer.js`, ground
details use `hash01(x, y, salt)` with a salt unique to each use. Boats and beach life
scale with `boatShare(pop)`: a smooth log curve from 100 to 200,000 people, in
48 steps, so they appear gradually.

## Models (`models.js`)

- **Local frame**: the model is centred on (0, 0), `w` along x, `h` along z, and the
  **front faces +z** (the street side for `faceRoad`). One tile is 1 unit;
  `FLOOR_H` is one storey.
- **Builder `B`**: `B.box(mat, w, h, d, x, y, z, color, {rot, cell, floorH})`, where
  **y is the bottom** (unlike `Writer.put`). Also `B.cyl(rTop, rBot, h, x, y, z,
  color, seg)`, `B.sphere`, `B.beam(x1, y1, z1, x2, y2, z2, r, color, sides)`,
  `B.pyramid`, `B.gable`, `B.drum`. `mat` is `plain`, `wall` (windows from
  `cell`/`floorH`) or `glass`.
- **Roofs and lot sizes**: `gableRoof(B, {w, d, h, ridge: 'x'|'z'}, x, y, z, color)`
  takes the footprint as drawn (no swapped sizes or rotation, unlike `B.gable`).
  `layout(b)` gives `size` ('7x3'), `area`, `long`/`short`, edges, `tiles` and
  `slots(n, m)`: branch on it, not on `b.w`/`b.h` by hand.
- **Houses face a street** (`growth.js` → `buildHome`, `sideRoad`, `facing`). A 2x1
  house faces a long side if a street runs along one; otherwise a short end, and
  `models.js` → `house2Deep(b)` (the lot's long axis runs away from the front) picks
  the deep model `house2Long`. The deep/wide choice is part of `modelKey`. About a
  third of the variants draw the "Bungalow" style instead (`bungalow`, wide or deep). An L house
  turns its full row (the garage wing) to the street when it can; if the open
  corner ends up in front, `lhouse` moves the garage to the front of the other wing.
  The house owns all 4 tiles; the corner (`b.cut`) is its garden (`lhouseGarden`).
- `placed(B, ox, oz, rot, fn)` draws `fn` moved and turned. Figures from
  `figures.js` are wrapped by `fig()`: `person(B, x, z, n, y, shirt)`, `car`,
  `horse`, …
- **Adding a kind**: follow "Recipe: add a landmark or building" below.
- Shared helpers: `perimeterFence` with the `FENCED` table (fences open at the
  front gate), `meshFence`, `hedgeMaze`, `bench`, `crowd`, `carPark`,
  `drawPath`, `shopFront`, `cafeTable`, `bowlFans`, `zooTree`. All reusable parts,
  with pictures and who uses them: `CATALOG.md` → Reusable parts.
- People in big parks: the `VISITORS`/`SWIMMERS` tables, with `KEEP_OUT`
  predicates for places people must not stand.
- Kiosks and outdoor gyms (`figures.js` → `kiosk`, `outdoorGym`): the
  `AMENITIES` table says how many per kind; `amenities` puts them on open, flat,
  dry floor before the visitors (`paved: true` keeps them off pitches). The
  renderer also puts them on the beach. No trash cans: the user doesn't want them.
- **Styles and variants.** A *style* is a different design (the water tower's
  concrete or steel tower, the skyscraper shapes); a *variant* only recolours, moves
  or turns things. When a kind picks a design from `b.v`, each branch calls
  `look(B, 'Name')`; `models.html` groups the 64 variants by it (`drawModel` draws
  one without caching). New design branches need a `look` too.
- Ads: `adverts` (roof and wall boards on houses with ≥ 3 floors); `pixelText`
  and `GLYPHS` draw `SITE` text (allannozomu.com.br).

## Recipe: add a landmark or building

1. **When and where**: append a `SPECIALS` entry at the **end** of `tiers.js`
   (`kind`, `at`, `w`×`h`, `place`, flags from the table above). Repeat entries
   for more copies or bigger stages (`replaces: kind` or `growsIn`). Check
   `CATALOG.md` for what already sits at that population and place.
2. **The model**: `function kind(B, b)` in `models.js`. Front faces +z, stay inside
   the lot (±w/2, ±h/2), lift touching flat parts by ≥ 0.002. Designs picked by
   the variant name themselves with `look(B, 'Name')`. Reuse the shared
   parts in `CATALOG.md` → Reusable parts. Add it to the `getModel` table
   `({ farm, well, … })[b.kind]`. A new helper or figure that other models should
   reuse: add it with a sample call to `tools/lib/parts.mjs`.
   **Another size of an existing kind**: keep its function and branch at the top,
   `if (b.w === 2 && b.h === 2) return fireHQ(B, b);` (as `firestation`, `police`).
   `modelKey` already keys on the size. The catalogue picture shows the largest size.
3. **Only if needed**: `modelKey` if the shape depends on more than size and
   variant; `FENCED`, `VISITORS`/`SWIMMERS`/`KEEP_OUT` for fences and people;
   `AMENITIES` for kiosks and outdoor gyms;
   `SNOWMEN` for snow maps; `renderer.js` → `PAVED_LOT` (paved ground under civic
   buildings) or `INDUSTRIAL_LOT`.
4. **Naming**: a landmark gets a name in `main.js` → `LANDMARK_NAMES` (else it's
   the capitalised kind); anything else goes in `growth.js` → `NOT_LANDMARK`.
   Optional statistics row: `main.js` → `STAT_GROUPS`.
5. **Test tables**: `tools/lib/kinds.mjs` → `EXTRA` if growth gives it sizes not
   in `SPECIALS`; `OVERHANG_OK` only if it reaches past its lot on purpose.
6. **Check**: `node tools/test.mjs` (builds it, z-fighting, growth if `tiers.js`
   changed); `models.html?kind=kind` (turn it, zoom, try sizes, variants, terrains)
   or `node tools/shot.mjs --model=kind:w:h:0`; then a city link at its
   population; `node tools/previews.mjs` and `node tools/catalog.mjs` to refresh
   the catalogue and its pictures (`where.mjs` sees the new kind at once; only its
   counts wait for the catalogue).

## Renderer (`renderer.js`)

- `placeMatrix`: building centre at `(b.x + b.w/2 - HALF, 0, b.y + b.h/2 - HALF)`,
  rotation `b.rot·π/2`. Grid x maps to world x, grid y to world z.
- `Writer.put(x, yCentre, z, sx, sy, sz, color, rotY, rotX, rotZ)`: **y is the
  centre** here. A box turned by `rotY = r` maps local +x to (cos r, −sin r). For a
  sign facing world direction (dx, dz), use `rot = atan2(dx, dz)`; its right is
  (dz, −dx).
- **The ground is cached per chunk**: `groundDirty(st)` redraws only the chunks whose
  inputs changed. **Anything new that depends on population must go into its key**
  (as `boatShare` does), or it won't update.
- The "whole" pass after the chunks redraws the riverside decks and the giant ads
  on every sync.
- Road and bridge looks and farm fields (`FIELDS`) are pictured in `CATALOG.md`;
  `tools/lib/roads.mjs` repeats their rules to find examples, so change both together.
- Road bridges change style with `bridgeStage(pop)`: wood, then stone, concrete with lamps, then steel truss. Each bridge is shifted a stage by a hash of its line. Tiles under the suspension bridge keep the plain deck.
- Trains: laid out in `syncGround` (`trainAt`). One car per tile, and `flip` turns
  the train round. `MAX_ZOOM` is exported and also used by `main.js`.

## Pitfalls

- `figures.js` → `hashN(v) % 3` is badly skewed for variant values. Use
  `mix(v + k * 7919)` in `models.js` instead.
- Floating-point ties: models are merged per chunk, so coplanar faces z-fight.
  Offset by ≥ 0.002 (the `zfight` check finds them).
- A landmark that never fits retries with back-off forever. If a new spec "never
  appears", run `node tools/why.mjs <seed> <biome> <kind>` to see what turns its
  lots down, then check its lot rules (`faceRoad` without a road, `woods` in the
  desert, a reserved site).
- `growTo` must give the same state whether you arrive growing or shrinking.
  Never keep state outside `st` that steps depend on.

## Testing (`tools/`)

Setup once: `npm ci --prefix tools` (three, pinned to the CDN version, and
puppeteer with its own Chrome in `tools/.cache`). Run from `games/tinycity`:

| Command | When | What |
|---|---|---|
| `node tools/test.mjs` | **after every change** (seconds) | Checks only what uncommitted changes touch. `growth.js`/`tiers.js`: 4 cities, one per terrain. `models.js`: the kinds whose code changed (found from the diff; a shared helper counts for every kind that uses it). |
| `node tools/test.mjs heavy` | **before a push, or when asked** (minutes) | 20 cities with a random walk up and down; every kind, 12 variants; geometry hash per kind and state fingerprints per city against the last heavy run (`tools/out/`; proves a refactor changed nothing). Growth results are cached by a hash of `growth.js`, `tiers.js`, `rng.js` and the checks, so unchanged cities aren't regrown (`--fresh` regrows). |
| `node tools/where.mjs <name…> [-d2]`, `--list <file>` | before reading code | A function, const or kind: its file:line range, the helpers it calls (with ranges), who uses it, and for a kind or part its facts. Reads the code and `SPECIALS` on every run, so it needs no refresh; only counts and spacing come from `previews/catalog.json` (marked when older than `tiers.js`/`growth.js`). `--list`: every top-level declaration in a file. |
| `node tools/why.mjs <seed> <biome> <kind> [pop]` | a landmark never placed | Counts why each candidate lot was turned down, at its first and last try. |
| `node tools/release.mjs [--push]` | making a version | Everything in "One version per push" above. |
| `node tools/shot.mjs '<link>' [N,E,S,W]` | page or drawing changes, bug links | Screenshots of the view; `--model=kind:w:h:v,…` for turntables. Look at `tools/out/sheet.png` (one picture). |

Options: `--kinds=a,b`, `--only=growth|models`, `--all`, `--since=REF`, `--fresh`, `-v`.
Output is one line per check; `WARN` lines don't fail. What the checks catch:
population dropping in any step, different states up and down, dead-end bridges,
lots off the street grid, model errors, z-fighting, parts outside the lot (allowed
for `OVERHANG_OK` kinds in `tools/lib/kinds.mjs`), landmarks never placed.

Model checks run in Node, not Chrome: `getModel` builds geometry and draws
nothing; `tools/lib/node-hooks.mjs` resolves `three` and adds test hooks in memory
(the game code on disk is never changed). Never Firefox.
