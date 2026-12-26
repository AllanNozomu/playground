# Planet Clicker: notes for working on the code

Idle clicker in the style of Cookie Clicker. You are on a planet; every click
mines its ore, which is sold at once for coins (`CURRENCY` in config.js), and
coins buy upgrades. Planets: dirt (1 coin each) and, once discovered, sand, grass,
ice, coal, iron, silver, gold and diamond, each ore worth 2 of the one before it. Look: cartoon, with round
shapes, bright flat colors, ink outlines and three flat light steps.

Static site: ES modules, three.js r170 from a CDN, no build step.

Read only when the task needs it: `docs/rules.md` (prices, stats, crits, power-ups, piracy: before changing how
coins are earned) and `docs/3d.md` (planets, machines, ships, effects: before changing how a planet looks).

## Files

- `src/entries.js`: every upgrade and power-up: prices, values, effects, texts
- `src/icons.js`: SVG icon per entry id
- `src/config.js`: planets and other constants
- `src/game.js`: state and rules of one planet (`Game`); no DOM or three.js, so it runs in Node
- `src/world.js`: a `Game` per planet, the current one (`world.game`), travel; runs in Node
- `src/shop.js`: level, value, price and buying, for upgrades and power-ups' own upgrade
- `src/cards.js`: the card of anything on sale; an upgrade with levels gets a second button beside
  it that buys as many levels as possible (`game.buyMax`, or `shop.buyMax` for a power-up)
- `src/planet.js`: the 3D view, click squash and flying chunks
- `src/models.js`: shapes and toon shaders of the planets, rocks, stars and chunks
- `src/props.js`: things that stand on a planet (cactus, magnet, trophy); `src/shapes.js`: their rounded building blocks
- `src/miners.js`: machines on the planet, one per `auto` level up to `MINERS.max` (5, config.js), and
  two big rigs (`RIG`, at `HEAVY`) from the first `heavyMiner` level; only for show, and few on purpose
- `src/landmarks.js`: what upgrades put on a planet (launch pad, cargo ship) or in orbit (one satellite, one pirate
  battleship); `LANDMARKS` says which model belongs to which upgrade and where; only for show
- `src/flights.js`: phases of a ship's flight (parked, countdown, launch, away, landing); runs in Node. Times are in
  `FLIGHTS` (config.js); `Landmarks.fly` moves the ship, flame and smoke. Only for show
- `src/effects.js`: crit bolt, auto-crit spark and shake; sizes and times in `CRIT_FX`
- `src/ui.js`: counters, list of upgrades, floating numbers
- `src/powerups.js`: power-up state and rules (`game.powerups`); runs in Node too
- `src/powerups-ui.js`, `powerups.css`: their cards and the round buttons on the stage
- `src/hold.js`: clicks on the planet, normal and held (`Hold` is the timing; runs in Node)
- `src/format.js`: short numbers (1.23K; `fmtSmall` keeps two decimals below 100: 1.15) and times (`clock`: 45s, 9:30)
- `src/menu.js`, `menu.css`: the menu button on the stage and the reset dialogs
- `src/space-map.js`, `space-map.css`: the space map button and its dialog
- `src/catalogue.js`, `catalogue.css`: the catalogue button and its dialog, one ore per planet
  with its price; `stageButton` (cards.js) makes it and the other buttons there
- `src/projects.js`, `projects.css`: the projects button and its dialog, with the card of every `once`
  upgrade offered on the current planet; the side panel (`ui.js`) shows the others
- `src/stats.js`: coins mined per second on every planet in the last minute, their peaks
  (the highest rate ever on the graph; saved as `game.peak`, and `world.peak` for the total), and the graph's axis; runs in Node.
  It also samples `game.sources`, the same coins by source, for the Breakdown tab
- `src/stats-ui.js`, `stats.css`: the statistics button and its dialog, with a line and a marker per planet
  (`COLORS`, `MARKERS`, in the order of `PLANETS`: a tenth planet needs a new color there); its tabs are
  Overview and Breakdown (one planet's last minute by `SOURCES` of game.js)
- `src/main.js`: wires it together: input, 100 ms tick, saving

## How to

**Add an upgrade**: only an entry in `UPGRADES` (`src/entries.js`) and an icon.
Rules, card, limits and saving follow from it.

```js
{
  id: 'drill', name: 'Drill', base: 200, growth: 1.3, start: 0, step: 2, cap: 50, adds: 'click',
  effect: (v, g) => `${fmt(v * g.steady('value', 'income'))} more coins per click`,
},
```

- Next level costs `ceil(base × growth^level)`. Value = `start` + `step` × level;
  defaults 0 and 1. Optional: `cap` (last value), `first` (value at level 1, `step`
  counts from there; with `times`, each next level is that many times more instead), `needs: '<id>'` (locked until that one has a level),
  `once: true` (a single purchase for `base`: no levels, `growth` or limits; its card is in the Projects dialog, not in the panel),
  `planet: '<id>'` (offered on that planet only), `away: true` (on all but `BASE_PLANET`),
  `everywhere: true` (levels bought on `BASE_PLANET` count on every planet).
- An earning also has `ore(value, game)`, its text in ore dug up (no price, no `income`), for the Coins/Ore switch
  above the upgrades (`world.showOre`, saved).
- `adds: '<stat>'` adds the value; `boosts: '<stat>'` raises the stat by value %.
- Text: the number must be in the first word; the card shows "now → next" from it. With
  `sentence: true` the card shows the text alone.
- `onMap: true` draws its icon by every planet that offers it, on the space map, once bought there (place it in space-map.css).

**Add a power-up**: only an entry in `POWERUPS` and an icon. It boosts one stat by
a percent for `duration` seconds, then recharges for `cooldown` seconds. The percent is the value of its
only `upgrade`, whose id is `boost`, or a fixed `boost: <percent>` instead of `upgrade` (Bullseye): then
nothing of it stays in the panel once unlocked. Optional `needs: '<upgrade id>'` blocks unlocking and
use until that upgrade has a level:

```js
{
  id: 'overdrive', name: 'Overdrive', cost: 2000, boosts: 'auto',
  duration: 10, cooldown: 120,
  effect: (boost, seconds) => `+${boost}% auto mining for ${seconds}s`,
  upgrade: { id: 'boost', name: 'Auto boost', base: 800, growth: 1.2, start: 50, step: 10, effect: (v) => `+${v}% auto mining` },
},
```

**Stats**: `click` (ore per click), `auto` (times the auto miners mine per second), `autoOre` (ore
each time), `value` (worth of an ore), `critChance` and `critBonus` (percent), `discount` (percent off every price; only `adds`),
`income` (all mined and stolen coins; only `boosts`), `stolen` (coins per second from piracy; only `adds`),
`duration` (seconds of every power-up; only `adds`), `holdRate` (held clicks
per second). A misspelled stat does nothing.
A new stat is any new name, read with `game.stat('<name>')` where it acts.

**Icon**: in `ICONS` of `src/icons.js`, 32×32; without one a plain circle shows.
`drawn` adds the ink outline, `shine` a white highlight:

```js
drill: drawn(`<path fill="#8fd3f5" d="M9 16h14l-7 13z"/>${shine('M13 19h5')}`),
```

**Add a planet**: see `docs/3d.md`.

## Pitfalls

- The planet is clicked through `#mine`, a round button laid over the canvas.
  `PLANET_FILL` sizes both the camera and the button, so change only that.
- The power-up buttons are one centered row below the planet and the hint sits above it; `--dial` (powerups.css)
  sizes both. On a low, wide stage they are a block beside it. Five fit at 320 px wide, a sixth needs a new layout.
- `Hold.step` catches up at most 0.25 s of held clicks after a stall; don't move them to the tick, which catches up all.
  Each one shows, up to 60 a second, so keep its effects light: small number, one chunk, no shake.
- The tick uses elapsed time because browsers slow timers in background tabs.
  A long tick counts power-ups as they are at its end, not for their share of it.
- Save: localStorage key `planet-miner` (the game's old name, kept so existing saves still load), `{ planet, peak, showOre, planets: { <planet id>: { coins, levels, powerups, peak } } }`.
  A planet with a `terminal` level is saved with 0 coins: the shared balance is dirt's.
  Older saves are one bare `{ coins, levels, powerups }`, loaded as dirt. Keep old saves loading:
  a new id starts at level 0, a renamed id loses its level or its planet.
  `powerups` is `{ at, items: { <id>: { unlocked, levels, active, cooldown } } }`:
  seconds left of each phase at time `at` (ms), so time passes while closed.
- Reset removes only the save key and reloads. `resetting` in `main.js` stops
  `save()` from writing the old state back, so save only through `save()`.

## Working here

- Tests: `node tests/rules.mjs` (rules, about a second) after any change to rules or entries, and
  `node tools/play.mjs` (every planet and dialog in headless Chrome, about 50 s) before a commit. For one view:
  `node tools/play.mjs --planet=ice --dirt=piracy:3 --levels=auto:9 --open=stats --size=390x844`; its options are at
  the top of the file. Use and extend these two instead of writing new scripts.
- Headless Chrome only, never Firefox; Puppeteer is in `../tinycity/tools`.
- Dev cheat: typing `$OKOKOK$` opens a dialog that adds money to the current planet (`src/cheat.js`).
- Later ideas go in `TODO.md`; build only what was asked.
- Other agents share this repo: stage explicit paths, and don't push unasked.
