// State and rules of one planet (all planets: world.js). No DOM and no three.js, so it also runs in Node.
import { PLANETS, CRIT } from './config.js';
import { UPGRADES } from './entries.js';
import { Shop } from './shop.js';
import { PowerUps } from './powerups.js';

// The game keeps hundredths of a coin.
const round = (coins) => Math.round(coins * 100) / 100;

export class Game {
  // `base` is the game of BASE_PLANET, whose wallet a spaceship terminal shares, and `ref` the
  // game of the planet `pricedIn`, whose ore price this one's is counted in; both are left out
  // on the base planet.
  constructor(saved = {}, random = Math.random, now = Date.now, planet = 'dirt', base, ref = base) {
    this.base = base;
    this.ref = ref;
    this.random = random;
    this.planet = PLANETS[planet];
    this.shop = new Shop(this, UPGRADES.filter((u) => (u.away ? base : !u.planet || u.planet === planet)), saved?.levels);
    this.levels = this.shop.levels;
    const coins = saved?.coins;
    this.wallet = this.linked ? base.wallet : { coins: Number.isFinite(coins) && coins > 0 ? coins : 0 };
    this.powerups = new PowerUps(this, saved?.powerups, now);
    this.mined = 0; // coins mined since the page opened, for the statistics; not saved
    this.pending = 0; // fraction of the next auto-click
    this.autoCrit = false; // whether the last tick had an auto crit
    this.autoTime = 0; // fraction of the second that gets the next auto crit roll
  }

  // The balance is only ever in the wallet, which linked planets have in common.
  get coins() { return this.wallet.coins; }
  set coins(n) { this.wallet.coins = n; }

  // Whether this planet's spaceship terminal was bought.
  get linked() { return this.levels.terminal > 0; }

  // The summed value of the upgrades that have `kind` ('adds' or 'boosts') set to `stat`.
  sum(kind, stat) {
    let n = 0;
    for (const u of this.shop.entries) if (u[kind] === stat) n += this.shop.value(u);
    return n;
  }

  // A stat, or the product of several, with every upgrade and active power-up.
  // With 'value' among them, the result is in coins. The ore this one is priced in counts
  // without power-ups, so one that boosts 'value' (Super Trade) acts on its own planet only.
  stat(...names) {
    const n = this.total(names, (s) => this.powerups.boost(s));
    return this.ref && names.includes('value') ? n * this.ref.steady('value') : n;
  }

  // The same without power-ups, for the texts on cards.
  steady(...names) {
    const n = this.total(names, () => 0);
    return this.ref && names.includes('value') ? n * this.ref.steady('value') : n;
  }

  // What one of this planet's ore is worth: in the ore it is priced in, or in coins on the base planet.
  get oreWorth() { return this.total(['value'], (s) => this.powerups.boost(s)); }

  total(names, extra) {
    let n = 1;
    for (const s of names) n *= this.sum('adds', s) + (s === 'value' ? this.planet.value : 0);
    for (const s of names) {
      // Upgrades and power-ups multiply: +200% and +400% make 15 times.
      for (const percent of [this.sum('boosts', s), extra(s)]) if (percent) n = (n * (100 + percent)) / 100;
    }
    return n;
  }

  // Without crits.
  get coinsPerClick() { return this.stat('click', 'value'); }
  get coinsPerSecond() { return this.stat('auto', 'autoOre', 'value'); }
  get critChance() { return Math.min(1, this.stat('critChance') / 100); }

  // `extra` is added to the chance; `random` stays below 1, so a chance of 1 always crits.
  rollCrit(extra = 0) { return this.random() < this.critChance + extra; }

  // Rounded to hundredths, so crit fractions don't add up to 14.999999.
  earn(coins) { this.coins = round(this.coins + coins); }

  // Adds mined coins. Everything else that adds coins calls `earn`.
  mine(coins) {
    this.earn(coins);
    this.mined += coins;
  }

  // Mines by hand; returns the coins earned and whether it was a crit.
  click() {
    // 'clickCrit' (Bullseye): percent points of crit chance for clicks only, not for auto mining.
    const crit = this.rollCrit(this.powerups.boost('clickCrit') / 100);
    const percent = 100 + (crit ? this.stat('critBonus') : 0);
    const earned = (this.coinsPerClick * percent) / 100;
    this.mine(earned);
    return { earned, crit };
  }

  // Runs auto-clicks for `seconds`; returns how many happened.
  tick(seconds) {
    this.pending += seconds * this.stat('auto');
    const clicks = Math.floor(this.pending);
    this.pending -= clicks;
    this.mine(clicks * this.stat('autoOre', 'value'));
    if (this.stat('auto')) this.tickCrits(seconds);
    return clicks;
  }

  // One roll per whole second of auto mining; a crit adds the bonus on that second.
  tickCrits(seconds) {
    this.autoTime += seconds;
    const whole = Math.floor(this.autoTime);
    this.autoTime -= whole;
    let crits = 0;
    if (whole > CRIT.maxRolls) crits = whole * this.critChance;
    else for (let i = 0; i < whole; i++) if (this.rollCrit()) crits++;
    this.autoCrit = crits > 0;
    this.mine(crits * this.coinsPerSecond * (this.stat('critBonus') / 100));
  }

  buy(u) {
    if (!this.shop.buy(u)) return false;
    if (this.linked && this.wallet !== this.base.wallet) {
      this.base.earn(this.coins);
      this.wallet = this.base.wallet;
    }
    return true;
  }

  // Buys every level the coins pay for; returns how many.
  buyMax(u) { return this.shop.buyMax(u, () => this.buy(u)); }

  // A shared balance is saved once, with the base planet.
  toSave() { return { coins: this.linked ? 0 : this.coins, levels: this.levels, powerups: this.powerups.toSave() }; }
}
