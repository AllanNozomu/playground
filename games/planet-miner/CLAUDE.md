# Planet Miner: notes for working on the code

Idle clicker in the style of Cookie Clicker. You are on a planet; every click
mines its ore, which is sold at once for coins (`CURRENCY` in config.js), and
coins buy upgrades. Planets: dirt (1 coin each) and, once discovered, sand, ice,
coal, iron, silver, gold and diamond, each ore worth 2 of the one before it. Look: cartoon, with round
shapes, bright flat colors, ink outlines and three flat light steps.

Static site: ES modules, three.js r170 from a CDN, no build step.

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
- `src/miners.js`: machines on the planet, one per `auto` level up to `MINERS.max`
  (config.js); only for show
- `src/landmarks.js`: what upgrades put on a planet (launch pad, cargo ship) or in orbit (a satellite per
  level); `LANDMARKS` says which model belongs to which upgrade and where; only for show
- `src/flights.js`: phases of a ship's flight (parked, countdown, launch, away, landing); runs in Node. Times are in
  `FLIGHTS` (config.js); `Landmarks.fly` moves the ship, flame and smoke. Only for show
- `src/effects.js`: crit bolt, auto-crit spark and shake; sizes and times in `CRIT_FX`
- `src/ui.js`: counters, list of upgrades, floating numbers
- `src/powerups.js`: power-up state and rules (`game.powerups`); runs in Node too
- `src/powerups-ui.js`, `powerups.css`: their cards and the round buttons on the stage
- `src/hold.js`: clicks on the planet, normal and held (`Hold` is the timing; runs in Node)
- `src/format.js`: short numbers (1.23K) and times (`clock`: 45s, 9:30)
- `src/menu.js`, `menu.css`: the menu button on the stage and the reset dialogs
- `src/space-map.js`, `space-map.css`: the space map button and its dialog
- `src/catalogue.js`, `catalogue.css`: the catalogue button and its dialog, one ore per planet
  with its price; `stageButton` (cards.js) makes it and the space map button
- `src/stats.js`: coins mined per second on every planet in the last minute, and the graph's axis; runs in Node
- `src/stats-ui.js`, `stats.css`: the statistics button and its dialog, with a line and a marker per planet
  (`COLORS`, `MARKERS`, in the order of `PLANETS`: a ninth planet needs a new color there)
- `src/main.js`: wires it together: input, 100 ms tick, saving

## Rules of the game

- Coins per click = click × ore price; per second = auto × ore per auto miner × ore
  price. `game.stat(name)` collects a stat from all entries; `game.steady(name)`
  is the same without power-ups. Upgrades that boost a stat and power-ups on it multiply.
- Heavy Auto Miner (`heavyMiner`) mines a percent of what the planet's auto miners do, on top of them: `boosts: 'auto'`,
  200% at level 1 is 3 times the income, and 15 times with Super Energy at +400%. The Auto Miner and Miner Power
  cards include it, so that Auto Miner shows the counter's coins per second.
- Ore price: the base ore's (`BASE_PLANET`, dirt) is `value` + its Ore value level,
  in coins. Any other ore is worth its `value` + its own level in the ore of its
  planet's `pricedIn` (`game.oreWorth`), times that ore's price without power-ups: sand in dirt,
  ice in sand, coal in ice, iron in coal, silver in iron, gold in silver, diamond in gold
  (1, 2, 4, 8, 16, 32, 64, 128 coins before upgrades). So Ore value bought on a planet raises every planet after it.
  `stat('value')` is the price in coins, which each `Game` takes from its `ref`, the
  game of `pricedIn`; `World` wires them.
- Super Trade raises the ore price only on the planet where it is used: `stat('value')` reads
  the `ref` with `steady`. With `stat` there, several Super Trades would multiply along the chain.
- Earning cards show coins, ore price included; the Ore value card shows coins on
  the base planet and percent of the ore it is priced in elsewhere.
- Crit: pays 100% + bonus. A click rolls once; auto mining rolls once per whole
  second and adds the bonus on that second (past `CRIT.maxRolls` seconds in one
  tick, the average). The counters show values without crits. `Game` takes
  `random` as a second argument for tests.
- Holding the pointer on the planet clicks `holdRate` times a second, first after one
  full interval. A held click is a normal click; the release after one adds none.
- Power-ups: unlock once, then use by hand: active, then cooldown, then ready. Both times are fixed;
  only the boost has levels.
- Bullseye boosts `clickCrit`, crit chance in percent points that only `Game.click` adds, so every
  click crits while auto mining keeps its own chance. The bonus is still `critBonus`.
  `POWERUPS` goes from weakest to strongest: a stronger one has a longer cooldown (Super Power
  1 minute, Super Trade 10).
- Every planet has its own levels and power-ups, and its own coins until its
  `terminal` is bought (every planet but `BASE_PLANET` offers it). Then its coins go
  to the base planet's and both use one balance: `game.wallet` is the same object.
  Use `game.coins` and `game.earn`, for mined coins `game.mine` (the statistics count only those), and buy upgrades with `game.buy`, which links.
- Auto miners (`auto`) mine on all planets, also while the player is elsewhere.
- `launcher` unlocks the space map. A planet with `needs: '<upgrade id>'` is discovered by a level
  of that upgrade: its levels discover those planets one by one, in the order of `PLANETS`.
  `satellite`'s `cap` counts them, and `world.missing(id)` says what is still to buy.

## How to

**Add an upgrade**: only an entry in `UPGRADES` (`src/entries.js`) and an icon.
Rules, card, limits and saving follow from it.

```js
{
  id: 'drill', name: 'Drill', base: 200, growth: 1.3, start: 0, step: 2, cap: 50, adds: 'click',
  effect: (v, g) => `${fmt(v * g.steady('value'))} more coins per click`,
},
```

- Next level costs `ceil(base × growth^level)`. Value = `start` + `step` × level;
  defaults 0 and 1. Optional: `cap` (last value), `first` (value at level 1, `step`
  counts from there), `needs: '<id>'` (locked until that one has a level),
  `once: true` (a single purchase for `base`: no levels, `growth` or limits),
  `planet: '<id>'` (offered on that planet only), `away: true` (on all but `BASE_PLANET`).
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
each time), `value` (worth of an ore), `critChance` and `critBonus` (percent),
`duration` (seconds of every power-up; only `adds`), `holdRate` (held clicks
per second). A misspelled stat does nothing.
A new stat is any new name, read with `game.stat('<name>')` where it acts.

**Icon**: in `ICONS` of `src/icons.js`, 32×32; without one a plain circle shows.
`drawn` adds the ink outline, `shine` a white highlight:

```js
drill: drawn(`<path fill="#8fd3f5" d="M9 16h14l-7 13z"/>${shine('M13 19h5')}`),
```

**Add a planet**: an entry in `PLANETS` (`src/config.js`) with `name`, `ore`, `value`,
`colors`, `pricedIn` (an earlier planet, whose ore `value` counts in) and `needs: 'satellite'`. It goes
after the other planets: the order is the order of discovery. The satellite's last level, the map, saving and rules follow. Optional
`prices: { <upgrade id>: coins }` replaces the price of `once` upgrades there, such as `terminal`
(1M on sand, then 1000 times more on each next planet, like the satellite that discovers it).
Its look is all in that entry: `colors` (`low`, `mid`, `high` for ground, chunks and dust;
`rock`) and the optional `shape`: `craters`, `rocks`, `dunes`, `ripples`, `plates`, `shine`,
`props`, all explained at `sand`. Craters and rocks left out are the dirt planet's; `[]` for
none. Keep them and the props 12 degrees away from `CARGO_PAD` (landmarks.js). A new kind of
prop is an entry in `PROPS`. `view.setPlanet(planet)` shows it; call `view.setLevels(levels)`
after it, which places machines and landmarks at once, without the pop-in.

## Pitfalls

- The planet is clicked through `#mine`, a round button laid over the canvas.
  `PLANET_FILL` sizes both the camera and the button, so change only that.
- The power-up buttons are one centered row below the planet and the hint sits above it; `--dial` (powerups.css)
  sizes both. On a low, wide stage they are a block beside it. Five fit at 320 px wide, a sixth needs a new layout.
- Crit effects reuse one bolt and one spark, and `CRIT_FX.gap` limits how often a
  bolt flashes (keep it above 0.34 s: at most 3 flashes a second). The shake moves
  only the camera, so the button and the page stay put. `game.autoCrit` says
  whether the last tick had an auto crit.
- `Hold.step` drops clicks missed in a stall; don't move held clicks to the tick, which catches up.
- `HOMES` in `miners.js` (one place per machine) keeps the top of the planet free:
  the counter covers it on small screens. A higher `MINERS.max` needs more homes.
  The planet turns under them, so a prop on a home's latitude gets driven through.
- A flying ship stays a child of its pad, so it lands exactly on it; `planet.js` sets the squash before
  `landmarks.frame`, which needs it. Flights start only while the pad is in `FLIGHTS.window`, one ship at a time.
- The cargo ship stands at one of the places in `CARGO_PAD` (landmarks.js) on every planet with a terminal:
  keep rocks and props off all of them. More satellites than `orbits` don't show.
- The tick uses elapsed time because browsers slow timers in background tabs.
  A long tick counts power-ups as they are at its end, not for their share of it.
- Save: localStorage key `planet-miner`, `{ planet, planets: { <planet id>: { coins, levels, powerups } } }`.
  A planet with a `terminal` level is saved with 0 coins: the shared balance is dirt's.
  Older saves are one bare `{ coins, levels, powerups }`, loaded as dirt. Keep old saves loading:
  a new id starts at level 0, a renamed id loses its level or its planet.
  `powerups` is `{ at, items: { <id>: { unlocked, levels, active, cooldown } } }`:
  seconds left of each phase at time `at` (ms), so time passes while closed.
- Reset removes only the save key and reloads. `resetting` in `main.js` stops
  `save()` from writing the old state back, so save only through `save()`.

## Working here

- Test in headless Chrome only, never Firefox. Puppeteer is in `../tinycity/tools`.
- Dev cheat: typing `IWantMoney` opens a dialog that adds money to the current planet (`src/cheat.js`).
- Later ideas go in `TODO.md`; build only what was asked.
- Other agents share this repo: stage explicit paths, and don't push unasked.
