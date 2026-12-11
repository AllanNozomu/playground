// Player vitals (HP / mana) and skills with XP-based levels.
import { showMessage } from './messages.js';

export const SKILLS = ['attack', 'defense', 'fletching', 'mage'];
export const SKILL_LABEL = { attack: 'Attack', defense: 'Defense', fletching: 'Fletching', mage: 'Mage' };

const BASE_HP = 10;
const BASE_MANA = 10;
const HP_REGEN_EVERY = 6; // seconds per HP
const MANA_REGEN_EVERY = 3; // seconds per mana point

/** Total XP needed to reach `level` (level 1 = 0 xp). */
export function xpForLevel(level) {
  return Math.round(20 * Math.pow(level - 1, 1.8));
}

/** Chance (0..1) that an attack with accuracy A lands against defense D. */
export function hitChance(A, D) {
  return Math.max(0.1, Math.min(0.95, 0.5 + (A - D) * 0.05));
}

/** Player max hit from attack level and weapon damage bonus. */
export function playerMaxHit(attackLevel, damageBonus) {
  return 1 + Math.floor((attackLevel - 1) / 3) + damageBonus;
}

/** Events: 'change'. */
export class Stats extends EventTarget {
  constructor() {
    super();
    this.skills = Object.fromEntries(SKILLS.map((s) => [s, { level: 1, xp: 0 }]));
    this.hp = BASE_HP;
    this.mana = BASE_MANA;
    this._hpTimer = 0;
    this._manaTimer = 0;
  }

  /** Every Attack / Defense level above 1 adds one max HP. */
  get maxHp() { return BASE_HP + (this.level('attack') - 1) + (this.level('defense') - 1); }
  get maxMana() { return BASE_MANA + (this.level('mage') - 1) * 2; }
  get alive() { return this.hp > 0; }

  level(skill) { return this.skills[skill].level; }

  addXp(skill, amount) {
    if (amount <= 0) return;
    const s = this.skills[skill];
    s.xp += amount;
    while (s.xp >= xpForLevel(s.level + 1)) {
      s.level++;
      if (skill === 'attack' || skill === 'defense') this.hp++;
      showMessage(`Congratulations! ${SKILL_LABEL[skill]} is now level ${s.level}.`, 3000);
    }
    this._change();
  }

  damage(amount) {
    if (amount <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this._change();
  }

  restore() {
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this._change();
  }

  regen(dt) {
    let changed = false;
    if (this.hp > 0 && this.hp < this.maxHp) {
      this._hpTimer += dt;
      if (this._hpTimer >= HP_REGEN_EVERY) { this._hpTimer = 0; this.hp++; changed = true; }
    } else this._hpTimer = 0;
    if (this.mana < this.maxMana) {
      this._manaTimer += dt;
      if (this._manaTimer >= MANA_REGEN_EVERY) { this._manaTimer = 0; this.mana++; changed = true; }
    } else this._manaTimer = 0;
    if (changed) this._change();
  }

  _change() { this.dispatchEvent(new Event('change')); }
}
