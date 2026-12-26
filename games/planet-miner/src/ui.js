// The DOM: counters, upgrade cards and floating numbers.
import { CURRENCY, currencyFor } from './config.js';
import { $, setAttr, setText, upgradeCard } from './cards.js';
import { fmt, fmtSmall } from './format.js';

export class UI {
  // `world.showOre` is what the switch above the upgrades says; `onSwitch` runs when it changed.
  constructor(onBuy, world, onSwitch) {
    this.onBuy = onBuy;
    this.world = world;
    this.units = [$('show-coins'), $('show-ore')];
    this.units.forEach((el, i) => el.addEventListener('click', () => {
      world.showOre = i === 1;
      this.update();
      onSwitch();
    }));
    setText($('currency'), CURRENCY);
  }

  // Shows a planet's game, after loading and after travelling.
  show(game) {
    this.game = game;
    $('planet-name').textContent = game.planet.name;
    $('mine').setAttribute('aria-label', `Mine ${game.planet.ore}`);
    $('hint').textContent = `Click the planet to mine ${game.planet.ore}`;
    $('hint').classList.remove('gone');
    $('floats').replaceChildren();

    // Single purchases are in the Projects dialog (projects.js).
    this.cards = game.shop.entries.filter((u) => !u.once).map((u) => upgradeCard(game.shop, u,
      () => this.onBuy(u), () => this.onBuy(u, true), () => this.world.showOre));
    $('upgrades').replaceChildren(...this.cards.map((c) => c.el));
    this.update();
  }

  update() {
    const g = this.game;
    this.updateCoins();
    setText($('rates'), `${fmtSmall(g.coinsPerClick)} ${currencyFor(g.coinsPerClick)} per click · ${fmtSmall(g.coinsPerSecond)} per second`);
    this.units.forEach((el, i) => setAttr(el, 'aria-pressed', String(this.world.showOre === (i === 1))));
    for (const card of this.cards) card.update();
  }

  updateCoins() { setText($('coins-value'), fmt(this.game.coins)); }

  hideHint() { $('hint').classList.add('gone'); }

  // The number that rises from a click. `held`: one of many a second, so smaller, shorter and spread out.
  float(earned, crit, clientX, clientY, held) {
    const box = $('floats').getBoundingClientRect();
    const el = document.createElement('span');
    const amount = fmtSmall(earned);
    el.textContent = crit && !held ? `Crit! +${amount}` : `+${amount}`;
    el.className = `${crit ? 'crit' : ''} ${held ? 'held' : ''}`;
    const spread = held ? 150 : 24;
    el.style.left = `${clientX - box.left + (Math.random() - 0.5) * spread}px`;
    el.style.top = `${clientY - box.top + (held ? (Math.random() - 0.5) * 70 : 0)}px`;
    $('floats').append(el);
    setTimeout(() => el.remove(), held ? 500 : 900);
  }
}
