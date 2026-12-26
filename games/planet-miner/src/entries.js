// Everything the player can buy. Recipes and the list of stats are in CLAUDE.md.
//
// An entry with levels: the next level costs base * growth^level, rounded up. Its
// value is `start` + `step` * level (0 and 1 if left out), never past `cap`.
// With `first`, that is the value at level 1.
// The first word of `effect(value, game)` must be the number: cards show "now → next".
// With `sentence`, the card shows the text as it is.
// Earnings are shown in coins, with `game.steady`, so power-ups don't move them.
import { PLANETS, currencyFor, discoveredBy } from './config.js';
import { fmt } from './format.js';

const coins = (n) => `${fmt(n)} ${currencyFor(n)}`;
// What Heavy Auto Miner makes of the income of the auto miners: 3 times with 200%.
const withHeavy = (n, g) => (n * (100 + g.sum('boosts', 'auto'))) / 100;

// `adds` puts the value on top of a stat, `boosts` raises a stat by that percent.
// `needs` keeps an upgrade locked until the named one has a level. `once` makes it a
// single purchase, `planet` offers it on that planet only, `away` on all but BASE_PLANET.
export const UPGRADES = [
  {
    id: 'strength', name: 'Click Strength', base: 15, growth: 1.3, start: 1, adds: 'click',
    effect: (v, g) => `${coins(v * g.steady('value'))} per click`,
  },
  {
    id: 'hold', name: 'Hold to mine', base: 250, growth: 1.7, first: 0.5, step: 0.25, cap: 5, adds: 'holdRate',
    effect: (v) => `${v} clicks a second held`,
  },
  {
    id: 'auto', name: 'Auto Miner', base: 100, growth: 1.32, adds: 'auto',
    effect: (v, g) => `${coins(withHeavy(v * g.steady('autoOre', 'value'), g))} per second`,
  },
  {
    id: 'autoPower', name: 'Miner Power', base: 400, growth: 1.35, start: 1, adds: 'autoOre', needs: 'auto',
    effect: (v, g) => `${coins(withHeavy(v * g.steady('value'), g))} per miner`,
  },
  {
    // Mines this percent of what the auto miners do, on top of them.
    id: 'heavyMiner', name: 'Heavy Auto Miner', base: 50000, growth: 1.4, first: 200, step: 25, boosts: 'auto', needs: 'auto',
    effect: (v) => `${fmt(v)}% of auto miners`,
  },
  {
    id: 'value', name: 'Ore value', base: 750, growth: 2.2, adds: 'value',
    // The base ore's price in coins; any other ore's compared with one of the ore it is priced in (100%).
    effect: (v, { planet }) => {
      const n = planet.value + v;
      return planet.pricedIn ? `${n * 100}% of ${PLANETS[planet.pricedIn].ore}` : `${coins(n)} per ${planet.ore}`;
    },
  },
  {
    id: 'critChance', name: 'Crit chance', base: 50, growth: 1.068, start: 1, step: 0.25, cap: 75, adds: 'critChance',
    effect: (v) => `${v}% chance to crit`,
  },
  {
    id: 'critBonus', name: 'Crit bonus', base: 500, growth: 1.25, start: 50, step: 10, adds: 'critBonus',
    effect: (v) => `+${fmt(v)}% on a crit`,
  },
  {
    id: 'launcher', name: 'Space launcher', base: 1e5, once: true, planet: 'dirt', onMap: true,
    effect: () => 'Unlocks the space map',
  },
  {
    id: 'satellite', name: 'Satellite', base: 1e6, growth: 1000, planet: 'dirt', needs: 'launcher', onMap: true,
    // One level per planet there is to discover.
    get cap() { return discoveredBy('satellite').length; },
    sentence: true,
    effect(v) { return v < this.cap ? 'Discovers a new planet' : `${v} ${v === 1 ? 'planet' : 'planets'} discovered`; },
  },
  {
    id: 'terminal', name: 'Spaceship terminal', base: 1e6, once: true, away: true, onMap: true,
    effect: (v, g) => `Shares coins with ${g.base.planet.name}`,
  },
];

// Unlocked once for `cost`, then used by hand. While active, raises the stat `boosts`
// by the percent of its `upgrade`, or by a fixed `boost`. `duration` and `cooldown` are seconds.
// `needs` blocks unlocking and use until the named upgrade has a level.
// From the weakest to the strongest: a stronger one takes longer to recharge.
export const POWERUPS = [
  {
    id: 'superPower', name: 'Super Power', cost: 500, boosts: 'click',
    duration: 15, cooldown: 60,
    effect: (boost, seconds) => `+${boost}% per click for ${seconds}s`,
    upgrade: { id: 'boost', name: 'Click boost', base: 250, growth: 1.2, start: 100, step: 20, effect: (v) => `+${v}% per click` },
  },
  {
    id: 'bullseye', name: 'Bullseye', cost: 500, boosts: 'clickCrit', boost: 100,
    duration: 15, cooldown: 60,
    effect: (_, seconds) => `Every click crits for ${seconds}s`,
  },
  {
    id: 'superStrike', name: 'Super Strike', cost: 5000, boosts: 'critBonus',
    duration: 20, cooldown: 300,
    effect: (boost, seconds) => `+${boost}% crit bonus for ${seconds}s`,
    upgrade: { id: 'boost', name: 'Crit bonus boost', base: 1000, growth: 1.25, start: 400, step: 50, effect: (v) => `+${v}% crit bonus` },
  },
  {
    id: 'superEnergy', name: 'Super Energy', cost: 500, boosts: 'auto', needs: 'auto',
    duration: 20, cooldown: 300,
    effect: (boost, seconds) => `+${boost}% auto mining for ${seconds}s`,
    upgrade: { id: 'boost', name: 'Auto boost', base: 250, growth: 1.2, start: 400, step: 50, effect: (v) => `+${v}% auto mining` },
  },
  {
    // Raises the price on the planet where it is used, not of the ores priced in that one's.
    id: 'superTrade', name: 'Super Trade', cost: 25000, boosts: 'value',
    duration: 30, cooldown: 600,
    effect: (boost, seconds) => `+${boost}% ore worth for ${seconds}s`,
    upgrade: { id: 'boost', name: 'Worth boost', base: 5000, growth: 1.3, start: 900, step: 100, effect: (v) => `+${v}% ore worth` },
  },
];
