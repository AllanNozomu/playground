# TinyCity changelog

One version per push, newest first. Each entry says what changed for the player;
for every commit behind it, run the `git log` line under the heading. The version
in the game is `src/version.js` (it also appears in copied bug reports).

## Unreleased (becomes v14 at the next push)

**Added**

- Auto-grow can now add a percentage of the population each tick instead of a fixed number: pick "%" next to the amount (default 5%). The city then grows faster as it gets bigger, by at least one person a tick; switching back to "people" brings back the number you had typed.
- Rooftop aerials: about half the flat-roofed apartment blocks and towers now carry TV aerials, round satellite dishes or flat internet dishes, and taller ones may have a communications mast with panel antennas and a red light. Helipad roofs and roof ads stay clear. Some houses have a TV aerial on the ridge.

**Fixed**

- The model viewer (models.html) can now show the homes and big blocks of commercial lots: tick "Commercial" to see the Office tower (with its helipad), the Round office tower (with its crown and spire) and the L-shaped slabs, and the shop-front houses. Before, only the non-commercial designs were listed.
- The big allannozomu.com.br board no longer floats in the air: it now stands on its legs on the roof of the tallest tower (on the taller half of twin towers, or the top of a stepped one), and the banners hang on that tower's top part. It moves to whichever tower is tallest as the city grows.

## v13 — 2026-12-14

`git log tinycity-v12..tinycity-v13 -- games/tinycity`

**Added**

- A golf course (7x7) at the edge of town from about 40,000 people, on every map but snow: five striped fairways with flags, bunkers, a pond, golfers, carts and a clubhouse. Desert courses have sandy rough and palms.
- Auto-grow: a play/pause button under the slider that adds a set number of people (default 1,000) every set number of seconds (default 1). Change both while it runs; it stops at 1,000,000.

**Changed**

- The ballpark's stands are tidier: three even tiers in one seat colour wrap smoothly from the baselines round home plate, under a new sun roof, and there are now bleachers behind the outfield wall, around the scoreboard.
- The landmarks list now says how many landmarks there are (for example "37 of 51 landmarks") and that each one is listed once, at the population when the first was built.

**Fixed**

- The market hall's stall awnings no longer float: each stall now has front posts as well as back ones.

## v12 — 2026-12-14

`git log tinycity-v11..tinycity-v12 -- games/tinycity`

**Changed**

- Behind the scenes: each kind of building now lives in one place, landmark placement follows named rules, and farm fields are drawn like buildings. Cities grow, look and count exactly as before; new buildings are quicker to add.
- The model viewer shows farm fields, with their six crops (wheat, greens, corn, lavender, orchard, pasture).

## v11 — 2026-12-14

`git log tinycity-v10..tinycity-v11 -- games/tinycity`

**Changed**

- Every landmark has its place from the start and opens on time: the river port, the marina and the seaport no longer come late or not at all. Houses and shops built on a landmark's future site make way for it, and a street is laid to it if none reaches it. Every city grows differently from before.
- Dragging the population slider in a big city is much faster (growth about 12× faster around 300k).

## v10 — 2026-12-14

`git log tinycity-v9..tinycity-v10 -- games/tinycity`

**Added**
- Early industries at the edge of town: a coal mine (headframe, winding house,
  coal wagons under the loading bunker) on plains and snow maps from 1,000
  people, and a stone quarry (rock benches, excavator, crusher, dump trucks)
  from 2,500 everywhere but beach maps. The town outgrows them: houses take
  their place at 25,000 and 40,000.
- More public buildings as the city grows: neighbourhood schools from 5,000
  people (3 schools at 100,000, 14 at 1,000,000), a second and third
  university campus (300,000 and 700,000), a clinic for every 100,000 people,
  branch libraries and post offices (3 of each by 1,000,000), and a second
  museum and theatre. (Cities change from 5,000 people.)

**Changed**
- Statistics: every building row can be clicked to mark its buildings on the
  map, however many there are (it was only rows under 50). Marking all the
  houses of a 1,000,000 city is quick and keeps the map smooth.
- The lumber camp and the sawmill stay as the town grows, instead of giving
  way to houses at 6,000 and 20,000 people. The statistics count them.
  (Cities change from about 6,000 people.)

**Fixed**
- Beach maps: the seaport stood inland with its ships and quay on land, and the
  marina often only half touched the sea. Each now has a straight stretch of
  coast kept for it since the start, and sits on its quay with the sea along its
  whole front. (Beach maps change; plains, desert and snow stay the same.)


## v9 — 2026-12-13

`git log tinycity-v8..tinycity-v9 -- games/tinycity`

**Added**
- The landmarks panel shows the next three landmarks still to come, with the
  population each arrives at.
- Small parks have benches along their paths, flower pots at the entrances and,
  some days, a food cart.
- A second style of family house on two tiles: the bungalow, one low storey
  under a hipped roof, with a porch and a carport.
- Gas tankers at sea: half the tankers now carry gas in five round domes.
- Container yards in the industrial zone (2x2 and 3x3): stacked containers, an
  open shed, forklifts and trucks, and a gantry crane on the big ones.
- More churches as the city grows: parish churches from 25,000 people, for 3
  churches at 100k and 7 at 1M. Churches come in two styles: a single tower, or a
  longer nave with a twin-tower front and a rose window.
- Hotels: 2x1 from 3,000 people and 2x2 towers from 20,000 (8 by 1M), 4 to 13
  floors, with a glass lobby, balconies, a lit HOTEL sign, a canopy and, on the
  big ones, a pool. A "Hotels" row in the statistics.
- The school grows to a 2x2 at 20,000 people: classroom blocks round a
  schoolyard, a sports court and two buses. Pupils in the yard at both sizes.
- The main train station grows: 5 tiles of platforms with a clock tower at
  30,000 people, then a 7x3 terminal with a glass train hall, a station building,
  a car park and a bus bay at 150,000 (it moves along the line if downtown is
  too crowded to grow in place).
- L-shaped houses own their whole 2x2 corner: the fourth tile is their garden,
  with a hedge, a flower bed and a table and chairs, a dog, a vegetable patch or
  a little pool. No more small house squeezed into the gap.

**Fixed**
- A port that opens late (after 70,000 inhabitants) now grows into the big
  dockyard too, instead of staying small.
- The mansion's car is parked on the drive, not on the fountain.
- People now stand around the square's fountain, and a few more visit small
  parks, cemeteries and the museum: open ground the model leaves to the lot
  counts as floor for them.
- The small park's outdoor gym no longer stands on its paths, and its trees grow
  in two of its lawns instead of anywhere (on the paths or in the pond).
- Planes and helicopters no longer shift a little on every step of the slider:
  they keep their place and change height only a few times as the city grows.
- The ski resort's second peak stands on the ground instead of floating.
- The big power plant's two giant cooling towers no longer run into each other,
  and its control building is out of the right-hand tower.
- The big park's lamps no longer stand in the pond, the gazebo and the flower
  beds.
- Marinas, seaports and ports now get built on coasts and riverbanks that don't
  line up with the streets; some beach maps never had them.

**Changed**
- The small L-shaped house has no garage any more: a flower bed and bushes
  fill its free corner.
- Shoppers at the malls, on the forecourt and in the car park.
- The hospital has an ambulance bay with two or three ambulances, and people
  outside.
- The cathedral is about a third taller, with visitors on its square.
- The spa hotel has a car park for its guests.
- The kart track's grandstands are filled with seated fans, like the stadiums.
- Students on the university's quad.
- No more trash cans: gone from parks, squares, stadiums, bus stops, the beach
  and the convenience store.

**For developers**
- `models.html`: variant − / + walk all variants of one style, then the next
  style ("Gabled house · variant 3 of 44"); links keep the raw `v`.
- A landmark never placed by 1M is now a test failure, not a warning.
- The rail terminal's 11x7 size is gone from the models page and checks: no
  city ever built it.
- The boats and swimmers are shared figures in `figures.js` (`swimmer`, `jetSki`,
  `sailBoat`, `fishingBoat`, `motorYacht`, `smallFerry`, `rowingBoat`, `motorBoat`),
  so `models.html` shows them under Parts, with the scarecrow.

## v8 — 2026-12-13

`git log tinycity-v7..tinycity-v8 -- games/tinycity`

**Changed**
- The two stand-alone factories (from 2,500 and 3,200 inhabitants) are gone; the
  industrial zone keeps its own factories, warehouses and tank farms. Cities from
  2,500 inhabitants on are laid out a little differently.

**Fixed**
- The L-shaped house's garage and tree no longer go into its walls.
- The mansion's two back trees no longer grow through its side wings.
- The bar's beer garden: tables and benches have legs, and the string lights
  hang from poles.
- Nothing is drawn past the lot any more: the fire station's apron, the power
  plant's cooling tower and transformer yard, the lattice tower's legs, and the
  paths and trees at the edges of the forest park, lake park, botanic garden and
  water park.

**For developers**
- `node tools/why.mjs <seed> <biome> <kind>` says why a landmark never finds a
  lot: what turned each candidate lot down, at its first and last try.
- The model check says how far a model draws past its lot edge, in tiles.
- `tools/release.mjs` numbers its steps (Step 2/5…); on a terminal the heavy tests
  and previews show a live line with their progress and the time since the start.

## v7 — 2026-12-13

`git log tinycity-v6..tinycity-v7 -- games/tinycity`

**New**
- Signs that say what a shop sells: dumbbells on gyms (and a big one on the roof),
  a T-shirt and trousers on clothes shops, lit bottles on bars and bottles on their
  tables.
- `models.html`: every building and shared part, with search, when and
  where each appears, and a 3D view that turns by itself; drag to orbit, scroll or
  pinch to zoom, and try other sizes, variants and terrains. It shows a building's
  styles, its different designs (the water tower's concrete or steel tower, seven
  skyscraper shapes, the industry types), with a picture and a name each; variants
  within a style only change colours and move or turn things. Its bug button copies
  the model, size, variant, style, terrain and view, with a link that reopens it.
- Gas stations (1x1, and 2x1 with a car wash) from 1,500 inhabitants, kombini
  (convenience stores) from 3,500 and drugstores from 2,800, spread over town.
- Kiosks, outdoor gyms and trash cans: on the beach, in parks (gyms too), at the
  amusement park, water park and zoo, around stadiums and the ballpark, on plazas,
  and a trash can at every bus stop.

**Changed**
- Bars and clothes shops no longer come in the big 2x2 size; those are 2x1 now.
- Small houses counted as shops now look like shops: a shop window with a sign
  and a striped awning on the ground floor, goods or a bench outside.
- Town statistics count fire stations, police stations, schools, universities,
  libraries and museums on rows of their own, and add gas stations, kombini and
  drugstores.
- Twice as many helicopters, each with a job: air ambulances over hospitals, police
  helicopters over police stations, news and sightseeing ones. They now fly just
  above the nearest roofs, so downtown towers no longer hide them.

**Fixed**
- Roofs turned the wrong way on factories, the botanic garden's glasshouses, the
  mansion's portico and the well.
- The catalogue and models page show the port's real stages: a 2x2 dockyard at
  9,000 that grows to 7x3 at 70,000.
- Models page: no more jumping while dragging the floors; on medium screens the 3D
  view keeps its height.
- L-shaped houses: the side wing's roof was turned the wrong way (too wide, too
  short); it now covers the wing and meets the main roof. Same fix for the
  airport's cargo hangars.
- Farms with a grain silo no longer park the tractor inside it.

**For developers**
- `node tools/release.mjs [--push]` makes a version: heavy tests, previews,
  catalog, version bump, changelog, commit and tag.
- `CATALOG.md` has a Fields section: a close-up of each crop (wheat, greens, corn,
  lavender, orchard, pasture).

## v6 — 2026-12-12

`git log tinycity-v5..tinycity-v6 -- games/tinycity`

**New**
- A post office in town from 900 inhabitants.
- Fire and police headquarters (2x2) join the smaller stations at 60,000 and
  80,000 inhabitants: a four-bay engine hall with a drill tower, and a police block
  with a rooftop helipad and a car park of patrol cars.
- Bug reports include the game version.

**Fixed**
- Picking a row in the town statistics (churches, schools…) stopped new buildings
  from being drawn when the population changed; only roads kept growing.

**Changed**
- Map name, terrain and New map moved into a Map button in the right-hand toolbar.
  The landmark and statistics lists now use the full height of the screen.

**For developers**
- `CATALOG.md`: every kind, when it appears, sizes, counts and spacing, generated
  by `node tools/catalog.mjs`, with a picture of every model (`node tools/previews.mjs`,
  about 3 s; only changed models are redrawn). A recipe for adding a model in `CLAUDE.md`.
  The catalogue explains landmarks, spread and grown buildings, and lists the reusable
  parts (people, vehicles, animals, plants, furniture, fences) and every road and
  bridge type with pictures.

## v5 — 2026-12-12

`git log tinycity-v4..tinycity-v5 -- games/tinycity`

**New**
- Natural lakes from the start: one on plains and snow maps, three small ones in
  the desert.
- Planes and helicopters over bigger cities, and a banner plane from 3,000 people.
- Gyms, 2x1 playgrounds, and an early lumber trade (camps and sawmills that give
  way to houses as the town grows).
- Road bridges that evolve with the city: wood, then stone, concrete and steel
  truss; a suspension bridge landmark at 120,000.
- The market hall grows in place (2x1 → 2x2 → 3x3).
- Click a statistics row with fewer than 50 buildings to highlight them on the map.

**Changed**
- Family houses always face a street; long thin lots get a house that runs back
  from the street.
- The highway has a grass median, and its junction is a hexagonal roundabout with
  access streets beside the highway.
- Richer zoo, water park and farms (tractors, scarecrows); longer trains; taller
  lighthouse; lighter haunted house; you can zoom in further.
- The title and map controls sit on readable cards.

**Fixed**
- Baseball spectators facing the wrong way; trains running backwards; overlapping
  factory roofs; the giant billboard text; fences round the rail terminal.

**For developers**
- Checks in `tools/`: quick after every change (seconds), heavy before a push
  (about 1.5 minutes, was about 5.5). `CLAUDE.md`, `DECISIONS.md` and this file.

## v1–v4 — 2026-12-11

The first four pushes, before this changelog: v1 `9bb0eeb` (the game), v2
`6999173` (landmarks list, town hall stages, cathedral, water park, Ferris wheel,
parking), v3 `8c79b2e` (map types, people and traffic, trains, zoo, airport,
faster slider), v4 `dfcbdfc` (shops, athletics, park rework, giant ads, mobile
menu, share). Details: `git log tinycity-v1..tinycity-v4 -- games/tinycity`.
