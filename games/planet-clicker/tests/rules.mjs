// The rules of the game, without a browser: `node tests/rules.mjs`. Takes about a second.
// Numbers come from the entries where possible, so a new price or percentage needs no change here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS } from '../src/config.js';
import { UPGRADES, POWERUPS } from '../src/entries.js';
import { icon } from '../src/icons.js';
import { World } from '../src/world.js';
import { Stats } from '../src/stats.js';
import { Hold } from '../src/hold.js';

const IDS = Object.keys(PLANETS);
const NEVER = () => 0.999999, ALWAYS = () => 0;
const near = (a, b, what = '') => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${what}: ${a}, expected ${b}`);
const entry = (id) => UPGRADES.find((u) => u.id === id);
const owned = (test) => Object.fromEntries(UPGRADES.filter(test).map((u) => [u.id, 1]));
const total = (test) => UPGRADES.filter(test).reduce((n, u) => n + u.step, 0);
const all = (levels, coins = 0) => Object.fromEntries(IDS.map((id) => [id, { coins, levels }]));

// A world by levels: `dirt` for dirt, `rest` for every other planet. The clock is `time.ms`.
function make({ dirt = {}, rest = {}, coins = 0, random = NEVER, on = 'dirt' } = {}) {
  const time = { ms: 1e12 };
  const planets = { ...all(rest, coins), dirt: { coins, levels: { launcher: 1, satellite: IDS.length - 1, ...dirt } } };
  const world = new World({ planet: on, planets }, random, () => time.ms);
  return { world, time, games: world.games, game: world.game };
}
function use(game, ...ids) {
  for (const id of ids) {
    const p = POWERUPS.find((x) => x.id === id);
    game.powerups.state[id].unlocked = true;
    assert.ok(game.powerups.activate(p), `${id} starts`);
  }
}

test('each ore is worth 2 of the one before', () => {
  const { games } = make();
  IDS.forEach((id, i) => assert.equal(games[id].coinsPerClick, 2 ** i, id));
  assert.equal(make({ dirt: { value: 1 } }).games.diamond.coinsPerClick, 2 * games.diamond.coinsPerClick);
});

test('every entry has an icon', () => {
  for (const { id } of [...UPGRADES, ...POWERUPS]) assert.notEqual(icon(id), icon('no such id'), id);
});

test('satellites discover the planets one by one, and keys travel among them', () => {
  for (let n = 0; n < IDS.length; n++) {
    const { world } = make({ dirt: { satellite: n } });
    assert.deepEqual(IDS.filter((id) => !world.missing(id)), IDS.slice(0, n + 1));
    assert.equal(world.neighbor(-1), IDS[n]);
  }
  assert.equal(make({ dirt: { launcher: 0 } }).world.neighbor(1), undefined);
});

test('auto miners, heavy miners and Super Energy multiply', () => {
  const rate = (levels) => make({ dirt: levels }).game.coinsPerSecond;
  assert.equal(rate({ auto: 4, autoPower: 2 }), 12);
  near(rate({ auto: 4, heavyMiner: 1 }), 12);
  near(rate({ auto: 4, heavyMiner: 2 }), 13);
  const { game } = make({ dirt: { auto: 4, heavyMiner: 1 } });
  use(game, 'superEnergy');
  near(game.coinsPerSecond, 60);
});

test('power-ups: active, cooldown, ready', () => {
  for (const p of POWERUPS) {
    const { game, time } = make({ dirt: { auto: 1 } });
    use(game, p.id);
    time.ms += (p.duration - 1) * 1000;
    assert.equal(game.powerups.phase(p).name, 'active');
    time.ms += 2000;
    assert.equal(game.powerups.phase(p).name, 'cooldown');
    assert.ok(!game.powerups.activate(p));
    time.ms += p.cooldown * 1000;
    assert.equal(game.powerups.phase(p).name, 'ready');
  }
});

test('Super Trade acts on its own planet only', () => {
  const { games } = make();
  const before = games.diamond.coinsPerClick;
  use(games.gold, 'superTrade');
  assert.equal(games.diamond.coinsPerClick, before);
  use(games.diamond, 'superTrade');
  near(games.diamond.coinsPerClick, 10 * before);
});

test('Bullseye: every click crits, auto mining does not', () => {
  const { game } = make({ dirt: { auto: 1 } });
  assert.equal(game.click().crit, false);
  use(game, 'bullseye');
  const { crit, earned } = game.click();
  assert.ok(crit);
  near(earned, 1.5);
  game.tick(1);
  assert.equal(game.autoCrit, false);
});

test('projects count once on every planet', () => {
  const isClick = (u) => u.everywhere && u.boosts === 'click', isIncome = (u) => u.everywhere && u.boosts === 'income';
  const clicks = 1 + total(isClick) / 100, income = 1 + total(isIncome) / 100;
  const plain = make({ rest: { auto: 3 } }).games, boosted = make({ dirt: { ...owned(isClick), ...owned(isIncome) }, rest: { auto: 3 } }).games;
  for (const id of IDS) near(boosted[id].coinsPerClick, plain[id].coinsPerClick * clicks * income, id);
  for (const id of IDS.slice(1)) near(boosted[id].coinsPerSecond, plain[id].coinsPerSecond * income, id);
  assert.equal(boosted.diamond.steady('value'), plain.diamond.steady('value'));
});

test('discounts add up, on every planet and for power-ups', () => {
  const isDiscount = (u) => u.adds === 'discount', percent = total(isDiscount);
  assert.ok(percent < 100);
  const { games } = make({ dirt: owned(isDiscount) });
  for (const id of IDS) assert.equal(games[id].price(1000), 10 * (100 - percent));
  assert.equal(games.sand.powerups.cost(POWERUPS[0]), Math.ceil((POWERUPS[0].cost * (100 - percent)) / 100));
});

test('buying all levels at once costs the same as one by one', () => {
  for (const id of ['strength', 'auto', 'value', 'critChance']) {
    const a = make({ coins: 1e5, dirt: { books: 1 } }).game, b = make({ coins: 1e5, dirt: { books: 1 } }).game;
    a.buyMax(entry(id));
    while (b.buy(entry(id)));
    assert.equal(a.levels[id], b.levels[id]);
    near(a.coins, b.coins, id);
    assert.ok(a.coins >= 0);
  }
});

test('piracy is flat, on dirt only, and runs while away', () => {
  [0, 1, 1e3, 1e6, 1e9].forEach((rate, level) => assert.equal(make({ dirt: { piracy: level } }).game.coinsPerSecond, rate));
  const { world, game, games } = make({ dirt: { piracy: 3, value: 5 }, rest: { terminal: 1 }, on: 'gold', random: ALWAYS });
  assert.equal(world.current, 'gold');
  world.tick(10);
  near(game.coins, 1e7, 'shared coins');
  assert.ok(!games.gold.shop.entries.includes(entry('piracy')));
  assert.ok(Number.isFinite(make({ dirt: { piracy: 1e4 } }).game.coinsPerSecond));
});

test('a terminal joins the coins with dirt', () => {
  const { games } = make({ coins: 5e6 });
  games.sand.buy(entry('terminal'));
  assert.equal(games.sand.wallet, games.dirt.wallet);
  near(games.dirt.coins, 5e6 + 5e6 - 1e6);
});

test('statistics: sources add up to the last minute, crits included, and peaks never fall', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { world } = make({ dirt: { auto: 5, heavyMiner: 1, piracy: 1, critChance: 100 }, rest: { auto: 2 }, random });
  const stats = new Stats(world, 0);
  let peak = 0;
  for (let i = 1; i <= 900; i++) {
    world.tick(0.1);
    if (i % 4 === 0 && i < 500) world.game.click(i % 8 === 0);
    stats.sample(i * 100);
    assert.ok(world.peak >= peak);
    peak = world.peak;
  }
  for (const id of IDS) {
    const sources = world.games[id].sources;
    near(Object.keys(sources).reduce((n, s) => n + stats.minute(id, s), 0), stats.minute(id), id);
    near(Object.values(sources).reduce((n, x) => n + x, 0), world.games[id].mined, `${id} mined`);
  }
  assert.ok(stats.minute('dirt', 'held') > 0 && stats.minute('dirt', 'heavy') > stats.minute('dirt', 'auto'));
});

test('holding clicks at the full rate, also in a slow browser, but not after a stall', () => {
  const max = entry('hold').cap;
  for (const rate of [1, 7, max]) for (const step of [10, 17, 33, 100]) {
    const hold = new Hold(() => rate);
    hold.press(0);
    let clicks = 0, now = 0;
    while (now < 10000) clicks += hold.step(now += step);
    assert.ok(Math.abs(clicks - (rate * now) / 1000) <= 1, `${rate}/s in steps of ${step} ms: ${clicks}`);
  }
  const hold = new Hold(() => max);
  hold.press(0);
  assert.equal(hold.step(60000), max / 4);
  hold.stop();
  assert.equal(hold.step(61000), 0);
});

test('cards in ore: what is dug up, whatever it is worth', () => {
  const { game } = make({ dirt: { strength: 2, auto: 4, autoPower: 1, heavyMiner: 1, value: 3, pickaxe: 1, bank: 1 }, on: 'dirt' });
  const n = (id) => parseFloat(entry(id).ore(game.shop.value(entry(id)), game));
  use(game, 'superTrade');
  near(n('strength') * 4 * (1 + entry('bank').step / 100), game.steady('click', 'value', 'income'));
  near(n('strength'), game.steady('click'));
  assert.equal(n('auto'), 24);
  assert.equal(n('autoPower'), 6);
  assert.equal(entry('auto').ore(4, make({ rest: { auto: 4 }, on: 'grass' }).game), '4 grass per second');
});

test('saves: a round trip, old ones and broken ones', () => {
  const { world } = make({ dirt: { auto: 3, books: 1 }, coins: 50, on: 'ice' });
  use(world.game, 'superPower');
  world.showOre = true;
  const again = new World(JSON.parse(JSON.stringify(world.toSave())), NEVER, () => 1e12);
  assert.equal(again.current, 'ice');
  assert.deepEqual(again.toSave(), world.toSave());
  const old = new World({ coins: 7, levels: { auto: 2 } }, NEVER).game;
  assert.deepEqual([old.coins, old.coinsPerSecond], [7, 2]);
  for (const bad of [null, {}, { planet: 'moon' }, { peak: 'x', planets: { dirt: { coins: 'x', levels: null, peak: -1 } } }]) {
    const w = new World(bad ?? undefined, NEVER);
    assert.deepEqual([w.current, w.game.coins, w.peak], ['dirt', 0, 0]);
  }
});
