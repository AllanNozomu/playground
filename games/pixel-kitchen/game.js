// Pixel Kitchen: unlock items by dragging them onto the counter and combining.
// Data: items.json (palette, categories, list of item ids), items/<id>.json
// (one file per item: sprite, unlocks) and recipes.json (see README.md).

const load = f => fetch(f, { cache: 'no-cache' }).then(r => {
  if (!r.ok) throw new Error(f + ' ' + r.status);
  return r.json();
});

Promise.all([load('items.json'), load('recipes.json')]).then(async ([index, recipes]) => {
  const loaded = await Promise.all(index.items.map(id =>
    load(`items/${id}.json`).catch(err => { console.warn('item not loaded:', id, err); return null; })));
  const items = loaded.filter(Boolean);
  start({ palette: index.palette, categories: index.categories, items }, recipes);
});

function start({ palette, categories, items }, recipeData) {
  const byId = Object.fromEntries(items.map(it => [it.id, it]));
  const { lookup, flavors, problems } = buildRecipes(recipeData, new Set(Object.keys(byId)));
  for (const it of items) for (const id of it.unlocks || []) {
    if (!byId[id]) problems.push(`${it.id} unlocks unknown item "${id}"`);
  }
  problems.forEach(p => console.warn('Pixel Kitchen data:', p));

  // Draw each 16x16 sprite once, plus a dark silhouette for locked items.
  function drawSprite(art, silhouette) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d');
    art.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        ctx.fillStyle = silhouette ? '#1d1625' : palette[ch];
        ctx.fillRect(x, y, 1, 1);
      }
    });
    return c.toDataURL();
  }
  for (const it of items) {
    it.img = drawSprite(it.art, false);
    it.shadow = drawSprite(it.art, true);
  }

  const unlocked = new Set(items.filter(it => it.start).map(it => it.id));
  const made = {}; // item id -> Set of flavor keys made so far
  let onCounter = [];
  let fresh = new Set();

  const $ = id => document.getElementById(id);
  const counterEl = $('counter'), catalogEl = $('catalog'), msgEl = $('msg');

  const flavorLabel = key => key ? key.split('+').map(id => byId[id].name).join(' & ') : 'Plain';
  const dishName = (it, key) => !flavors[it.id] ? it.name
    : (it.flavorName || '{flavor} {name}').replace('{flavor}', flavorLabel(key)).replace('{name}', it.name);

  function tooltip(it) {
    const done = made[it.id];
    if (!flavors[it.id] || !done) return '';
    const list = [...done].map(flavorLabel).join('\n');
    return `${it.name} flavors (${done.size}/${flavors[it.id].size}):\n${list}`;
  }

  // Hidden link #unlock-all shows every item as open without changing progress.
  const isOpen = id => unlocked.has(id) || showAll();

  function renderCatalog() {
    catalogEl.innerHTML = '';
    const query = $('catalogSearch').value.trim().toLowerCase();
    let shown = 0;
    for (const { id: cat, title } of categories) {
      const list = items.filter(it => it.cat === cat);
      const visible = query
        ? list.filter(it => isOpen(it.id) && (it.name.toLowerCase().includes(query) || it.id.toLowerCase().includes(query)))
        : list;
      if (query && !visible.length) continue;
      shown += visible.length;
      const h = document.createElement('h2');
      h.textContent = `${title} (${list.filter(it => unlocked.has(it.id)).length}/${list.length})`;
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const it of visible) {
        const open = isOpen(it.id);
        const tile = document.createElement('div');
        tile.className = 'tile' + (open ? '' : ' locked') + (fresh.has(it.id) ? ' new' : '');
        tile.dataset.id = it.id;
        const tip = open && tooltip(it);
        if (tip) tile.dataset.tip = tip;
        tile.innerHTML = `<img src="${open ? it.img : it.shadow}" alt=""><span>${open ? it.name : '???'}</span>`;
        grid.appendChild(tile);
      }
      catalogEl.append(h, grid);
    }
    if (query && !shown) catalogEl.innerHTML = '<p class="empty">No items match</p>';
    $('count').textContent = `${unlocked.size}/${items.length} discovered`;
    fresh = new Set();
  }

  function renderCounter() {
    counterEl.innerHTML = onCounter.length
      ? onCounter.map(id => `<button class="slot" data-id="${id}" title="Remove ${byId[id].name}"><img src="${byId[id].img}" alt="${byId[id].name}"></button>`).join('')
      : '<span class="hint">Click or drag items here to combine</span>';
    // Highlight catalog items that are on the counter.
    for (const tile of catalogEl.querySelectorAll('.tile')) {
      tile.classList.toggle('selected', onCounter.includes(tile.dataset.id));
    }
  }

  const say = html => { msgEl.innerHTML = html; };
  const chip = (it, name) => `<img src="${it.img}" alt=""> <b>${name}</b>`;

  function unlock(id) {
    unlocked.add(id);
    fresh.add(id);
    const extra = (byId[id].unlocks || []).filter(x => !unlocked.has(x));
    extra.forEach(x => { unlocked.add(x); fresh.add(x); });
    return extra;
  }

  function combine() {
    if (onCounter.length < 2) return say('Put at least two items on the counter.');
    const hit = lookup[recipeKey(onCounter)];
    if (!hit) { // keep the items so the player can adjust them
      counterEl.classList.remove('shake');
      void counterEl.offsetWidth; // restart the animation
      counterEl.classList.add('shake');
      return say('Nothing happened…');
    }
    onCounter = [];
    renderCounter();
    const it = byId[hit.makes];
    const name = chip(it, dishName(it, hit.flavor));
    const done = made[it.id] ||= new Set();
    const newFlavor = !done.has(hit.flavor);
    done.add(hit.flavor);

    if (!unlocked.has(it.id)) {
      const extra = unlock(it.id);
      let text = `New discovery: ${name}!`;
      if (extra.length) text += ` Also unlocked: ${extra.map(x => byId[x].name).join(', ')}.`;
      if (unlocked.size === items.length) text += ' You discovered everything!';
      say(text);
    } else if (flavors[it.id] && newFlavor) {
      say(`New flavor: ${name}! (${done.size}/${flavors[it.id].size} found)`);
    } else {
      say(`You made ${name} again.`);
    }
    renderCatalog();
  }

  function addToCounter(id) {
    if (onCounter.includes(id)) return;
    onCounter.push(id);
    renderCounter();
  }

  function toggleOnCounter(id) {
    if (onCounter.includes(id)) {
      onCounter = onCounter.filter(x => x !== id);
      renderCounter();
    } else addToCounter(id);
  }

  // Click a catalog item to add it (click again to remove), or drag it onto the counter.
  // Pointer events so it works with mouse and touch alike.
  let ghost = null, dragId = null, startX = 0, startY = 0;

  function overCounter(e) {
    const r = counterEl.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  function moveGhost(e) {
    ghost.style.left = e.clientX + 'px';
    ghost.style.top = e.clientY + 'px';
    counterEl.classList.toggle('over', overCounter(e));
  }

  catalogEl.addEventListener('pointerdown', e => {
    const tile = e.target.closest('.tile:not(.locked)');
    if (!tile) return;
    e.preventDefault();
    dragId = tile.dataset.id;
    startX = e.clientX;
    startY = e.clientY;
  });

  window.addEventListener('pointermove', e => {
    if (!dragId) return;
    if (!ghost && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
      ghost = document.createElement('img');
      ghost.src = byId[dragId].img;
      ghost.className = 'ghost';
      document.body.appendChild(ghost);
    }
    if (ghost) moveGhost(e);
  });

  window.addEventListener('pointerup', e => {
    if (!dragId) return;
    if (!ghost) toggleOnCounter(dragId); // a click
    else if (overCounter(e)) addToCounter(dragId); // a drop on the counter
    if (ghost) ghost.remove();
    ghost = dragId = null;
    counterEl.classList.remove('over');
  });

  // Click an item on the counter to take it off.
  counterEl.addEventListener('click', e => {
    const slot = e.target.closest('.slot');
    if (!slot) return;
    onCounter = onCounter.filter(id => id !== slot.dataset.id);
    renderCounter();
  });

  $('combine').addEventListener('click', combine);
  $('clear').addEventListener('click', () => { onCounter = []; renderCounter(); say(''); });

  // Recipe book: recipes of dishes made so far. Hidden link: #answers shows every recipe.
  const bookEl = $('book');
  const showAnswers = () => location.hash === '#answers';
  // Hidden link: #unlock-all shows every item in the menu, without marking anything as cooked.
  const showAll = () => location.hash === '#unlock-all';
  const groupWords = { oneOf: 'one of', anyOf: 'any of', optional: 'optional', allOf: 'all of' };
  const expand = g => typeof g === 'string' ? recipeData.groups[g] : g;
  const groupKind = e => Object.keys(groupWords).find(k => k in e);
  let onlyCooked = false;

  // Every item id named in an ingredient entry (for search).
  const namesIn = e => typeof e === 'string' ? [byId[e].name] : expand(e[groupKind(e)]).flatMap(namesIn);

  function ingredientHtml(e) {
    if (typeof e === 'string') return `<span class="ing"><img src="${byId[e].img}" alt="">${byId[e].name}</span>`;
    const kind = groupKind(e);
    // A "one of" inside a "one of" reads as one flat list.
    const list = expand(e[kind]).flatMap(x => kind === 'oneOf' && x.oneOf ? expand(x.oneOf) : [x]);
    const word = kind === 'optional' && e.max === 1 ? 'up to one of' : groupWords[kind];
    return `<span class="group">${word}: ${list.map(ingredientHtml).join(' / ')}</span>`;
  }

  function renderBook() {
    const all = showAnswers();
    const query = $('bookSearch').value.trim().toLowerCase();
    let known = 0;
    $('recipes').innerHTML = recipeData.recipes.map(r => {
      const it = byId[r.makes];
      const seen = !!made[r.makes];
      if (seen) known++;
      const open = seen || all;
      if (onlyCooked && !seen) return '';
      // Search only what is visible, so hidden recipes are not given away.
      if (query && !(open && [it.name, ...r.ingredients.flatMap(namesIn)].some(n => n.toLowerCase().includes(query)))) return '';
      return `<div class="recipe${open ? '' : ' locked'}">
        <div class="makes"><img src="${open ? it.img : it.shadow}" alt=""><b>${open ? it.name : '???'}</b></div>
        <div class="ings">${open ? r.ingredients.map(ingredientHtml).join(' + ') : 'Not discovered yet'}</div>
      </div>`;
    }).join('') || '<p class="empty">No recipes match.</p>';
    $('bookCount').textContent = `(${known}/${recipeData.recipes.length})`;
  }

  $('openBook').addEventListener('click', () => { renderBook(); bookEl.showModal(); });
  $('closeBook').addEventListener('click', () => bookEl.close());
  $('bookSearch').addEventListener('input', renderBook);
  $('catalogSearch').addEventListener('input', () => { renderCatalog(); renderCounter(); });
  $('cookedToggle').addEventListener('click', () => {
    onlyCooked = !onlyCooked;
    $('cookedToggle').setAttribute('aria-pressed', onlyCooked);
    renderBook();
  });
  window.addEventListener('hashchange', () => {
    renderCatalog();
    renderCounter();
    renderBook();
    if (showAnswers() && !bookEl.open) bookEl.showModal();
  });

  renderCatalog();
  renderCounter();
  if (showAnswers()) { renderBook(); bookEl.showModal(); }
}
