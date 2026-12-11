// Space Explorers: rules engine (no DOM). Works in the browser (window.SE) and in Node (module.exports).
(function (root) {
  'use strict';

  const OXYGEN_FULL = 25;
  const EXPEDITIONS = 3;
  const LEVEL_NAMES = { 1: 'Asteroid', 2: 'Moon', 3: 'Planet', 4: 'Rare Mineral' };

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Level L has values 4(L-1)..4(L-1)+3, two of each => 8 tiles per level.
  function buildPath(rng) {
    const path = [];
    for (let level = 1; level <= 4; level++) {
      const group = [];
      for (let v = 0; v < 4; v++) {
        for (let k = 0; k < 2; k++) group.push({ type: 'mineral', minerals: [{ level, value: (level - 1) * 4 + v }] });
      }
      path.push(...shuffle(group, rng));
    }
    return path;
  }

  function rollDie(rng) { return 1 + Math.floor(rng() * 3); } // faces 1,1,2,2,3,3

  function newGame(names, firstPlayer, rng) {
    rng = rng || Math.random;
    if (names.length < 2 || names.length > 6) throw new Error('2 to 6 players');
    const g = {
      rng,
      path: buildPath(rng),
      oxygen: OXYGEN_FULL,
      expedition: 1,
      players: names.map((name) => ({ name, pos: -1, dir: 'out', returned: false, carrying: [], secured: [] })),
      current: firstPlayer || 0,
      // Turn order for this expedition (indices into players). Expedition 1: clockwise from the first player.
      order: names.map((_, i) => ((firstPlayer || 0) + i) % names.length),
      phase: 'decide', // decide -> act -> (next turn) | expeditionOver | gameOver
      finalTurn: false,
      returnOrder: [],
      lastRoll: null,
      log: [],
      summary: null,
    };
    log(g, `Expedition 1 begins. Oxygen is ${OXYGEN_FULL}.`);
    startTurn(g);
    return g;
  }

  function log(g, msg) { g.log.push(msg); }

  function cur(g) { return g.players[g.current]; }

  // Step 1: consume oxygen. Called when a turn starts for an explorer still out.
  function startTurn(g) {
    const p = cur(g);
    const load = p.carrying.length;
    g.lastRoll = null;
    if (load > 0) {
      g.oxygen -= load;
      log(g, `${p.name} uses ${load} oxygen (carrying ${load}). Oxygen: ${Math.max(g.oxygen, 0)}.`);
    }
    if (g.oxygen <= 0) {
      g.oxygen = 0;
      g.finalTurn = true;
      log(g, `Oxygen is out! This is ${p.name}'s final turn of the expedition.`);
    }
    g.phase = 'decide';
  }

  function occupied(g, idx, except) {
    return g.players.some((q, i) => i !== except && !q.returned && q.pos === idx);
  }

  // Steps 2 + 3: optionally turn back, then roll and move.
  function roll(g, turnBack, forcedDice) {
    if (g.phase !== 'decide') throw new Error('Not time to roll');
    const p = cur(g);
    if (turnBack && p.dir === 'out') {
      if (p.pos < 0) throw new Error('You must leave the spaceship before turning back');
      p.dir = 'back';
      log(g, `${p.name} turns around and heads back to the spaceship.`);
    }
    const dice = forcedDice || [rollDie(g.rng), rollDie(g.rng)];
    const load = p.carrying.length;
    const steps = Math.max(0, dice[0] + dice[1] - load);
    g.lastRoll = { dice, load, steps };
    log(g, `${p.name} rolls ${dice[0]} + ${dice[1]}${load ? ` - ${load} cargo` : ''} = ${steps} jump${steps === 1 ? '' : 's'}.`);
    move(g, steps);
    if (p.returned) {
      g.returnOrder.push(g.current);
      log(g, `${p.name} is back aboard the spaceship!`);
      endTurn(g);
    } else {
      g.phase = 'act';
    }
  }

  function move(g, steps) {
    const p = cur(g);
    const me = g.current;
    const from = p.pos;
    if (p.dir === 'out') {
      let pos = p.pos;
      let lastFree = p.pos;
      let left = steps;
      for (let i = p.pos + 1; i < g.path.length && left > 0; i++) {
        if (occupied(g, i, me)) continue; // jump over without counting
        pos = i; lastFree = i; left--;
      }
      // Ran past the end: stop on the last (free) tile.
      p.pos = left > 0 ? lastFree : pos;
    } else {
      let pos = p.pos;
      let left = steps;
      while (left > 0) {
        pos--;
        if (pos < 0) { p.returned = true; p.pos = -1; break; }
        if (occupied(g, pos, me)) continue;
        left--;
      }
      if (!p.returned) p.pos = pos;
    }
    if (!p.returned && p.pos !== from) log(g, `${p.name} moves to space ${p.pos + 1}.`);
  }

  // Step 4 actions
  function canCollect(g) {
    const p = cur(g);
    return g.phase === 'act' && p.pos >= 0 && g.path[p.pos].type === 'mineral';
  }
  function canDrop(g) {
    const p = cur(g);
    return g.phase === 'act' && p.pos >= 0 && p.carrying.length > 0 && g.path[p.pos].type === 'blank';
  }

  function collect(g) {
    if (!canCollect(g)) throw new Error('Nothing to collect here');
    const p = cur(g);
    const tile = g.path[p.pos];
    p.carrying.push(tile.minerals);
    g.path[p.pos] = { type: 'blank' };
    log(g, `${p.name} collects ${describeTile(tile)}.`);
    endTurn(g);
  }

  function drop(g, carryIndex) {
    if (!canDrop(g)) throw new Error('Cannot drop here');
    const p = cur(g);
    const [minerals] = p.carrying.splice(carryIndex, 1);
    g.path[p.pos] = { type: 'mineral', minerals };
    log(g, `${p.name} drops ${describeTile(g.path[p.pos])}.`);
    endTurn(g);
  }

  function pass(g) {
    if (g.phase !== 'act') throw new Error('Not time to act');
    endTurn(g);
  }

  function describeTile(tile) {
    if (tile.type === 'blank') return 'an empty space';
    if (tile.minerals.length === 1) return `a Level ${tile.minerals[0].level} ${LEVEL_NAMES[tile.minerals[0].level]}`;
    return `a stack of ${tile.minerals.length} (levels ${tile.minerals.map((m) => m.level).join(', ')})`;
  }

  function endTurn(g) {
    const allBack = g.players.every((q) => q.returned);
    if (g.finalTurn || allBack) return endExpedition(g, allBack ? 'All explorers are back aboard.' : 'The oxygen ran out.');
    // next explorer still out, clockwise
    // next explorer still out, following this expedition's turn order
    let k = g.order.indexOf(g.current);
    do { k = (k + 1) % g.order.length; } while (g.players[g.order[k]].returned);
    g.current = g.order[k];
    startTurn(g);
  }

  function endExpedition(g, reason) {
    const summary = { expedition: g.expedition, reason, secured: [], lost: [] };
    log(g, `Expedition ${g.expedition} is over. ${reason}`);
    // 1. Secure recovered minerals
    g.players.forEach((p) => {
      if (p.returned) {
        const got = p.carrying.flat();
        p.secured.push(...got);
        summary.secured.push({ name: p.name, minerals: got });
        if (got.length) log(g, `${p.name} secures ${got.map((m) => m.value).join(', ')} (${got.reduce((s, m) => s + m.value, 0)} pts).`);
      }
    });
    // 2. Abandon lost cargo, closest to the spaceship first, into stacks of up to 3
    const stranded = g.players.filter((p) => !p.returned).sort((a, b) => a.pos - b.pos);
    const abandoned = [];
    stranded.forEach((p) => {
      const lost = p.carrying.flat();
      if (lost.length) {
        summary.lost.push({ name: p.name, count: lost.length });
        log(g, `${p.name} didn't make it back and abandons ${lost.length} mineral${lost.length === 1 ? '' : 's'}.`);
      }
      abandoned.push(...lost);
    });
    // 3. Clear the route of blanks
    g.path = g.path.filter((t) => t.type === 'mineral');
    // Lowest values go nearest the spaceship, the greatest values end up farthest out.
    abandoned.sort((a, b) => a.value - b.value);
    for (let i = 0; i < abandoned.length; i += 3) g.path.push({ type: 'mineral', minerals: abandoned.slice(i, i + 3) });
    g.players.forEach((p) => { p.carrying = []; });

    g.summary = summary;
    if (g.expedition >= EXPEDITIONS) {
      g.phase = 'gameOver';
      g.result = finalResult(g);
      log(g, g.result.text);
      return;
    }
    // 4. Next turn order follows where everyone ended up, farthest from the spaceship first:
    //    explorers still out in space (farthest to closest), then returned explorers
    //    from the last to come back to the first.
    const returnedOrder = g.returnOrder.slice().reverse();
    const strandedOrder = g.players.map((p, i) => i).filter((i) => !g.players[i].returned)
      .sort((a, b) => g.players[b].pos - g.players[a].pos);
    g.nextOrder = strandedOrder.concat(returnedOrder);
    g.nextStarter = g.nextOrder[0];
    g.phase = 'expeditionOver';
  }

  function nextExpedition(g) {
    if (g.phase !== 'expeditionOver') throw new Error('Expedition not over');
    g.expedition++;
    g.oxygen = OXYGEN_FULL;
    g.finalTurn = false;
    g.returnOrder = [];
    g.players.forEach((p) => { p.pos = -1; p.dir = 'out'; p.returned = false; });
    g.order = g.nextOrder;
    g.current = g.order[0];
    g.summary = null;
    log(g, `Expedition ${g.expedition} begins. Oxygen refilled to ${OXYGEN_FULL}. ${cur(g).name} goes first.`);
    startTurn(g);
  }

  function score(p) { return p.secured.reduce((s, m) => s + m.value, 0); }
  function level4(p) { return p.secured.filter((m) => m.level === 4).length; }

  function finalResult(g) {
    const ranking = g.players.map((p) => ({ name: p.name, score: score(p), level4: level4(p) }))
      .sort((a, b) => b.score - a.score || b.level4 - a.level4);
    const best = ranking[0];
    const winners = ranking.filter((r) => r.score === best.score && r.level4 === best.level4);
    const text = winners.length === 1
      ? `${winners[0].name} wins with ${best.score} points and earns the title of Greatest Space Explorer!`
      : `It's a draw between ${winners.map((w) => w.name).join(' and ')} (${best.score} points, ${best.level4} Level 4 tiles each).`;
    return { ranking, winners: winners.map((w) => w.name), text };
  }

  // Possible points of a tile (level 1: 0-3, level 2: 4-7, ...). Stacks add up. Uses levels only, never the hidden values.
  function range(tile) {
    if (!tile || tile.type !== 'mineral') return null;
    let lo = 0, hi = 0;
    tile.minerals.forEach((m) => { lo += 4 * (m.level - 1); hi += 4 * (m.level - 1) + 3; });
    return { lo, hi, text: lo === hi ? String(lo) : `${lo}–${hi}` };
  }

  const api = { range, newGame, roll, collect, drop, pass, nextExpedition, canCollect, canDrop, score, level4, describeTile, LEVEL_NAMES, OXYGEN_FULL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SE = api;
})(this);
