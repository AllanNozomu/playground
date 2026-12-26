// Levels, values and prices of a list of entries with levels (see entries.js):
// the planet's upgrades, or the upgrade of one power-up. Runs in Node.
export const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export class Shop {
  // `game` holds the coins; nothing can be bought while `isOpen` returns false.
  constructor(game, entries, saved, isOpen = () => true) {
    this.game = game;
    this.entries = entries;
    this.isOpen = isOpen;
    this.levels = {};
    for (const u of entries) this.levels[u.id] = count(saved?.[u.id]);
  }

  value(u, level = this.levels[u.id]) {
    const { start = 0, step = 1, first, times, cap = Infinity } = u;
    const value = first === undefined ? start + step * level
      : !level ? start
      : times ? first * times ** (level - 1) : first + step * (level - 1);
    return Math.min(cap, value);
  }

  cost(u, level = this.levels[u.id]) {
    return this.game.price(u.once ? this.game.planet.prices?.[u.id] ?? u.base : Math.ceil(u.base * u.growth ** level));
  }
  unlocked(u) { return this.isOpen() && u.id in this.levels && (!u.needs || this.levels[u.needs] > 0); }
  maxed(u, level = this.levels[u.id]) {
    return u.once ? level > 0 : u.cap !== undefined && this.value(u, level) === u.cap;
  }
  canBuy(u) { return this.unlocked(u) && !this.maxed(u) && this.game.coins >= this.cost(u); }

  buy(u) {
    if (!this.canBuy(u)) return false;
    this.game.coins -= this.cost(u);
    this.levels[u.id]++;
    return true;
  }

  // How many levels the coins pay for now, up to the cap, and what they cost together.
  // 0 for a single purchase. Subtracts price by price, as buying them one at a time does.
  bulk(u) {
    let count = 0, total = 0;
    if (!u.once && this.unlocked(u)) {
      let left = this.game.coins, level = this.levels[u.id];
      while (!this.maxed(u, level)) {
        const price = this.cost(u, level++);
        if (!(left >= price && price < Infinity)) break;
        left -= price;
        total += price;
        count++;
      }
    }
    return { count, total };
  }

  // Buys all of those, each through `buy` (`Game.buy` for upgrades); returns how many.
  buyMax(u, buy = () => this.buy(u)) {
    const { count } = this.bulk(u);
    let n = 0;
    while (n < count && buy()) n++;
    return n;
  }
}
