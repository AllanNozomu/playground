// Pixel Kitchen: unlock items by dragging them onto the counter and combining.

const byId = Object.fromEntries(ITEMS.map(it => [it.id, it]));
const recipeKey = ids => [...ids].sort().join('+');
const recipes = Object.fromEntries(RECIPES.map(([ins, out]) => [recipeKey(ins), out]));

// Draw each 16x16 sprite once, plus a dark silhouette for locked items.
function drawSprite(art, silhouette) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const ctx = c.getContext('2d');
  art.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = silhouette ? '#1d1625' : PALETTE[ch];
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c.toDataURL();
}
for (const it of ITEMS) {
  it.img = drawSprite(it.art, false);
  it.shadow = drawSprite(it.art, true);
}

const unlocked = new Set(ITEMS.filter(it => it.start).map(it => it.id));
let onCounter = [];
let fresh = new Set();

const $ = id => document.getElementById(id);
const counterEl = $('counter'), catalogEl = $('catalog'), msgEl = $('msg');

function renderCatalog() {
  catalogEl.innerHTML = '';
  for (const [cat, title] of CATEGORIES) {
    const items = ITEMS.filter(it => it.cat === cat);
    const h = document.createElement('h2');
    h.textContent = `${title} (${items.filter(it => unlocked.has(it.id)).length}/${items.length})`;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const it of items) {
      const open = unlocked.has(it.id);
      const tile = document.createElement('div');
      tile.className = 'tile' + (open ? '' : ' locked') + (fresh.has(it.id) ? ' new' : '');
      tile.dataset.id = it.id;
      tile.innerHTML = `<img src="${open ? it.img : it.shadow}" alt=""><span>${open ? it.name : '???'}</span>`;
      grid.appendChild(tile);
    }
    catalogEl.append(h, grid);
  }
  $('count').textContent = `${unlocked.size}/${ITEMS.length} discovered`;
  fresh = new Set();
}

function renderCounter() {
  counterEl.innerHTML = onCounter.length
    ? onCounter.map(id => `<img src="${byId[id].img}" alt="${byId[id].name}" title="${byId[id].name}">`).join('')
    : '<span class="hint">Drag items here to combine</span>';
}

function say(html) { msgEl.innerHTML = html; }
const chip = it => `<img src="${it.img}" alt=""> <b>${it.name}</b>`;

function unlock(id) {
  if (unlocked.has(id)) return [];
  unlocked.add(id);
  fresh.add(id);
  const extra = (byId[id].unlocks || []).filter(x => !unlocked.has(x));
  extra.forEach(x => { unlocked.add(x); fresh.add(x); });
  return extra;
}

function combine() {
  if (onCounter.length < 2) return say('Put at least two items on the counter.');
  const out = recipes[recipeKey(onCounter)];
  onCounter = [];
  renderCounter();
  if (!out) {
    counterEl.classList.remove('shake');
    void counterEl.offsetWidth; // restart the animation
    counterEl.classList.add('shake');
    return say('Nothing happened…');
  }
  const it = byId[out];
  if (unlocked.has(out)) return say(`You made ${chip(it)} again.`);
  const extra = unlock(out);
  let text = `New discovery: ${chip(it)}!`;
  if (extra.length) text += ` Also unlocked: ${extra.map(x => byId[x].name).join(', ')}.`;
  if (unlocked.size === ITEMS.length) text += ' You discovered everything!';
  say(text);
  renderCatalog();
}

// Pointer-based drag so it works with mouse and touch alike.
let ghost = null, dragId = null;

function overCounter(e) {
  const r = counterEl.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
}

catalogEl.addEventListener('pointerdown', e => {
  const tile = e.target.closest('.tile:not(.locked)');
  if (!tile) return;
  e.preventDefault();
  dragId = tile.dataset.id;
  ghost = document.createElement('img');
  ghost.src = byId[dragId].img;
  ghost.className = 'ghost';
  document.body.appendChild(ghost);
  moveGhost(e);
});

function moveGhost(e) {
  ghost.style.left = e.clientX + 'px';
  ghost.style.top = e.clientY + 'px';
  counterEl.classList.toggle('over', overCounter(e));
}

window.addEventListener('pointermove', e => { if (ghost) moveGhost(e); });

window.addEventListener('pointerup', e => {
  if (!ghost) return;
  if (overCounter(e) && !onCounter.includes(dragId)) {
    onCounter.push(dragId);
    renderCounter();
  }
  ghost.remove();
  ghost = dragId = null;
  counterEl.classList.remove('over');
});

$('combine').addEventListener('click', combine);
$('clear').addEventListener('click', () => { onCounter = []; renderCounter(); say(''); });

renderCatalog();
