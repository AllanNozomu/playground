// The DOM: counters, upgrade cards and floating numbers.
import { CURRENCY, currencyFor } from './config.js';
import { $, setText, upgradeCard } from './cards.js';
import { fmt } from './format.js';

// Crits and power-ups make small amounts fractional (1.5), so keep one decimal there.
const fmtClick = (n) => (n < 100 ? String(Math.floor(n * 10) / 10) : fmt(n));

export class UI {
  constructor(onBuy) {
    this.onBuy = onBuy;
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

    this.cards = game.shop.entries.map((u) => upgradeCard(game.shop, u,
      () => this.onBuy(u), () => this.onBuy(u, true)));
    $('upgrades').replaceChildren(...this.cards.map((c) => c.el));
    this.update();
  }

  update() {
    const g = this.game;
    setText($('coins-value'), fmt(g.coins));
    setText($('rates'), `${fmtClick(g.coinsPerClick)} ${currencyFor(g.coinsPerClick)} per click · ${fmtClick(g.coinsPerSecond)} per second`);
    for (const card of this.cards) card.update();
  }

  hideHint() { $('hint').classList.add('gone'); }

  // The number that rises from a click.
  float(earned, crit, clientX, clientY) {
    const box = $('floats').getBoundingClientRect();
    const el = document.createElement('span');
    const amount = fmtClick(earned);
    el.textContent = crit ? `Crit! +${amount}` : `+${amount}`;
    if (crit) el.className = 'crit';
    el.style.left = `${clientX - box.left + (Math.random() - 0.5) * 24}px`;
    el.style.top = `${clientY - box.top}px`;
    $('floats').append(el);
    setTimeout(() => el.remove(), 900);
  }
}
