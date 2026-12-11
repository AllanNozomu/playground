// Inventory + equipment state (no rendering here).
import { ITEMS, UNARMED_SPEED } from './items.js';

export const INVENTORY_SIZE = 24;

/** Equipment slot -> item category it accepts. */
export const SLOT_CATEGORY = {
  head: 'head',
  chest: 'chest',
  legs: 'legs',
  feet: 'feet',
  handR: 'weapon',
  handL: 'shield',
  backR: 'weapon',
  backL: 'shield',
};

export const SLOT_LABEL = {
  head: 'Head', chest: 'Chest', legs: 'Legs', feet: 'Feet',
  handR: 'Right hand', handL: 'Left hand', backR: 'Back (weapon)', backL: 'Back (shield)',
};

/**
 * Locations are { type: 'inv', index } or { type: 'equip', slot }.
 *
 * Weapons/shields live in two sets. The active set is held in the hands,
 * the other one is carried on the back. Keys 1 / 2 pick the active set.
 *
 * Events: 'change' (anything changed), 'message' (detail = text for the player).
 */
export class Gear extends EventTarget {
  constructor() {
    super();
    this.inventory = new Array(INVENTORY_SIZE).fill(null);
    this.worn = { head: null, chest: null, legs: null, feet: null };
    this.sets = [{ weapon: null, shield: null }, { weapon: null, shield: null }];
    this.active = 0;
  }

  // ------------------------------------------------------------ slot access
  _setFor(slot) {
    if (slot === 'handR' || slot === 'handL') return this.sets[this.active];
    if (slot === 'backR' || slot === 'backL') return this.sets[1 - this.active];
    return null;
  }

  get(slot) {
    const set = this._setFor(slot);
    if (set) return set[SLOT_CATEGORY[slot]];
    return this.worn[slot];
  }

  _set(slot, id) {
    const set = this._setFor(slot);
    if (set) set[SLOT_CATEGORY[slot]] = id;
    else this.worn[slot] = id;
  }

  getAt(loc) { return loc.type === 'inv' ? this.inventory[loc.index] : this.get(loc.slot); }

  _setAt(loc, id) {
    if (loc.type === 'inv') this.inventory[loc.index] = id;
    else this._set(loc.slot, id);
  }

  /** Can `id` (or nothing) be placed at `loc`? */
  canHold(loc, id) {
    if (id == null || loc.type === 'inv') return true;
    return ITEMS[id].category === SLOT_CATEGORY[loc.slot];
  }

  /** Default equipment slot for an item: weapons/shields go to the hands. */
  slotFor(id) {
    const c = ITEMS[id].category;
    if (c === 'weapon') return 'handR';
    if (c === 'shield') return 'handL';
    return c;
  }

  /** Combat bonuses from worn items and the set in hand (not the back). */
  bonuses() {
    const b = { attack: 0, damage: 0, defense: 0, speed: UNARMED_SPEED };
    for (const slot of ['head', 'chest', 'legs', 'feet', 'handR', 'handL']) {
      const id = this.get(slot);
      const s = id && ITEMS[id].stats;
      if (!s) continue;
      b.attack += s.attack ?? 0;
      b.damage += s.damage ?? 0;
      b.defense += s.defense ?? 0;
      if (s.speed) b.speed = s.speed;
    }
    return b;
  }

  firstFreeIndex() { return this.inventory.indexOf(null); }
  get itemCount() { return this.inventory.filter(Boolean).length; }

  // ---------------------------------------------------------------- actions
  add(id) {
    const i = this.firstFreeIndex();
    if (i === -1) { this._message('Your inventory is full.'); return false; }
    this.inventory[i] = id;
    this._change();
    return true;
  }

  /** Move/swap the item at `from` with whatever is at `to`. */
  move(from, to) {
    if (from.type === to.type && from.index === to.index && from.slot === to.slot) return false;
    const a = this.getAt(from);
    const b = this.getAt(to);
    if (!a) return false;
    if (!this.canHold(to, a)) {
      this._message(`${ITEMS[a].name} can't go there.`);
      return false;
    }
    if (!this.canHold(from, b)) {
      this._message(`${ITEMS[b].name} can't go there.`);
      return false;
    }
    this._setAt(to, a);
    this._setAt(from, b);
    this._change();
    return true;
  }

  equipFromInventory(index) {
    const id = this.inventory[index];
    if (!id) return false;
    return this.move({ type: 'inv', index }, { type: 'equip', slot: this.slotFor(id) });
  }

  unequip(slot) {
    if (!this.get(slot)) return false;
    const i = this.firstFreeIndex();
    if (i === -1) { this._message('Your inventory is full.'); return false; }
    return this.move({ type: 'equip', slot }, { type: 'inv', index: i });
  }

  setActiveSet(i) {
    if (i === this.active) return;
    this.active = i;
    this._message(`Weapon set ${i + 1}`);
    this._change();
  }

  _change() { this.dispatchEvent(new Event('change')); }
  _message(text) { this.dispatchEvent(new CustomEvent('message', { detail: text })); }
}
