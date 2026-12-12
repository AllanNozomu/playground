# TinyCity TODO

Things to implement later.

- [x] **Baseball field spectators face the wrong way.** On the small baseball fields
  the bleachers face the street, so the fans on them watch away from the game.
  Turn the bleachers (and the fans seated on them) towards the diamond.
  Seen on: Fieldden, beach, 537,032 inhabitants, tile 126,87, zoom 7, facing N:
  `?seed=Fieldden&biome=beach&pop=537032&x=126&y=87&zoom=7&dir=N`

- [x] **Houses must face the street.** Some houses make no sense: the garage faces
  the neighbouring house instead of the street. Every house should have a front and
  always face a street.
  - 2x1 houses need at least two models: a wide one whose long side (2 tiles)
    faces the street, and a deep one that faces the street with its short side
    (1 tile) and runs 2 tiles back.
  - The same applies to the other house sizes and shapes.
  Seen on: Fieldden, beach, 537,032 inhabitants, tile 126,91, zoom 7, facing N:
  `?seed=Fieldden&biome=beach&pop=537032&x=126&y=91&zoom=7&dir=N`

- [x] **Move the highway so the roundabout has room.** The roundabout looks odd and
  its street access is poor. Rebuild the highway across a pair of blocks instead of
  along a street line. Across the line, a stretch of the lattice is today:

      S G G G S G G G S        (S street, G grass/lot)

  and would become:

      S G G H X H G G S        (H highway carriageway, X empty median)

  - The street line in the middle (X) is removed and left empty; it separates the
    two carriageways, one on each side.
  - The roundabout then gets the two grass tiles on each side to work with, and no
    longer clashes with the other streets.
  Seen on: Fieldden, beach, 537,032 inhabitants, tile 97,78, zoom 2.4, facing N:
  `?seed=Fieldden&biome=beach&pop=537032&x=97&y=78&zoom=2.4&dir=N`

- [x] **Factory models overlap.** In some factories the roofs and the structures
  run into one another (parts clipping through each other). Check the factory and
  industry models for overlapping pieces.
  Seen on: Fieldden, beach, 1,000,000 inhabitants, tile 52,105, zoom 4.05, facing N:
  `?seed=Fieldden&biome=beach&pop=1000000&x=52&y=105&zoom=4.05&dir=N`

- [x] **Improve the zoo.**
  - A fence all round, and a better entrance.
  - More kinds of trees, in the park and inside the animal enclosures.
  - One enclosure per animal: today the alligators get two.
  Seen on: Fieldden, beach, 1,000,000 inhabitants, tile 58,101, zoom 5.5, facing N:
  `?seed=Fieldden&biome=beach&pop=1000000&x=58&y=101&zoom=5.5&dir=N`

- [x] **The giant billboard doesn't show allannozomu.com.br.** The big outdoor board
  appears without the site's address on it. Check that the text is drawn on the
  side facing the viewer (it may be on the back, or hidden inside the board).
  Seen on: Fieldden, beach, 1,000,000 inhabitants, tile 36,55, zoom 1.02, facing N:
  `?seed=Fieldden&biome=beach&pop=1000000&x=36&y=55&zoom=1.02&dir=N`

- [x] **Aircraft in the sky.** Add some planes and helicopters flying over the city
  (static, not animated), up in the sky. One of the planes tows an advertising
  banner for allannozomu.com.br.

- [x] **Bridges that evolve, and a suspension bridge landmark.** As the city grows,
  upgrade some of the bridges to better ones. One of them becomes a suspension
  bridge (towers and cables) and is listed as a landmark.

- [x] **Improve the water park.** Add chairs (sun loungers) and make the park richer
  overall.

- [x] **Beach umbrellas grow with the city.** Like the boats, the umbrellas (and the
  towels, chairs and people around them) on the beach should start few and increase
  gradually as the population grows, each keeping its spot once it appears.

- [x] **A natural lake from the start.** Part of the terrain from the first
  inhabitant, before the city grows around it.
  - At least 15x10 tiles, with an irregular outline; use the diagonal shore
    pieces so its banks look smooth.
  - Plains and snow: one lake.
  - Desert: three smaller lakes instead.
  - Beach: no lake.

- [x] **Richer farms.** Give some of the farm models a scarecrow, a tractor or a
  greenhouse.

- [x] **Gyms.** Add gym buildings around town.

- [x] **Bigger playgrounds.** Add a 2x1 playground model alongside the current size.

- [x] **Highlight from the statistics.** In the statistics panel, any entry with
  fewer than 50 instances can be selected, which highlights all of them on the map.
  - Clicking the same entry again dismisses the highlight; clicking another entry
    switches to that one.
  - Closing the statistics panel also dismisses it.

- [x] **Readable title and map controls.** The title at the top left (TinyCity, the
  city's name and blurb) and the map row at the bottom left (Map, New map, Share,
  Terrain, hint) are hard to read over the busy city. Give them a backing card or
  a strong text shadow so they stay legible on any background.

- [x] **Longer trains.** Add a car or so to each era (today: steam 3, diesel 4,
  electric 5, fast 6, bullet 8 cars). The final bullet train (Shinkansen style)
  should be 10 cars long. Set in the `TRAINS` table in `src/figures.js`.

- [x] **Taller lighthouse.** Make the lighthouse model taller.

- [x] **Early lumber trade.** Lumberjack camps and sawmills (2x1) appear while the
  town is young. As the city grows they close down and are replaced by other
  buildings.

- [x] **Growing market hall.** The market hall grows in place with the city:
  2x1 first, then 2x2, then 3x3 (like the bus station does).

- [x] **Fence the rail terminal.** Add fences round the rail terminal's tracks and
  platforms so people can't walk onto the line (e.g. add `railterminal` to the
  `FENCED` table in `src/models.js`, open on the street side).

- [x] **Trains face the wrong way.** Some trains on the line point the wrong
  direction (e.g. locomotive at the back, or cars turned across the track). Check
  the `flip` direction and car rotations in the renderer's train layout.
  Seen on: Fieldden, beach, 322,107 inhabitants, tile 14,57, zoom 4.72, facing N:
  `?seed=Fieldden&biome=beach&pop=322107&x=14&y=57&zoom=4.72&dir=N`

- [x] **Lighter haunted house.** In the amusement park the haunted house is too dark
  to make out. Lighten its walls (today `#4a4458`) so the windows show up, while it
  still looks spooky.

- [x] **Write a CLAUDE.md for TinyCity.** Analyse the code and write
  `games/tinycity/CLAUDE.md`: how the project is laid out, the main functionalities
  and the key functions (growth, tiers, models, figures, renderer, main), the
  conventions and pitfalls worth knowing, and how to test. Easy to read for both
  people and Claude, so future work needs less re-reading of the code.
  Also include:
  - the landmarks and when each appears (population), as a table;
  - the logic of when things appear and the odds behind random choices
    (spread placement, upgrade chances, variants);
  - the logic of clearing space for new landmarks: which houses, roads and old
    buildings may be knocked down (e.g. a 7x3 crosses at most one 1x3 road),
    with pointers into the code (file and function names rather than line numbers).

- [x] **Zoom in further.** Raise the maximum zoom so you can get closer to the
  streets and buildings.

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

- [x] **Test tools in the repo.** Done: `tools/`, quick and heavy tiers, see CLAUDE.md → Testing. Move the checks Claude runs from the scratchpad
  (which gets wiped) into `games/tinycity/tools/`:
  - growth: same states up and down, no population drops, no dead-end bridges,
    every landmark placed;
  - models: every kind builds, no z-fighting, turntable shots, close-ups;
  - page: screenshots of bug-report views.

  One command runs them all, so anyone can reproduce what was checked.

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

- [ ] **Prove refactors change nothing.** Before and after any of the above,
  compare the same-states fingerprints (growth) and a hash of every model's
  geometry (kind × size × variant × biome). The geometry hash exists now:
  `node tools/test.mjs heavy` compares it with the last heavy run.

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
