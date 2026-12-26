// What every planet earned in the last minute, second by second and by source, and its peak. No DOM, so it runs in Node.
import { SOURCES } from './game.js';

export const SECONDS = 60; // shown in the graph
export const SMOOTH = 5; // a rate is the average of this many seconds, as auto-clicks pay in steps
const SIZE = SECONDS + SMOOTH - 1;

export class Stats {
  // Times are in milliseconds, of any clock that runs evenly.
  constructor(world, now) {
    this.world = world;
    this.until = now; // end of the latest full second
    this.sampled = now;
    this.next = 0; // place of the next second in the ring buffers
    this.count = 0; // full seconds since the start, at most SIZE
    this.planets = {};
    this.tracks = []; // every count that is sampled: a planet's coins, and those of each source
    for (const [id, game] of Object.entries(world.games)) {
      // NaN: not discovered yet. `part` holds the coins of the second that isn't full yet.
      const track = (read) => {
        const t = { id, read, seen: read(), part: 0, ring: new Float64Array(SIZE).fill(NaN) };
        this.tracks.push(t);
        return t;
      };
      const sources = {};
      this.planets[id] = Object.assign(track(() => game.mined), { game, sources });
      for (const s of SOURCES) sources[s.id] = track(() => game.sources[s.id]);
    }
  }

  // Call it often. Once a second it stores what was mined and returns true. After a gap the
  // coins are spread evenly over it.
  sample(now) {
    const full = Math.floor((now - this.until) / 1000);
    if (!(full >= 1)) return false;
    const until = this.until + full * 1000;
    const stored = Math.min(full, SIZE);
    for (const p of this.tracks) {
      const mined = p.read();
      const rate = (mined - p.seen) / (now - this.sampled); // per millisecond
      const known = !this.world.missing(p.id);
      const first = p.part + rate * (this.until + 1000 - this.sampled);
      for (let i = 0; i < stored; i++) {
        const coins = i === 0 && stored === full ? first : rate * 1000;
        p.ring[(this.next + i) % SIZE] = known ? coins : NaN;
      }
      p.part = rate * (now - until);
      p.seen = mined;
    }
    this.next = (this.next + stored) % SIZE;
    this.count = Math.min(SIZE, this.count + stored);
    this.until = until;
    this.sampled = now;
    for (let age = 0; age < Math.min(stored, SECONDS); age++) this.raisePeaks(age);
    return true;
  }

  // Peaks are the highest rates ever; the game saves them. The world's is of all planets together.
  raisePeaks(age) {
    let sum = 0;
    for (const [id, { game }] of Object.entries(this.planets)) {
      const rate = this.rate(id, age) || 0;
      game.peak = Math.max(game.peak, rate);
      sum += rate;
    }
    this.world.peak = Math.max(this.world.peak, sum);
  }

  // How many of the graph's seconds are known.
  get filled() { return Math.min(SECONDS, this.count); }

  // Coins mined in the full second that ended `age` seconds ago, or those of one source; NaN when unknown.
  at(id, age, source) {
    const { ring } = source ? this.planets[id].sources[source] : this.planets[id];
    return age < this.count ? ring[(this.next - 1 - age + SIZE) % SIZE] : NaN;
  }

  // Coins per second `age` seconds ago, averaged over the known ones of the SMOOTH seconds up to then.
  rate(id, age = 0) {
    if (Number.isNaN(this.at(id, age))) return NaN;
    let sum = 0, n = 0;
    for (let i = age; i < age + SMOOTH; i++) {
      const coins = this.at(id, i);
      if (!Number.isNaN(coins)) { sum += coins; n++; }
    }
    return sum / n;
  }

  // Coins mined in the last minute, all or those of one source.
  minute(id, source) {
    let sum = 0;
    for (let age = 0; age < SECONDS; age++) sum += this.at(id, age, source) || 0;
    return sum;
  }
}

// Whole percents of the sum of `amounts` that add up to 100: rounded down, then the largest
// remainders get what is left. All 0 when there is nothing to share.
export function percents(amounts) {
  const sum = amounts.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return amounts.map(() => 0);
  const exact = amounts.map((a) => (a / sum) * 100);
  const whole = exact.map(Math.floor);
  const order = exact.map((_, i) => i).sort((a, b) => (exact[b] - whole[b]) - (exact[a] - whole[a]));
  const left = 100 - whole.reduce((a, b) => a + b, 0);
  for (let i = 0; i < left; i++) whole[order[i]]++;
  return whole;
}

// The graph's vertical axis for `peaks`, the highest rate of each line: `ticks`, `y(rate)` from
// 0 (bottom) to 1 (top), and `times`: how many times more each tick is than the one below it.
// One line gets an even axis (`times` 0). Several can differ by thousands, so they get a
// logarithmic one, which runs evenly to 0 below its first tick.
export function axis(peaks) {
  const max = Math.max(0, ...peaks);
  if (peaks.length < 2) {
    const rough = Math.max(max, 4) / 4;
    const ten = 10 ** Math.floor(Math.log10(rough));
    const step = ten * [1, 2, 5, 10].find((n) => n * ten >= rough * 0.999);
    const ticks = [0, 1, 2, 3, 4].map((i) => i * step).filter((t, i, all) => i === 0 || all[i - 1] < max || i < 3);
    const top = ticks.at(-1);
    return { ticks, times: 0, y: (v) => v / top };
  }
  const decade = (v) => Math.floor(Math.log10(v) + 1e-9);
  const low = Math.max(0, decade(Math.min(...peaks.filter((p) => p > 0), Math.max(max, 1))));
  const high = Math.log10(Math.max(max, 1));
  const step = Math.max(1, Math.ceil((high - low) / 4 - 1e-9));
  const ticks = [0];
  for (let e = low; e === low || ticks.at(-1) < max; e += step) ticks.push(10 ** e);
  const log = (v) => Math.log10(1 + (9 * v) / 10 ** low);
  const top = log(ticks.at(-1));
  return { ticks, times: 10 ** step, y: (v) => log(v) / top };
}
