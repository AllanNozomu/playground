// The DOM of every entry of POWERUPS: cards in the side panel, round buttons on the stage.
import { POWERUPS } from './entries.js';
import { $, setText, setAttr, card, upgradeCard } from './cards.js';
import { icon } from './icons.js';
import { fmt, clock } from './format.js';
import { ignored } from './keys.js';

export class PowerUpsUI {
  // `onChange` runs after anything was bought or activated.
  constructor(onChange) {
    this.onChange = onChange;
    // Keys 1 to 9 click the round button of the power-up with that place in POWERUPS.
    // By `key`, so Shift+4 types $ (the cheat) and uses nothing.
    addEventListener('keydown', (e) => {
      if (/^[1-9]$/.test(e.key) && !ignored(e)) this.items?.[e.key - 1]?.use.click();
    });
  }

  // Shows a planet's power-ups, after loading and after travelling.
  show(game) {
    this.powerups = game.powerups;
    const did = (ok) => { if (ok) { this.update(); this.onChange(); } };
    $('powerups').replaceChildren();
    $('powerup-buttons').replaceChildren();

    this.items = POWERUPS.map((p, i) => {
      const unlock = card(p, () => {
        const focused = document.activeElement === unlock.el;
        did(this.powerups.unlock(p));
        // The unlock card is gone now, so hand its keyboard focus on.
        if (focused && unlock.el.hidden) (upgrade?.main ?? use).focus();
      });
      $('powerups').append(unlock.el);
      // Once unlocked, its heading and upgrade; without an upgrade nothing stays in the panel.
      let title, upgrade;
      if (p.upgrade) {
        title = document.createElement('div');
        title.className = 'powerup-title';
        title.innerHTML = `${icon(p.id)}<h3>${p.name}</h3><span class="needs"></span>`;
        const shop = this.powerups.shops[p.id];
        upgrade = upgradeCard(shop, p.upgrade,
          () => did(shop.buy(p.upgrade)), () => did(shop.buyMax(p.upgrade) > 0));
        $('powerups').append(title, upgrade.el);
      }

      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'powerup-use';
      const key = i < 9 ? i + 1 : 0; // there are only nine digit keys
      const badge = key ? `<span class="key" aria-hidden="true">${key}</span>` : '';
      if (key) use.setAttribute('aria-keyshortcuts', key);
      use.innerHTML = `<span class="dial">${icon(p.id)}${badge}</span><span class="time"></span>`;
      use.addEventListener('click', () => did(this.powerups.activate(p)));
      $('powerup-buttons').append(use);
      return { p, unlock, title, upgrade, use, time: use.querySelector('.time') };
    });
    this.update();
  }

  update() {
    const g = this.powerups;
    let anyActive = false;
    for (const { p, unlock, title, upgrade, use, time } of this.items) {
      const { name, left, total } = g.phase(p);
      const locked = name === 'locked';
      if (name === 'active') anyActive = true;

      unlock.el.hidden = !locked;
      const missing = g.missing(p);
      const need = missing ? `Needs ${missing.name}` : '';
      use.hidden = locked || (name === 'ready' && !!missing); // nothing to use it on yet
      if (locked) {
        setText(unlock.effect, need || p.effect(g.percent(p), g.duration(p)));
        setText(unlock.cost, fmt(g.cost(p)));
        setAttr(unlock.el, 'aria-disabled', String(!g.canUnlock(p)));
      }

      if (upgrade) {
        title.hidden = upgrade.el.hidden = locked;
        setText(title.querySelector('.needs'), need);
        if (!locked) upgrade.update();
      }

      const text = name === 'ready' ? 'Ready' : clock(left);
      const spoken = { active: `active, ${text} left`, cooldown: `cooling down, ${text} left` }[name] ?? 'ready, activate';
      setText(time, text);
      setAttr(use, 'data-phase', name);
      setAttr(use, 'aria-disabled', String(name !== 'ready'));
      setAttr(use, 'aria-label', `${p.name}: ${spoken}`);
      // Empties while active, fills up again while cooling down.
      const share = total ? Math.min(1, left / total) : 1;
      use.style.setProperty('--full', (name === 'cooldown' ? 1 - share : share).toFixed(3));
    }
    $('stage').classList.toggle('powered', anyActive);
  }
}
