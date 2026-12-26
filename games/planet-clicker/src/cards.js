// The card of anything that can be bought, and small DOM helpers.
import { icon } from './icons.js';
import { fmt } from './format.js';
import { currencyFor } from './config.js';

export const $ = (id) => document.getElementById(id);
export const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
export const setAttr = (el, name, value) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

export const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

// A square button in the column at the top left of the stage.
export function stageButton(id, iconId, label) {
  let column = $('stage-buttons');
  if (!column) {
    column = document.createElement('div');
    column.id = 'stage-buttons';
    $('stage').append(column);
  }
  const el = document.createElement('button');
  el.type = 'button';
  el.id = id;
  el.className = 'stage-button';
  el.setAttribute('aria-haspopup', 'dialog');
  el.innerHTML = `${icon(iconId)}<span>${label}</span>`;
  column.append(el);
  return el;
}

export function card({ id, name }, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'card';
  el.innerHTML = `${icon(id)}
    <span class="info"><span class="name">${name} <span class="level"></span></span><span class="effect"></span></span>
    <span class="cost"></span>`;
  el.addEventListener('click', onClick);
  const part = (c) => el.querySelector(c);
  return { el, level: part('.level'), effect: part('.effect'), cost: part('.cost') };
}

// The card of an entry `u` of `shop`; `update()` shows its current level and price.
// `el` holds the card (`main`, buys one level) and, for an entry with levels, the button
// beside it that buys as many as the coins pay for. `inOre()` says whether to show ore instead of coins.
export function upgradeCard(shop, u, onClick, onMax, inOre = () => false) {
  const { el: main, level, effect, cost } = card(u, onClick);
  const el = document.createElement('div');
  el.className = 'buy';
  el.append(main);
  let more;
  if (!u.once) {
    more = document.createElement('button');
    more.type = 'button';
    more.className = 'buy-max';
    more.addEventListener('click', () => {
      const focused = document.activeElement === more;
      onMax();
      // Maxed out, so the button is gone: hand its keyboard focus to the card.
      if (focused && more.hidden) main.focus();
    });
    el.append(more);
  }
  const update = () => {
    const n = shop.levels[u.id], max = shop.maxed(u);
    const show = inOre() && u.ore ? u.ore : u.effect;
    const text = (l) => show.call(u, shop.value(u, l), shop.game);
    setText(level, u.once ? '' : `Lv ${n}`);
    setText(effect, !shop.unlocked(u) ? `Needs ${shop.entries.find((o) => o.id === u.needs).name}`
      : max || u.once || u.sentence ? text(n) : `${text(n)} → ${text(n + 1).split(' ')[0]}`);
    setText(cost, max ? (u.once ? 'Owned' : 'Max') : fmt(shop.cost(u)));
    main.classList.toggle('owned', max && !!u.once);
    // aria-disabled, not disabled: a card keeps keyboard focus when coins run out.
    setAttr(main, 'aria-disabled', String(!shop.canBuy(u)));
    if (!more) return;
    more.hidden = max;
    if (max) return;
    const { count, total } = shop.bulk(u);
    setText(more, `×${count}`);
    setAttr(more, 'aria-disabled', String(!count));
    setAttr(more, 'aria-label', count
      ? `Buy ${count} ${count === 1 ? 'level' : 'levels'} of ${u.name} for ${fmt(total)} ${currencyFor(total)}`
      : `Can't buy a level of ${u.name} yet`);
  };
  return { el, main, update };
}
