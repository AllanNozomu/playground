// Left-side character panel: HP, mana, skills and gear bonuses.
import { SKILLS, SKILL_LABEL, xpForLevel, playerMaxHit } from './stats.js';

export class StatsUI {
  constructor(root, stats, gear) {
    this.stats = stats;
    this.gear = gear;
    root.innerHTML = `
      <h2>Character</h2>
      <div class="vital hp"><span>HP</span><div class="vbar"><div class="vfill"></div><b></b></div></div>
      <div class="vital mana"><span>MP</span><div class="vbar"><div class="vfill"></div><b></b></div></div>
      <div class="skills">
        ${SKILLS.map((s) => `
          <div class="skill" data-skill="${s}">
            <span class="sname">${SKILL_LABEL[s]}</span><span class="slevel"></span>
            <div class="xpbar"><div class="xpfill"></div></div>
          </div>`).join('')}
      </div>
      <div class="bonuses"></div>`;

    this.hp = root.querySelector('.hp');
    this.mana = root.querySelector('.mana');
    this.skillEls = Object.fromEntries(SKILLS.map((s) => [s, root.querySelector(`[data-skill="${s}"]`)]));
    this.bonusEl = root.querySelector('.bonuses');

    stats.addEventListener('change', () => this.render());
    gear.addEventListener('change', () => this.render());
    this.render();
  }

  _vital(el, value, max) {
    el.querySelector('.vfill').style.width = `${(value / max) * 100}%`;
    el.querySelector('b').textContent = `${value} / ${max}`;
  }

  render() {
    const st = this.stats;
    this._vital(this.hp, st.hp, st.maxHp);
    this._vital(this.mana, st.mana, st.maxMana);

    for (const s of SKILLS) {
      const { level, xp } = st.skills[s];
      const lo = xpForLevel(level), hi = xpForLevel(level + 1);
      const el = this.skillEls[s];
      el.querySelector('.slevel').textContent = level;
      el.querySelector('.xpfill').style.width = `${((xp - lo) / (hi - lo)) * 100}%`;
      el.title = `${xp} xp · ${hi - xp} xp to level ${level + 1}`;
    }

    const b = this.gear.bonuses();
    const maxHit = playerMaxHit(st.level('attack'), b.damage);
    this.bonusEl.innerHTML =
      `<span>Atk +${b.attack}</span><span>Def +${b.defense}</span>` +
      `<span>Max hit ${maxHit}</span><span>${b.speed}s/hit</span>`;
  }
}
