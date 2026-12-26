# Rules of the game

In `src/game.js`, `src/world.js`, `src/powerups.js` and `src/shop.js`, with the numbers in `src/entries.js`.

- Coins per click = click × ore price; per second = auto × ore per auto miner × ore
  price. `game.stat(name)` collects a stat from all entries; `game.steady(name)`
  is the same without power-ups. Upgrades that boost a stat and power-ups on it multiply.
- Heavy Auto Miner (`heavyMiner`) mines a percent of what the planet's auto miners do, on top of them: `boosts: 'auto'`,
  200% at level 1 is 3 times the income, and 15 times with Super Energy at +400%. The Auto Miner and Miner Power
  cards include it, so that Auto Miner shows the counter's coins per second.
- Ore price: the base ore's (`BASE_PLANET`, dirt) is `value` + its Ore value level,
  in coins. Any other ore is worth its `value` + its own level in the ore of its
  planet's `pricedIn` (`game.oreWorth`), times that ore's price without power-ups: sand in dirt,
  grass in sand, ice in grass, coal in ice, iron in coal, silver in iron, gold in silver, diamond in gold
  (1, 2, 4, 8, 16, 32, 64, 128, 256 coins before upgrades). So Ore value bought on a planet raises every planet after it.
  `stat('value')` is the price in coins, which each `Game` takes from its `ref`, the
  game of `pricedIn`; `World` wires them.
- Super Trade raises the ore price only on the planet where it is used: `stat('value')` reads
  the `ref` with `steady`. With `stat` there, several Super Trades would multiply along the chain.
- `pickaxe` to `explosives` raise what a click pays, held ones too, by 10 to 50%. Bought once on dirt, they
  count on every planet (`everywhere`). They add up (+150% with all) and multiply with power-ups and crits.
- `investment` to `bank` raise all mined coins, by clicks and by miners, by 10 to 50% on every planet (`everywhere`). They add
  up (+150% with all) and multiply with everything else. They boost the stat `income`, which belongs in what is earned
  and never in `value`: an ore's price is counted in another planet's, so the bonus would compound.
- `books` to `laboratory` make everything sold for coins 1 to 5% cheaper on every planet (`everywhere`), power-ups too.
  They add up (15% with all). `game.price(full)` is the only place that applies it, rounded up: read prices
  with `shop.cost(u)` or `powerups.cost(p)`, never `base` or `cost` of an entry.
- `piracy` (dirt only) steals a flat 1000^(level - 1) coins a second, the stat `stolen`: no miners needed, and only
  `income` raises it, not ore price, power-ups or crits. `minedPerSecond` is the auto miners' part of `coinsPerSecond`.
- Earning cards show coins, ore price included; the Ore value card shows coins on
  the base planet and percent of the ore it is priced in elsewhere.
- Crit: pays 100% + bonus. A click rolls once; auto mining rolls once per whole
  second and adds the bonus on that second (past `CRIT.maxRolls` seconds in one
  tick, the average). The counters show values without crits. `Game` takes
  `random` as a second argument for tests.
- Holding the pointer on the planet clicks `holdRate` times a second, first after one
  full interval. A held click is a normal click; the release after one adds none.
- Power-ups: unlock once, then use by hand: active, then cooldown, then ready. Both times are fixed;
  only the boost has levels. Keys 1 to 9 use them by their place in `POWERUPS`, so a new one goes at the end.
- Keys Q and E travel to the previous and next reachable planet. `ignored` (`src/keys.js`) is the one
  rule for keys that shortcuts and the cheat leave alone.
- Bullseye boosts `clickCrit`, crit chance in percent points that only `Game.click` adds, so every
  click crits while auto mining keeps its own chance. The bonus is still `critBonus`.
  `POWERUPS` goes from weakest to strongest: a stronger one has a longer cooldown (Super Power
  1 minute, Super Trade 10).
- Every planet has its own levels and power-ups, and its own coins until its
  `terminal` is bought (every planet but `BASE_PLANET` offers it). Then its coins go
  to the base planet's and both use one balance: `game.wallet` is the same object.
  Use `game.coins` and `game.earn`, for mined coins `game.mine(coins, parts)` (the statistics count only those; `parts` says how much came from each of `SOURCES`), and buy upgrades with `game.buy`, which links.
- Auto miners (`auto`) mine on all planets, also while the player is elsewhere.
- `launcher` unlocks the space map. A planet with `needs: '<upgrade id>'` is discovered by a level
  of that upgrade: its levels discover those planets one by one, in the order of `PLANETS`.
  `satellite`'s `cap` counts them, and `world.missing(id)` says what is still to buy.
