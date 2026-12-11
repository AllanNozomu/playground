// Equipment + inventory window (DOM). Click to equip/unequip, drag to move.
import { ITEMS, CATEGORY_LABEL, statText } from './items.js';
import { showMessage } from './messages.js';
import { INVENTORY_SIZE, SLOT_LABEL } from './equipment.js';

// Paper-doll layout: 3 columns x 4 rows.
const EQUIP_LAYOUT = [
  ['backR', 'head', 'backL'],
  ['handR', 'chest', 'handL'],
  [null, 'legs', null],
  [null, 'feet', null],
];

const SHORT_LABEL = {
  head: 'Head', chest: 'Chest', legs: 'Legs', feet: 'Feet',
  handR: 'R. hand', handL: 'L. hand', backR: 'Back', backL: 'Back',
};

const sameLoc = (a, b) => a && b && a.type === b.type && a.index === b.index && a.slot === b.slot;

export class GearUI {
  constructor(root, gear, icons) {
    this.gear = gear;
    this.icons = icons;
    this.dragging = null;
    this.slots = []; // { el, loc }

    root.innerHTML = `
      <section class="panel">
        <h2>Equipment</h2>
        <div class="equip-grid"></div>
        <div class="sets">
          <span>Weapon set</span>
          <button data-set="0">1</button>
          <button data-set="1">2</button>
        </div>
      </section>
      <section class="panel">
        <h2>Inventory <span class="count"></span></h2>
        <div class="inv-grid"></div>
      </section>`;
    this.countEl = root.querySelector('.count');
    this.setButtons = [...root.querySelectorAll('.sets button')];
    this.setButtons.forEach((b) => b.addEventListener('click', () => gear.setActiveSet(+b.dataset.set)));

    const equipGrid = root.querySelector('.equip-grid');
    for (const row of EQUIP_LAYOUT) {
      for (const slot of row) {
        if (!slot) { equipGrid.appendChild(document.createElement('div')); continue; }
        equipGrid.appendChild(this._createSlot({ type: 'equip', slot }));
      }
    }
    const invGrid = root.querySelector('.inv-grid');
    for (let i = 0; i < INVENTORY_SIZE; i++) invGrid.appendChild(this._createSlot({ type: 'inv', index: i }));

    gear.addEventListener('change', () => this.render());
    gear.addEventListener('message', (e) => showMessage(e.detail));
    this.render();
  }

  _createSlot(loc) {
    const el = document.createElement('div');
    el.className = `slot ${loc.type}`;
    if (loc.type === 'equip') el.dataset.slot = loc.slot;
    this.slots.push({ el, loc });

    el.addEventListener('click', () => {
      if (loc.type === 'inv') this.gear.equipFromInventory(loc.index);
      else this.gear.unequip(loc.slot);
    });

    el.addEventListener('dragstart', (e) => {
      if (!this.gear.getAt(loc)) { e.preventDefault(); return; }
      this.dragging = loc;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', ''); // Firefox needs data to start a drag
      this._highlightTargets();
    });
    el.addEventListener('dragend', () => { this.dragging = null; this._clearHighlights(); });
    el.addEventListener('dragover', (e) => {
      if (!this.dragging) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = this._canDrop(loc) ? 'move' : 'none';
      el.classList.add('over');
    });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('over');
      if (this.dragging) this.gear.move(this.dragging, loc);
      this.dragging = null;
      this._clearHighlights();
    });
    return el;
  }

  _canDrop(loc) {
    const from = this.dragging;
    if (!from || sameLoc(from, loc)) return false;
    return this.gear.canHold(loc, this.gear.getAt(from)) && this.gear.canHold(from, this.gear.getAt(loc));
  }

  _highlightTargets() {
    for (const { el, loc } of this.slots) {
      if (loc.type === 'equip') el.classList.toggle('can-drop', this._canDrop(loc));
    }
  }

  _clearHighlights() {
    for (const { el } of this.slots) el.classList.remove('can-drop', 'over');
  }

  render() {
    const g = this.gear;
    for (const { el, loc } of this.slots) {
      const id = g.getAt(loc);
      el.replaceChildren();
      el.draggable = !!id;
      el.classList.toggle('filled', !!id);

      if (id) {
        const img = document.createElement('img');
        img.src = this.icons.get(id);
        img.alt = ITEMS[id].name;
        img.draggable = false;
        el.appendChild(img);
        const action = loc.type === 'inv' ? 'Click to equip' : 'Click to unequip';
        el.title = `${ITEMS[id].name} (${CATEGORY_LABEL[ITEMS[id].category]})\n${statText(id)}\n${action} · drag to move`;
      } else if (loc.type === 'equip') {
        const span = document.createElement('span');
        span.textContent = SHORT_LABEL[loc.slot];
        el.appendChild(span);
        el.title = SLOT_LABEL[loc.slot];
      } else {
        el.title = '';
      }

      if (loc.type === 'equip' && (loc.slot === 'backR' || loc.slot === 'backL')) {
        el.title += `\n(weapon set ${2 - g.active})`;
      }
    }
    this.countEl.textContent = `${g.itemCount}/${INVENTORY_SIZE}`;
    this.setButtons.forEach((b, i) => b.classList.toggle('active', i === g.active));
  }
}
