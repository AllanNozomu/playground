import { World } from './world.js';
import { PlanetView, PLANET_FILL } from './planet.js';
import { UI } from './ui.js';
import { PowerUpsUI } from './powerups-ui.js';
import { createMenu } from './menu.js';
import { SpaceMap } from './space-map.js';
import { Catalogue } from './catalogue.js';
import { Projects } from './projects.js';
import { StatsUI } from './stats-ui.js';
import { listenClicks } from './hold.js';
import { installCheat } from './cheat.js';

const SAVE_KEY = 'planet-miner'; // the game's old name, kept so existing saves still load
const TICK_MS = 100;
const SAVE_MS = 5000;

function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
}
let resetting = false; // once set, the old state must not be written back
function save() {
  if (resetting) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(world.toSave())); } catch { /* storage blocked: play unsaved */ }
}

const world = new World(load());
const mine = document.getElementById('mine');
document.documentElement.style.setProperty('--planet-fill', PLANET_FILL);
const view = new PlanetView(document.getElementById('scene'), world.game.planet);
// Buys an upgrade, or all levels there is money for, from the panel or the Projects dialog.
function buy(u, max) {
  if (!(max ? world.game.buyMax(u) : world.game.buy(u))) return;
  view.setLevels(world.game.levels);
  ui.update();
  powerupsUI.update();
  projects.update();
  map.update();
  save();
}
const ui = new UI(buy, world, save);
const powerupsUI = new PowerUpsUI(() => { ui.update(); save(); });
const map = new SpaceMap(world, () => { view.setPlanet(world.game.planet); show(); save(); });

const catalogue = new Catalogue(world);
const projects = new Projects(world, buy);
const stats = new StatsUI(world, performance.now());
installCheat(world, () => { ui.update(); map.update(); save(); }); // dev cheat: see cheat.js

// Fills the page with the planet the player is on.
function show() {
  view.setLevels(world.game.levels);
  ui.show(world.game);
  powerupsUI.show(world.game);
}

const chunks = () => Math.min(12, 4 + world.game.levels.strength);
listenClicks(mine, () => world.game.stat('holdRate'), (x, y) => {
  const { earned, crit } = world.game.click();
  view.hit(x, y, chunks(), crit);
  ui.float(earned, crit, x, y);
  ui.hideHint();
  ui.update();
}, (x, y, clicks) => {
  // Every held click shows, up to 60 a second, so each one is light: few chunks, no shake, only the coins updated.
  // In a slow browser several are due at once: they share a number.
  let sum = 0, crits = 0;
  for (let i = 0; i < clicks; i++) {
    const { earned, crit } = world.game.click(true);
    sum += earned;
    crits += crit;
  }
  view.hit(x, y, Math.max(1, Math.round((chunks() * 5) / world.game.stat('holdRate'))), crits > 0, true);
  ui.float(sum, crits > 0, x, y, true);
  ui.hideHint();
  ui.updateCoins();
});
// Holding Enter must not auto-click.
mine.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); });

// Uses elapsed time, so a slowed-down background tab still earns the full amount.
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  if (world.tick((now - last) / 1000) > 0 && !document.hidden) view.autoHit();
  view.miners.setBoost(world.game.powerups.boost('auto'));
  if (world.game.autoCrit && !document.hidden) view.effects.autoSpark();
  last = now;
  ui.update();
  powerupsUI.update();
  map.update();
  catalogue.update();
  projects.update();
  stats.update(now);
}, TICK_MS);

setInterval(save, SAVE_MS);
addEventListener('pagehide', save);

function reload() { resetting = true; location.reload(); }
createMenu(() => {
  resetting = true;
  try { localStorage.removeItem(SAVE_KEY); } catch { /* storage blocked: nothing saved */ }
  reload();
});
// A reset in another tab: start over here too, instead of saving the old game again.
addEventListener('storage', (e) => { if (e.key === SAVE_KEY && e.newValue === null) reload(); });
show();
map.update();
