// Dev only: type IWantMoney anywhere on the page to add money to the current planet.
// Remove it by deleting this file, its import and its call in main.js, and the cheat.css link.
import { CURRENCY } from './config.js';
import { SUFFIXES } from './format.js';
import { dialog } from './menu.js';

export const PHRASE = 'iwantmoney';
const PAUSE_MS = 2000; // the typed buffer is forgotten after this much idle time

// "5000", "1,500", "1.5K", "2m", "3B", "1e6" -> the amount, or null when it is not a positive, finite amount.
export function parseAmount(text) {
  const s = String(text).trim().toLowerCase();
  const m = /^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:e(\d+)|([a-z]+))?$/.exec(s);
  if (!m) return null;
  const [, int, frac = '', exp, suffix] = m;
  const mantissa = Number(int.replace(/,/g, '') + frac);
  let value = mantissa;
  if (exp !== undefined) value = mantissa * 10 ** Number(exp);
  else if (suffix !== undefined) {
    const i = SUFFIXES.findIndex((x, k) => k > 0 && x.toLowerCase() === suffix);
    if (i < 0) return null;
    value = mantissa * 10 ** (3 * i);
  }
  if (value < 1e12) value = Math.round(value * 100) / 100; // the game keeps hundredths; bigger ones are exact enough as they are
  if (!Number.isFinite(value) || !Number.isFinite(value * 100) || value <= 0) return null;
  return value;
}

// `world` gives the current game; `onAdd` runs after money is added (refresh the screen and save).
export function installCheat(world, onAdd) {
  const dlg = dialog('cheat-dialog', `
    <h2 id="cheat-title">Add ${CURRENCY}</h2>
    <form id="cheat-form" autocomplete="off">
      <input id="cheat-amount" type="text" spellcheck="false" aria-labelledby="cheat-title" placeholder="e.g. 1.5M">
      <p id="cheat-error" role="alert"></p>
      <div class="cheat-actions">
        <button type="button" class="pill" id="cheat-cancel">Cancel</button>
        <button type="submit" class="pill">Add</button>
      </div>
    </form>`);
  const form = dlg.querySelector('#cheat-form');
  const input = dlg.querySelector('#cheat-amount');
  const error = dlg.querySelector('#cheat-error');

  dlg.querySelector('#cheat-cancel').addEventListener('click', () => dlg.close());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseAmount(input.value);
    if (amount === null) {
      error.textContent = 'Not a positive amount. Try 5000, 1.5K, 2M or 1e6.';
      input.select();
      return;
    }
    world.game.earn(amount);
    onAdd();
    dlg.close();
  });

  let typed = '';
  let timer = 0;
  addEventListener('keydown', (e) => {
    if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    typed = (typed + e.key.toLowerCase()).slice(-PHRASE.length);
    clearTimeout(timer);
    timer = setTimeout(() => { typed = ''; }, PAUSE_MS);
    if (typed !== PHRASE) return;
    e.preventDefault(); // the last letter must not land in the input
    typed = '';
    clearTimeout(timer);
    error.textContent = '';
    input.value = '';
    dlg.showModal();
    input.focus();
  });
}
