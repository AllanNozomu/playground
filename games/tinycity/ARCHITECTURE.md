# TinyCity — architecture reference

The detail behind `CLAUDE.md`: how growth runs, how landmarks are placed, how
models and the renderer work, and the recipe for a new kind. Don't read it whole:
`grep -n '^#' ARCHITECTURE.md` lists the sections; read the one you need with
offset/limit. Points into the code by **file → function name**; when this and the
code disagree, the code wins: fix this file.

## Growth (`growth.js`)

The determinism rules are in `CLAUDE.md`.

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
| `grows` | The bus station: grows in place inside its 7×3 site (`st.busSite`, set from its planned site). |
| `growsIn` | Grows in place if it can (the new lot must contain the old one), else anywhere (the market hall). |
| `retire` | No building: removes every building of that kind and puts houses on their tiles (`retireKind`). |
| `clearsCore` | May clear small houses downtown and take over the street there (the cathedral). |
| `woods` | Prefers tiles with trees (the lumber camp). |
| `bridge` | No lot: spans the best river crossing, owns no tiles (`placeBridge`, the suspension bridge). |
| `only`, `not` | Biome filters, e.g. `only: ['beach']`. `SWAP` swaps a kind per biome (tennis → ice rink on snow). |
| `water`, `sea`, `dock`, `rail`, `airport`, `terminal`, `offshore` | Special placers: `placeStation`, `placeAirport`, `placeTerminal`, `placeOffshore`, `openDock`. |
| `stationGrow` | The main station (`b.main`, the first one) grows along the line to that length (`growStation`): 5 tiles over the next cross street, then a 7x3 terminal on whole blocks, moved along the line if it can't grow in place. |
| `opens`, `dockGrow` | The port: `opens` is the dockyard's first size (2 = 2x2) on its w×h site; the `dockGrow` entry grows it to the whole site (`growDock`). |

**Planned sites** (`planLandmarks`, run at the end of `createWorld`). Every
landmark entry gets its site before the first step, so it opens on time and always
in the same place. Entries that grow in place (`grows`, `growsIn`; `PLAN_HEAD`)
share the first one's site, sized for the biggest (`planSpec`). Not planned:
`spread` kinds and the entries with their own placer (stations, airport, rail
terminal, offshore, bridges, the central park, `retire`, `dockGrow`). The planner
runs the same lot search (`searchLots` with `ctx.planning`) on the empty world, at
population `at` for the ring. No road is needed yet, but a side on a dry, free
street line is (`accessSide`). It keeps clear of other sites, the main streets
(except on the coast), the block row the railway runs through, and the rail
terminal's two corners (`planBlock`). Order: sea first (the harbours), then water,
then by `at`. If a site doesn't fit it plans again with other noise, up to 8 times;
whatever still fits nowhere is left in `st.planMiss` and searches as before. The
results live in `st.plans`, `st.planned` (plan index + 1 per tile) and `st.planOf`
(`SPECIALS` index → plan). They never change, so `clone` shares them.
Until its landmark comes, a site is **ordinary land**: houses, towers, shops and
parks go up there. Other landmarks keep off it (`avoidPlans`), and so do bridges
(`planWet`). When the landmark comes, `ensureAccess` paves a street along a side if
no whole side has one, joined to the town by the shortest unbuilt way (`roadPath`).
`placeSpecial` then looks only inside the site (`ctx.plan`), and everything there
goes: buildings whole (`demolishFor(…, all)`, everyone rehoused), and the streets
the lot spans.

**Placement terms** (`growth.js` → `PLACE_TERMS`). `searchLots` first lists the
candidate lots (inside the plan or harbour, on the block grid, the bus site) and
scans each footprint for what it may clear (below). A lot that passes is then judged
by the spec's terms, picked by its flags (`on`), in the table's order: a term may
turn it down (`test`; its `why` is what `tools/why.mjs` counts) or set its score
(higher wins). A new rule is one new term, usable by any spec through a flag:

- **Access and water**: `road` (a road beside it, unless `needsRoad: false`),
  `faceRoad`, `offGrid` (the shifted edge is the shore), `water`, `water in front`,
  `sea`, `dock`, and `reachable` when planning (`accessSide`).
- **Aim**, one per `place`: `ring` (center, mid, edge, power: distance from
  `DIST_PREF`), `industry` (the industrial quarter), `park` (next to the central
  park); then `power` (next to the power line).
- `clearing`: minus 1 per house it would knock down (0.5 with `replaces`, 0.15 with
  `clearsCore`; not for `park`).
- `rec zone`, `rec gap` (`rec` kinds, not on a planned site): out of the industrial
  quarter, `REC_GAP` from other recreation.
- **Keeping apart**, one per spec: `spread rec` (among homes, nothing but houses
  near), `away from landmarks` (`gapTo(marks)`, landmarks), `spread` (far from its
  own kind).
- `noise`: plus up to 3 of seeded noise (`hash01`), minus trees (plus with `woods`).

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
the model functions via `pick(arr, v, shift)` or `mix(v + k)`. In `renderer.js`, ground
details use `hash01(x, y, salt)` with a salt unique to each use. Boats and beach life
scale with `boatShare(pop)`: a smooth log curve from 100 to 200,000 people, in
48 steps, so they appear gradually.

## Models (`src/kinds/`, `parts.js`, `models.js`)

- **Where things are**: each kind has one entry, `defineKind('zoo', {…})` in its
  family file in `src/kinds/`, right after its model function (`registry.js`
  documents the fields). Helpers only one family uses stay in that file; shared ones
  are in `parts.js`. `models.js` has the `Builder`, materials, `modelKey`,
  `getModel` and `drawModel` (the entry's `model`, then its fence, amenities,
  visitors, swimmers and snowmen), ads and the snow/desert passes. Kind files and
  `parts.js` never import three.js, because `growth.js` loads them in Node: use
  `new B.three.CircleGeometry(…)` for a shape the builder lacks, and `B.biome` for
  the terrain.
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
  `kinds/homes.js` → `house2Deep(b)` (the lot's long axis runs away from the front) picks
  the deep model `house2Long`. The deep/wide choice is part of `modelKey`. About a
  third of the variants draw the "Bungalow" style instead (`bungalow`, wide or deep). An L house
  turns its full row (the garage wing) to the street when it can; if the open
  corner ends up in front, `lhouse` moves the garage to the front of the other wing.
  The house owns all 4 tiles; the corner (`b.cut`) is its garden (`lhouseGarden`).
- `placed(B, ox, oz, rot, fn)` draws `fn` moved and turned. Figures from
  `figures.js` are wrapped by `fig()`: `person(B, x, z, n, y, shirt)`, `car`,
  `horse`, …
- **Adding a kind**: follow "Recipe: add a landmark or building" below.
- Shared helpers: `perimeterFence`, drawn for a kind's `fence` (open at the
  front gate), `meshFence`, `hedgeMaze`, `bench`, `crowd`, `carPark`,
  `drawPath`, `shopFront`, `cafeTable`, `bowlFans`, `zooTree`. All reusable parts,
  with pictures and who uses them: `CATALOG.md` → Reusable parts.
- People in big parks: the entry's `visitors`/`swimmers`, with a `keepOut`
  predicate for places people must not stand.
- Kiosks and outdoor gyms (`figures.js` → `kiosk`, `outdoorGym`): the entry's
  `amenities` says how many; `amenities` puts them on open, flat,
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
2. **The model and its entry**: `function kind(B, b)` in the family file in
   `src/kinds/` (homes, civic, shops, parks, sports, transport, industry, towers),
   then `defineKind('kind', { model: kind })` right after it. Front faces +z, stay
   inside the lot (±w/2, ±h/2), lift touching flat parts by ≥ 0.002. Designs picked by
   the variant name themselves with `look(B, 'Name')`. Reuse the shared
   parts in `CATALOG.md` → Reusable parts (import them from `../parts.js`). A new
   helper or figure that other models should reuse: put it in `parts.js` and add it
   with a sample call to `tools/lib/parts.mjs`.
   **Another size of an existing kind**: keep its function and branch at the top,
   `if (b.w === 2 && b.h === 2) return fireHQ(B, b);` (as `firestation`, `police`).
   `modelKey` already keys on the size. The catalogue picture shows the largest size.
3. **Only if needed**, more entry fields: `key` if the shape depends on more than
   size and variant; `fence`, `visitors`/`swimmers`/`keepOut` for fences and people;
   `amenities` for kiosks and outdoor gyms; `snowmen` for snow maps; `lot: 'paved'`
   (paved ground under civic buildings) or `'industrial'`.
4. **Naming**: a landmark gets `name` (else it's the capitalised kind); anything
   else gets `landmark: false`. Statistics: `stat: 'Row label'`, a row of
   `main.js` → `STAT_GROUPS` (add the label there for a new row).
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
- **Fields are models**: growth keeps them as tiles (`st.ground` G_FIELD, `st.crop`);
  `syncFields` turns each into a pseudo-building of kind `field`
  (`kinds/fields.js` → `fieldLots`, ids `'f' + tile`) merged into the building
  chunks, changed in place without the grow-in animation. The model makes the same
  choices from the tile position the ground pass used to (`hash01(x, y, …)`), with
  the renderer's box figures, and skips the snow pass (`snow: false`). The ground
  pass still colours the soil under them. Cows and horses in the statistics come
  from `pastureAnimals`, the rule the model draws.
- The "whole" pass after the chunks redraws the riverside decks and the giant ads
  on every sync.
- Road bridges change style with `bridgeStage(pop)`: wood, then stone, concrete with lamps, then steel truss. Each bridge is shifted a stage by a hash of its line. Tiles under the suspension bridge keep the plain deck.
- Trains: laid out in `syncGround` (`trainAt`). One car per tile, and `flip` turns
  the train round. `MAX_ZOOM` is exported and also used by `main.js`.
