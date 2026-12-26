// The "Space map" button on the stage and its dialog, where the player travels.
import { PLANETS, CURRENCY } from './config.js';
import { setText, setAttr, hex, stageButton } from './cards.js';
import { dialog } from './menu.js';
import { icon } from './icons.js';
import { fmt } from './format.js';
import { ignored } from './keys.js';

const globe = ({ low, mid, high }) => `<svg class="globe" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="29" fill="${hex(mid)}"/>
  <path fill="${hex(low)}" d="M52 11A29 29 0 1 1 11 52 34 34 0 0 0 52 11z"/>
  <g fill="${hex(high)}"><ellipse cx="21" cy="19" rx="9" ry="6" transform="rotate(-35 21 19)"/><circle cx="37" cy="29" r="4"/><circle cx="22" cy="43" r="5"/><circle cx="41" cy="47" r="3"/></g>
  <circle cx="32" cy="32" r="29" fill="none" stroke="#2a1430" stroke-width="4"/></svg>`;
const UNKNOWN = `<svg class="globe" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="29" fill="#4a5f8f" stroke="#2a1430" stroke-width="4"/>
  <text x="32" y="45" text-anchor="middle" font-size="38" font-weight="700" fill="#cfe0f7">?</text></svg>`;

export class SpaceMap {
  // `onTravel` runs after the player arrived on another planet.
  constructor(world, onTravel) {
    this.world = world;
    this.button = stageButton('map-button', 'map', 'Space map');
    this.button.setAttribute('aria-keyshortcuts', 'Q E');
    const go = (id) => { if (world.travel(id)) onTravel(); };
    // Q and E: the previous and next planet, without the dialog.
    addEventListener('keydown', (e) => {
      const step = { q: -1, e: 1 }[e.key.toLowerCase()];
      if (step && !ignored(e)) go(world.neighbor(step));
    });

    this.dialog = dialog('space-map', '<h2 id="map-title">Space map</h2><div class="places"></div>');
    this.dialog.setAttribute('aria-labelledby', 'map-title');
    this.places = Object.keys(PLANETS).map((id) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'place';
      el.innerHTML = '<span class="orbit"><span class="look"></span></span><span class="name"></span><span class="note"></span><span class="shared"></span><span class="here"></span>';
      el.addEventListener('click', () => {
        if (world.missing(id)) return;
        this.dialog.close();
        go(id);
      });
      this.dialog.querySelector('.places').append(el);
      const part = (c) => el.querySelector(c);
      // What was built on this planet and shows beside its globe.
      const crafts = world.games[id].shop.entries.filter((u) => u.onMap).map((u) => {
        const craft = document.createElement('span');
        craft.className = 'craft';
        craft.dataset.id = u.id;
        craft.setAttribute('role', 'img');
        craft.setAttribute('aria-label', u.name);
        craft.innerHTML = icon(u.id);
        part('.orbit').append(craft);
        return { id: u.id, el: craft };
      });
      return { id, el, crafts, look: part('.look'), name: part('.name'), note: part('.note'), shared: part('.shared'), here: part('.here') };
    });

    this.button.addEventListener('click', () => {
      this.dialog.showModal();
      this.update();
      this.places.find((p) => p.id === world.current).el.focus();
    });
    this.dialog.addEventListener('close', () => this.button.focus());
  }

  update() {
    const { world } = this;
    this.button.hidden = !world.owns('launcher');
    if (!this.dialog.open) return;
    for (const { id, el, crafts, look, name, note, shared, here } of this.places) {
      const missing = world.missing(id), current = id === world.current;
      const state = missing ? 'unknown' : 'known';
      if (el.dataset.state !== state) {
        el.dataset.state = state;
        look.innerHTML = missing ? UNKNOWN : globe(PLANETS[id].colors);
      }
      setText(name, missing ? 'Undiscovered' : PLANETS[id].name);
      setText(note, missing ? `Needs ${missing.name}` : `${fmt(world.games[id].coins)} ${CURRENCY}`);
      setText(shared, !missing && world.shares(id) ? 'Shared' : '');
      setText(here, current ? 'You are here' : '');
      for (const craft of crafts) craft.el.toggleAttribute('hidden', !world.games[id].levels[craft.id]);
      setAttr(el, 'aria-current', String(current));
      setAttr(el, 'aria-disabled', String(!!missing));
    }
  }
}
