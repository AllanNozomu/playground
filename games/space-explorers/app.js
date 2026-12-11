(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const colorOf = (id) => ART.COLORS.find((c) => c.id === id);
  let g = null;

  BOARD.init($('scene'), $('tooltip'));
  function applyTheme(name) {
    document.body.classList.toggle('crayon', name === 'crayon');
    document.querySelectorAll('.themebtn').forEach((b) => b.classList.toggle('on', b.dataset.theme === name));
    BOARD.setTheme(name);
    $('boil').hidden = name !== 'crayon';
    try { localStorage.setItem('se-theme', name); } catch (e) { /* storage may be blocked on file:// */ }
  }
  document.querySelectorAll('.themebtn').forEach((b) => { b.onclick = () => applyTheme(b.dataset.theme); });
  BOARD.setInsets(400, 236);
  const describe = (tile) => esc(SE.describeTile(tile)).replace(/^an? /, (m) => m[0].toUpperCase() + m.slice(1));
  // A preview board spins behind the setup screen
  const preview = SE.newGame(['a', 'b'], 0);
  BOARD.update(preview, { hidePieces: true, idle: true, describe, range: SE.range });
  let savedTheme = null; try { savedTheme = localStorage.getItem('se-theme'); } catch (e) { /* ignore */ }
  if (savedTheme === 'crayon') applyTheme('crayon');

  // The crayon drawing "boils" (redraws its wobbly lines a few times a second); this turns that off.
  function applyBoil(on) {
    BOARD.setBoil(on);
    $('boil').textContent = 'Wiggle: ' + (on ? 'on' : 'off');
    try { localStorage.setItem('se-boil', on ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  let boilOn = true; try { boilOn = localStorage.getItem('se-boil') !== '0'; } catch (e) { /* ignore */ }
  applyBoil(boilOn);
  $('boil').onclick = () => { boilOn = !boilOn; applyBoil(boilOn); };

  // ---------- Dialogs (no browser pop-ups) ----------
  function showModal(bodyNode, actions) {
    $('modalBody').replaceChildren(bodyNode);
    const box = $('modalActions'); box.replaceChildren();
    actions.forEach(([label, cls, fn]) => {
      const b = document.createElement('button'); b.textContent = label; b.className = cls;
      b.onclick = () => { closeModal(); if (fn) fn(); };
      box.appendChild(b);
    });
    $('modal').hidden = false;
  }
  function closeModal() { $('modal').hidden = true; }
  $('modal').onclick = (e) => { if (e.target === $('modal')) closeModal(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  $('howto').onclick = () => showModal($('rulesTpl').content.cloneNode(true), [['Got it', 'primary']]);

  function backToSetup() {
    $('game').hidden = true; $('setup').hidden = false; $('players').hidden = true; $('abandon').hidden = true;
    g = null; $('log').innerHTML = '';
    BOARD.update(SE.newGame(['a', 'b'], 0), { hidePieces: true, idle: true, describe, range: SE.range });
  }
  $('abandon').onclick = () => {
    const d = document.createElement('div');
    d.innerHTML = '<h2>Abandon this game?</h2><p>The current game and all scores will be lost. You will return to the setup screen.</p>';
    showModal(d, [['Keep playing', 'secondary'], ['Abandon game', 'primary danger', backToSetup]]);
  };

  // ---------- Setup ----------
  const count = { value: 2 };
  function renderCount() {
    const box = $('count'); box.replaceChildren();
    for (let n = 2; n <= 6; n++) {
      const b = document.createElement('button');
      b.textContent = n;
      b.className = 'segbtn' + (n === count.value ? ' on' : '');
      b.setAttribute('aria-pressed', n === count.value);
      b.onclick = () => { count.value = n; renderCount(); renderSetup(); };
      box.appendChild(b);
    }
  }
  renderCount();
  let setupPlayers = [];

  function renderSetup() {
    const n = +count.value;
    while (setupPlayers.length < n) {
      const used = setupPlayers.map((p) => p.color);
      setupPlayers.push({ name: `Explorer ${setupPlayers.length + 1}`, color: ART.COLORS.find((c) => !used.includes(c.id)).id });
    }
    setupPlayers.length = n;
    const box = $('names');
    box.innerHTML = '';
    setupPlayers.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'setup-player';
      const preview = document.createElement('span');
      preview.innerHTML = ART.explorerSvg(colorOf(p.color).hex, 'out', 34);
      const inp = document.createElement('input');
      inp.value = p.name;
      inp.oninput = () => { p.name = inp.value; renderFirst(); };
      // compact color picker: one swatch button that opens a small palette
      const pickWrap = document.createElement('div');
      pickWrap.className = 'colorpick';
      const cur = document.createElement('button');
      cur.className = 'swatch current';
      cur.style.setProperty('--c', colorOf(p.color).hex);
      cur.title = `Color: ${colorOf(p.color).label}`;
      const pop = document.createElement('div');
      pop.className = 'palette'; pop.hidden = true;
      ART.COLORS.forEach((c) => {
        const taken = setupPlayers.some((q, k) => k !== i && q.color === c.id);
        const b = document.createElement('button');
        b.className = 'swatch' + (p.color === c.id ? ' selected' : '');
        b.style.setProperty('--c', c.hex);
        b.title = c.label + (taken ? ' (taken)' : '');
        b.disabled = taken;
        b.onclick = (e) => { e.stopPropagation(); p.color = c.id; renderSetup(); };
        pop.appendChild(b);
      });
      cur.onclick = (e) => {
        e.stopPropagation();
        const open = pop.hidden;
        document.querySelectorAll('.palette').forEach((x) => { x.hidden = true; });
        pop.hidden = !open;
      };
      pickWrap.append(cur, pop);
      const sw = pickWrap;
      row.append(preview, inp, sw);
      box.appendChild(row);
    });
    renderFirst();
  }
  function renderFirst() {
    const sel = $('first'); const keep = sel.value;
    sel.innerHTML = '';
    setupPlayers.forEach((p, i) => sel.add(new Option(p.name || `Explorer ${i + 1}`, i)));
    if (keep && keep < sel.options.length) sel.value = keep;
  }
  document.addEventListener('click', () => document.querySelectorAll('.palette').forEach((x) => { x.hidden = true; }));
  renderSetup();

  $('start').onclick = () => {
    const names = setupPlayers.map((p, k) => p.name.trim() || `Explorer ${k + 1}`);
    g = SE.newGame(names, +$('first').value);
    g.players.forEach((p, i) => { p.color = colorOf(setupPlayers[i].color).hex; });
    $('setup').hidden = true;
    $('game').hidden = false;
    $('players').hidden = false;
    $('abandon').hidden = false;
    render();
  };

  // ---------- Game ----------
  function act(fn) {
    try { fn(); } catch (e) { alert(e.message); }
    if (g) render();
  }
  const playing = () => g.phase === 'decide' || g.phase === 'act';

  function cargoChips(q) {
    return q.carrying.map((ms) => ms.length === 1 ? ART.mineralSvg(ms[0].level, 22) : `<span class="chipstack">${ART.stackSvg(ms.map((m) => m.level), 22)}×${ms.length}</span>`).join('') || '<span class="muted">none</span>';
  }

  function render() {
    const p = g.players[g.current];

    $('status').innerHTML =
      `<div class="statline"><span class="exp">Expedition ${g.expedition} <small>of 3</small></span>` +
      (g.finalTurn && playing() ? '<span class="final">FINAL TURN</span>' : '') +
      `<span class="oxy-label">Oxygen <b>${g.oxygen}</b></span></div>${ART.oxygenSvg(g.oxygen, SE.OXYGEN_FULL)}`;

    BOARD.update(g, { current: playing() ? g.current : null, describe, range: SE.range });

    // Controls
    const c = $('controls');
    c.innerHTML = '';
    c.style.setProperty('--pc', playing() ? p.color : '#35d0ff');
    const btn = (label, fn, cls = '') => { const b = document.createElement('button'); b.innerHTML = label; b.className = cls; b.onclick = () => act(fn); c.appendChild(b); return b; };
    const para = (h, cls = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = h; c.appendChild(d); return d; };
    const who = () => `<span class="who">${ART.explorerSvg(p.color, p.dir, 40, true)}<b>${esc(p.name)}</b></span>`;

    if (g.phase === 'decide') {
      para(`${who()} <span>${p.dir === 'out' ? (p.pos < 0 ? 'On the spaceship, heading out.' : 'Heading farther into space.') : 'Heading back to the spaceship.'} ` +
        `Carrying <b>${p.carrying.length}</b>, so the roll is reduced by ${p.carrying.length}.</span>`, 'turnline');
      if (p.dir === 'out') {
        btn('Roll and keep exploring', () => SE.roll(g, false), 'primary');
        if (p.pos >= 0) btn('Turn back and roll', () => SE.roll(g, true), 'secondary');
      } else {
        btn('Roll', () => SE.roll(g, false), 'primary');
      }
    } else if (g.phase === 'act') {
      const r = g.lastRoll;
      para(`${who()} <span class="dice">${ART.dieSvg(r.dice[0], 42)}${ART.dieSvg(r.dice[1], 42)}</span>` +
        `<span>${r.dice[0]} + ${r.dice[1]}${r.load ? ` − ${r.load} cargo` : ''} = <b>${r.steps}</b> jump${r.steps === 1 ? '' : 's'}</span>`, 'turnline');
      para(p.pos >= 0 ? `On space ${p.pos + 1}: ${esc(SE.describeTile(g.path[p.pos]))}${SE.range(g.path[p.pos]) ? ` (worth ${SE.range(g.path[p.pos]).text} points)` : ''}. Choose an action:` : 'Still on the spaceship.');
      btn('Continue traveling', () => SE.pass(g), 'secondary');
      if (SE.canCollect(g)) btn('Collect mineral', () => SE.collect(g), 'primary');
      if (SE.canDrop(g)) {
        p.carrying.forEach((ms, k) => {
          const art = ms.length === 1 ? ART.mineralSvg(ms[0].level, 22) : ART.stackSvg(ms.map((m) => m.level), 22);
          const label = ms.length === 1 ? SE.LEVEL_NAMES[ms[0].level] : `stack of ${ms.length}`;
          btn(`Drop ${art} ${label}`, () => SE.drop(g, k), 'secondary drop');
        });
      }
    } else {
      const s = g.summary;
      let h = `<h3>Expedition ${s.expedition} is over</h3><p>${esc(s.reason)}</p><ul class="summary">`;
      s.secured.forEach((x) => { h += `<li>${esc(x.name)} returned and secured ${x.minerals.length ? x.minerals.map((m) => `${ART.mineralSvg(m.level, 18)}${m.value}`).join(' ') + ` = <b>${x.minerals.reduce((a, m) => a + m.value, 0)} pts</b>` : 'nothing'}</li>`; });
      s.lost.forEach((x) => { h += `<li>${esc(x.name)} was lost in space and abandoned ${x.count} mineral${x.count === 1 ? '' : 's'} at the end of the path</li>`; });
      para(h + '</ul>');
      if (g.phase === 'expeditionOver') {
        para(`Next turn order: ${g.nextOrder.map((i) => `${ART.explorerSvg(g.players[i].color, 'out', 22)} ${esc(g.players[i].name)}`).join(' &nbsp;›&nbsp; ')}`, 'order');
        btn(`Start expedition ${g.expedition + 1}`, () => SE.nextExpedition(g), 'primary');
      } else {
        let t = `<h3>Final scores</h3><p class="winner">${esc(g.result.text)}</p><table><tr><th></th><th>Explorer</th><th>Points</th><th>Level 4 tiles</th></tr>`;
        g.result.ranking.forEach((r) => {
          const q = g.players.find((x) => x.name === r.name);
          t += `<tr><td>${ART.explorerSvg(q.color, 'out', 26)}</td><td>${esc(r.name)}</td><td>${r.score}</td><td>${r.level4}</td></tr>`;
        });
        para(t + '</table>');
        btn('New game', backToSetup, 'primary');
      }
    }
    if (!g) return;

    // Explorer cards (carried values stay hidden; secured tiles are revealed)
    $('players').innerHTML = g.players.map((q, i) => {
      const where = q.returned ? 'Back on ship' : q.pos < 0 ? 'On ship' : `Space ${q.pos + 1} ${q.dir === 'out' ? '→ out' : '← back'}`;
      return `<div class="pcard${i === g.current && playing() ? ' active' : ''}" style="--pc:${q.color}">` +
        `<div class="pname">${ART.explorerSvg(q.color, q.dir, 30)} ${esc(q.name)}</div>` +
        `<div class="pwhere">${where}</div>` +
        `<div class="pcargo">Carrying: ${cargoChips(q)}</div>` +
        `<div class="pscore">${SE.score(q)} pts <small>(${q.secured.length} tiles secured)</small></div></div>`;
    }).join('');

    $('log').innerHTML = g.log.map((l) => `<li>${esc(l)}</li>`).join('');
    $('log').scrollTop = $('log').scrollHeight;
  }
})();
