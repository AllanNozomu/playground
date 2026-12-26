// The "Catalogue" button on the stage and its dialog: every ore and what it is worth.
import { PLANETS, currencyFor } from './config.js';
import { setText, hex, stageButton } from './cards.js';
import { dialog } from './menu.js';
import { icon } from './icons.js';
import { fmt } from './format.js';

// A lump of the ore with a pebble, in its planet's colors.
const nugget = ({ low, mid, high }) => `<svg viewBox="0 0 64 64" aria-hidden="true">
  <g stroke="#2a1430" stroke-width="3.5" stroke-linejoin="round">
    <path fill="${hex(mid)}" d="M9 47l5-19q2-5 7-7l12-9q5-3 10 1l11 13q3 4 3 9l-2 12q-1 6-8 7l-27 1q-9 0-11-8z"/>
    <path fill="${hex(low)}" d="M5 54q-1-8 7-11 9-2 12 5 2 8-6 10-10 2-13-4z"/>
  </g>
  <path fill="${hex(high)}" d="M22 25l12-10q4-1 6 2l-6 10-12 4q-3-2 0-6z"/></svg>`;

export class Catalogue {
  constructor(world) {
    this.world = world;
    this.button = stageButton('catalogue-button', 'catalogue', 'Catalogue');
    this.button.parentElement.prepend(this.button); // above the space map button

    this.dialog = dialog('catalogue', `<h2 id="catalogue-title">Catalogue</h2>
      <ul class="ores" tabindex="0" aria-labelledby="catalogue-title"></ul>
      <form method="dialog"><button class="pill" autofocus>Close</button></form>`);
    this.dialog.setAttribute('aria-labelledby', 'catalogue-title');
    this.ores = Object.entries(PLANETS).map(([id, { ore, colors }]) => {
      const el = document.createElement('li');
      el.className = 'ore';
      el.innerHTML = `<span class="look">${nugget(colors)}<span class="lock" role="img" aria-label="Locked">${icon('lock')}</span></span>
        <span class="name">${ore[0].toUpperCase()}${ore.slice(1)}</span><span class="price"><span class="amount"></span> <span class="in-coins"></span></span><span class="needs"></span>`;
      this.dialog.querySelector('.ores').append(el);
      const part = (c) => el.querySelector(c);
      return { id, el, lock: part('.lock'), amount: part('.amount'), inCoins: part('.in-coins'), needs: part('.needs') };
    });

    this.button.addEventListener('click', () => {
      this.dialog.showModal();
      this.update();
    });
    this.dialog.addEventListener('close', () => this.button.focus());
  }

  update() {
    if (!this.dialog.open) return;
    const { world } = this;
    const coins = (n) => `${fmt(n)} ${currencyFor(n)}`;
    for (const { id, el, lock, amount, inCoins, needs } of this.ores) {
      const { ore, value, pricedIn } = PLANETS[id];
      const missing = world.missing(id);
      el.classList.toggle('locked', !!missing);
      lock.toggleAttribute('hidden', !missing);
      // What mining pays; an undiscovered ore shows its value before upgrades.
      const worth = missing ? value : world.games[id].oreWorth;
      setText(amount, `1 ${ore} = ${pricedIn ? `${fmt(worth)} ${PLANETS[pricedIn].ore}` : coins(worth)}`);
      setText(inCoins, pricedIn ? `(${coins(worth * world.games[pricedIn].steady('value'))})` : '');
      setText(needs, missing ? `Needs ${missing.name}` : '');
    }
  }
}
