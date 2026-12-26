// Every planet with its own `Game`, and which one the player is on. Runs in Node.
// Each planet has its own levels and power-ups, and its own coins until its spaceship terminal
// is bought. An ore's price reaches every planet priced in it, directly or through others.
import { PLANETS, BASE_PLANET, discoveredBy } from './config.js';
import { UPGRADES } from './entries.js';
import { Game, savedPeak } from './game.js';

export class World {
  constructor(saved = {}, random = Math.random, now = Date.now) {
    const old = saved?.planets ?? { dirt: saved }; // saves from before the second planet
    this.games = {};
    const base = new Game(old[BASE_PLANET], random, now, BASE_PLANET);
    // In the order of PLANETS, where each planet comes after the one it is priced in.
    for (const [id, { pricedIn }] of Object.entries(PLANETS)) {
      this.games[id] = id === BASE_PLANET ? base : new Game(old[id], random, now, id, base, this.games[pricedIn]);
    }
    this.peak = savedPeak(saved); // of all planets together
    this.showOre = saved?.showOre === true; // the upgrades say what they dig up instead of what it pays
    this.current = 'dirt';
    this.travel(saved?.planet);
  }

  // The game of the planet the player is on.
  get game() { return this.games[this.current]; }

  // Whether the upgrade `id` was bought on any planet.
  owns(id) { return Object.values(this.games).some((g) => g.levels[id] > 0); }

  // What still has to be bought to discover a planet, else undefined. Its `name` says the
  // level too, past the first one.
  missing(id) {
    const { needs } = PLANETS[id];
    if (!needs) return undefined;
    const level = discoveredBy(needs).indexOf(id) + 1;
    if (Object.values(this.games).some((g) => g.levels[needs] >= level)) return undefined;
    const { name } = UPGRADES.find((u) => u.id === needs);
    return { id: needs, level, name: level > 1 ? `${name} Lv ${level}` : name };
  }

  // Whether the planet `id` has its coins in common with another one.
  shares(id) {
    const g = this.games[id];
    return Object.values(this.games).some((other) => other !== g && other.wallet === g.wallet);
  }

  // The planet `step` places on (-1: back) among those the space map can travel to now, wrapping
  // around; undefined without the space map.
  neighbor(step) {
    if (!this.owns('launcher')) return undefined;
    const ids = Object.keys(this.games).filter((id) => !this.missing(id));
    return ids[(ids.indexOf(this.current) + step + ids.length) % ids.length];
  }

  // Returns false for unknown and undiscovered planets, and for the current one.
  travel(id) {
    if (!Object.hasOwn(this.games, id) || id === this.current || this.missing(id)) return false;
    this.current = id;
    return true;
  }

  // Auto-clicks mine on every planet; returns how many happened on the current one.
  tick(seconds) {
    let clicks = 0;
    for (const g of Object.values(this.games)) {
      const n = g.tick(seconds);
      if (g === this.game) clicks = n;
    }
    return clicks;
  }

  toSave() {
    const planets = {};
    for (const [id, g] of Object.entries(this.games)) planets[id] = g.toSave();
    return { planet: this.current, peak: this.peak, showOre: this.showOre, planets };
  }
}
