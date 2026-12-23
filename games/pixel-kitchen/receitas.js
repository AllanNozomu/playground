// Página de receitas reais. Dados: receitas.json (formato no README.md).
// Os ícones usam a arte de items/<id>.json, desenhada como em game.js; ids fora do jogo
// (só desta página) vêm de icones/<id>.json.

const load = f => fetch(f, { cache: 'no-cache' }).then(r => {
  if (!r.ok) throw new Error(f + ' ' + r.status);
  return r.json();
});
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

Promise.all([load('items.json'), load('receitas.json')]).then(async ([index, receitas]) => {
  const { palette } = index;
  const step = s => typeof s === 'string' ? { texto: s } : s;
  const ids = new Set();
  for (const r of receitas) {
    ids.add(r.icone);
    [...(r.ingredientes || []), ...(r.preparo || [])].forEach(s => ids.add(step(s).item));
  }
  ids.delete(undefined);
  const imgs = {}; // item id -> data URL
  await Promise.all([...ids].map(async id => {
    const f = index.items.includes(id) ? `items/${id}.json` : `icones/${id}.json`;
    try { imgs[id] = drawSprite((await load(f)).art); }
    catch (err) { console.warn('receitas: item desconhecido ou não carregado:', id, err); }
  }));

  // Same drawing as game.js drawSprite.
  function drawSprite(art) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d');
    art.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        ctx.fillStyle = palette[ch];
        ctx.fillRect(x, y, 1, 1);
      }
    });
    return c.toDataURL();
  }

  const pic = (id, big) => imgs[id]
    ? `<img class="pic${big ? ' grande' : ''}" src="${imgs[id]}" alt="">`
    : `<span class="pic vazio${big ? ' grande' : ''}"></span>`;
  const line = s => step(s).titulo !== undefined
    ? `<li class="sub">${esc(step(s).titulo)}</li>`
    : `<li>${pic(step(s).item)}<span>${esc(step(s).texto)}</span></li>`;
  const fonte = url => /^https?:\/\//.test(url || '')
    ? `<p class="fonte"><a href="${esc(url)}" target="_blank" rel="noopener">Fonte</a></p>` : '';

  function render() {
    const id = decodeURIComponent(location.hash.slice(1));
    const cur = receitas.find(r => r.id === id) || receitas[0];
    document.getElementById('lista').innerHTML = receitas.map(r =>
      `<a href="#${esc(r.id)}"${r === cur ? ' class="on"' : ''}>${pic(r.icone)}<b>${esc(r.nome)}</b></a>`).join('');
    document.getElementById('receita').innerHTML = !cur ? '<p class="empty">Nenhuma receita ainda.</p>' : `
      <h2 class="titulo">${pic(cur.icone, true)}${esc(cur.nome)}</h2>
      <h2>Ingredientes</h2>
      <ul>${(cur.ingredientes || []).map(line).join('')}</ul>
      <h2>Preparo</h2>
      <ol>${(cur.preparo || []).map(line).join('')}</ol>
      ${cur.dica ? `<p class="dica"><b>Dica:</b> ${esc(cur.dica)}</p>` : ''}
      ${fonte(cur.fonte)}`;
  }
  window.addEventListener('hashchange', render);
  render();
});
