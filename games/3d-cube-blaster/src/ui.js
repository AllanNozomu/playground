// HTML UI: queues, slots, HUD chips, overlays.

import { PALETTE } from './shapes.js';
import { NUM_SLOTS } from './game.js';

const VISIBLE_PER_QUEUE = 4;
const $ = (id) => document.getElementById(id);

function cannonEl(cannon) {
  const el = document.createElement('div');
  el.className = 'cannon';
  el.style.setProperty('--c', PALETTE[cannon.color].css);
  el.style.setProperty('--ink', PALETTE[cannon.color].ink);
  if (PALETTE[cannon.color].name === 'black') el.style.setProperty('--barrel', 'rgba(255, 255, 255, 0.35)');
  el.title = `${PALETTE[cannon.color].name} cannon: ${cannon.ammo} shots`;
  const ammo = document.createElement('span');
  ammo.className = 'ammo';
  ammo.textContent = cannon.ammo;
  el.appendChild(ammo);
  return el;
}

export class UI {
  constructor({ onPick }) {
    this.onPick = onPick;
    this.slotsEl = $('slots');
    this.queuesEl = $('queues');
    this.slotEls = [];
    this.slotIds = Array(NUM_SLOTS).fill(null);
    this.lastShot = Array(NUM_SLOTS).fill(-1);
    this.slotsEl.innerHTML = '';
    for (let i = 0; i < NUM_SLOTS; i++) {
      const s = document.createElement('div');
      s.className = 'slot';
      this.slotsEl.appendChild(s);
      this.slotEls.push(s);
    }
  }

  // Screen position a beam for this slot starts from.
  slotOrigin(slot) {
    const r = this.slotEls[slot].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.15 };
  }

  reset(game) {
    this.slotIds.fill(null);
    this.lastShot.fill(-1);
    for (const s of this.slotEls) { s.innerHTML = ''; s.className = 'slot'; }
    this.renderQueues(game);
    this.renderSlots(game, 0);
    this.renderHud(game);
  }

  renderQueues(game) {
    this.queuesEl.innerHTML = '';
    const canPlace = game.canPlace();
    game.queues.forEach((q, qi) => {
      const col = document.createElement('div');
      col.className = 'queue' + (canPlace ? '' : ' locked');
      // Always VISIBLE_PER_QUEUE cells + a "more" line, so the column never
      // changes height as it empties (front stays on top, empties at bottom).
      for (let k = 0; k < VISIBLE_PER_QUEUE; k++) {
        const cannon = q[k];
        let el;
        if (cannon) {
          el = cannonEl(cannon);
          if (k === 0) {
            el.classList.add('front');
            el.addEventListener('click', () => this.onPick(qi));
          }
        } else {
          el = document.createElement('div');
          el.className = 'cannon empty';
        }
        col.appendChild(el);
      }
      const more = document.createElement('div');
      more.className = 'more';
      more.textContent = q.length > VISIBLE_PER_QUEUE ? `+${q.length - VISIBLE_PER_QUEUE} more` : '';
      col.appendChild(more);
      this.queuesEl.appendChild(col);
    });
  }

  markShot(slot, now) { this.lastShot[slot] = now; }

  renderSlots(game, now) {
    for (let i = 0; i < NUM_SLOTS; i++) {
      const c = game.slots[i];
      const s = this.slotEls[i];
      if (!c) {
        if (this.slotIds[i] !== null) { s.innerHTML = ''; s.className = 'slot'; this.slotIds[i] = null; }
        continue;
      }
      if (this.slotIds[i] !== c.id) {
        s.innerHTML = '';
        s.className = 'slot filled';
        const el = cannonEl(c);
        el.classList.add('enter');
        s.appendChild(el);
        this.slotIds[i] = c.id;
      }
      const el = s.firstChild;
      el.querySelector('.ammo').textContent = c.ammo;
      const firing = now - this.lastShot[i] < 0.15;
      const idle = !game.hasTarget(c.color);
      el.classList.toggle('firing', firing && !idle);
      el.classList.toggle('idle', idle);
      if (firing || idle) el.classList.remove('enter');
    }
  }

  renderHud(game) {
    $('levelLabel').textContent = game.data.label ?? `Level ${game.level}`;
    $('shapeLabel').textContent = game.data.shapeName;
    const g = game.grid;
    $('cubesLeft').textContent = `${g.count} cubes`;
    $('progressFill').style.width = `${(100 * (1 - g.count / game.totalCubes)).toFixed(1)}%`;
    const chips = $('colorChips');
    if (chips.dataset.key !== game.key) {
      chips.dataset.key = game.key;
      chips.innerHTML = '';
      for (const c of game.data.colors) {
        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.dataset.color = c;
        chip.style.setProperty('--c', PALETTE[c].css);
        chip.innerHTML = '<span class="dot"></span><span class="n"></span>';
        chip.title = `${PALETTE[c].name}: cubes left (outlined = visible now)`;
        chips.appendChild(chip);
      }
    }
    for (const chip of chips.children) {
      const c = Number(chip.dataset.color);
      const left = g.remainingByColor[c];
      chip.querySelector('.n').textContent = left;
      chip.classList.toggle('visible', g.exposedCount(c) > 0);
      chip.classList.toggle('done', left === 0);
    }
  }

  shakeSlots() {
    this.slotsEl.classList.remove('shake');
    void this.slotsEl.offsetWidth;
    this.slotsEl.classList.add('shake');
  }

  showOverlay({ title, text, retry, next }) {
    $('overlayTitle').textContent = title;
    $('overlayText').textContent = text;
    $('overlayRetry').classList.toggle('hidden', !retry);
    $('overlayNext').classList.toggle('hidden', !next);
    $('overlay').classList.remove('hidden');
  }

  hideOverlay() { $('overlay').classList.add('hidden'); }
}
