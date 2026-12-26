// The game menu in the stage's top right corner and the "Reset game" confirmation.
// Both are modal dialogs, so clicks outside them close them without mining.

import { CURRENCY } from './config.js';

const BARS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;

// `onReset` runs when the player confirms.
export function createMenu(onReset) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'menu-button';
  button.setAttribute('aria-label', 'Game menu');
  button.setAttribute('aria-haspopup', 'dialog');
  button.innerHTML = BARS;
  document.getElementById('stage').append(button);

  const menu = dialog('menu', `<button type="button" class="pill danger">Reset game</button>`);
  menu.setAttribute('aria-label', 'Game menu');
  const confirm = dialog('reset-dialog', `
    <h2 id="reset-title">Reset game?</h2>
    <p id="reset-text">Your ${CURRENCY}, upgrades and power-ups on every planet will be lost. This can't be undone.</p>
    <form method="dialog">
      <button class="pill" autofocus>Cancel</button>
      <button type="button" class="pill danger">Reset game</button>
    </form>`);
  confirm.setAttribute('role', 'alertdialog');
  confirm.setAttribute('aria-labelledby', 'reset-title');
  confirm.setAttribute('aria-describedby', 'reset-text');

  button.addEventListener('click', () => {
    menu.showModal();
    // Under the button, wherever the stage is.
    const r = button.getBoundingClientRect();
    menu.style.top = `${r.bottom + 8}px`;
    menu.style.right = `${document.documentElement.clientWidth - r.right}px`;
  });
  menu.querySelector('.danger').addEventListener('click', () => { menu.close(); confirm.showModal(); });
  confirm.querySelector('.danger').addEventListener('click', onReset);
  for (const d of [menu, confirm]) d.addEventListener('close', () => button.focus());
}

// A dialog that also closes on a press and release outside its box.
export function dialog(id, content) {
  const el = document.createElement('dialog');
  el.id = id;
  el.innerHTML = `<div class="box">${content}</div>`;
  let outside = false;
  el.addEventListener('pointerdown', (e) => { outside = e.target === el; });
  el.addEventListener('click', (e) => { if (outside && e.target === el) el.close(); });
  document.body.append(el);
  return el;
}
