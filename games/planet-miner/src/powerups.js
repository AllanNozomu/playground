// Power-up state and rules, for every entry of POWERUPS. No DOM, runs in Node.
// A used power-up is active for its duration, then cools down, then is ready.
import { POWERUPS, UPGRADES } from './entries.js';
import { Shop } from './shop.js';

const clamp = (n, max) => (Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0);

export class PowerUps {
  // `game` holds the coins; `now` returns milliseconds since 1970, so time also
  // passes while the page is closed.
  constructor(game, saved, now = Date.now) {
    this.game = game;
    this.now = now;
    this.state = {}; // saved as it is
    this.shops = {}; // the upgrade of each power-up, if it has one
    for (const p of POWERUPS) {
      const old = saved?.items?.[p.id];
      const shop = this.shops[p.id] = new Shop(game, p.upgrade ? [p.upgrade] : [], old?.levels, () => this.state[p.id].unlocked);
      const s = this.state[p.id] = { unlocked: old?.unlocked === true, levels: shop.levels, active: 0, cooldown: 0 };
      // Seconds left of each phase. The clamp means a bad save can't lock it.
      s.active = clamp(old?.active, this.duration(p));
      s.cooldown = clamp(old?.cooldown, p.cooldown);
    }
    this.last = Number.isFinite(saved?.at) ? saved.at : now();
    this.advance();
  }

  // Counts the timers down to the present. A clock moved backwards counts as no time.
  advance() {
    const now = this.now();
    const seconds = Math.max(0, now - this.last) / 1000;
    this.last = now;
    for (const s of Object.values(this.state)) {
      const active = Math.min(s.active, seconds);
      s.active -= active;
      s.cooldown = Math.max(0, s.cooldown - (seconds - active));
    }
  }

  // Seconds active. Planet upgrades that add to 'duration' lengthen every power-up.
  duration(p) { return p.duration + this.game.sum('adds', 'duration'); }

  // Percent that a power-up adds to its stat while active: its upgrade's value or a fixed `boost`.
  percent(p) { return p.upgrade ? this.shops[p.id].value(p.upgrade) : p.boost; }

  // { name: 'locked' | 'ready' | 'active' | 'cooldown', left, total } in seconds.
  phase(p) {
    this.advance();
    const s = this.state[p.id];
    if (!s.unlocked) return { name: 'locked', left: 0, total: 0 };
    if (s.active > 0) return { name: 'active', left: s.active, total: this.duration(p) };
    if (s.cooldown > 0) return { name: 'cooldown', left: s.cooldown, total: p.cooldown };
    return { name: 'ready', left: 0, total: 0 };
  }

  // Extra percent that the active power-ups add to a stat (`boosts` in entries.js).
  boost(stat) {
    let percent = 0;
    for (const p of POWERUPS) {
      if (p.boosts === stat && this.phase(p).name === 'active') percent += this.percent(p);
    }
    return percent;
  }

  // The upgrade named by `needs` while it has no level yet, else undefined.
  missing(p) {
    return UPGRADES.find((u) => u.id === p.needs && !this.game.levels[u.id]);
  }

  activate(p) {
    if (this.missing(p) || this.phase(p).name !== 'ready') return false;
    const s = this.state[p.id];
    s.active = this.duration(p);
    s.cooldown = p.cooldown; // starts counting when `active` runs out
    return true;
  }

  // The price of unlocking it.
  cost(p) { return this.game.price(p.cost); }
  canUnlock(p) { return !this.state[p.id].unlocked && !this.missing(p) && this.game.coins >= this.cost(p); }
  unlock(p) {
    if (!this.canUnlock(p)) return false;
    this.game.coins -= this.cost(p);
    this.state[p.id].unlocked = true;
    return true;
  }

  toSave() {
    this.advance();
    return { at: this.last, items: this.state };
  }
}
