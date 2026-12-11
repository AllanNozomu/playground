// Shared helpers for Amigo Secreto: link format, password lock and the draw.
//
// Links carry their data in the URL fragment (after "#"), as base64url bytes,
// so it is never sent to a server. The first byte says which link it is.
//
// Share link (participants):
//   u8 1 | 2B salt | u8 n | n × (u8 length, UTF-8 name) | n × 3B entries
//   entry i = [receiverIndex XOR k, check (2 bytes)]
//   where h = cyrb53(saltHex|i|password), k = low byte of h, check = next 16 bits.
//   Setup picks each person's 4-digit password so that no other 4-digit
//   password has the same check: a wrong password is always rejected.
//   This is light obfuscation for a game among friends, not real security.
//
// Edit link (organizer) — no draw inside, only what setup needs:
//   u8 2 | u8 flags (bit0 = single ring) | u8 n | n × name
//   | u16 rule count | 2 × u8 per rule (from index, to index)

const AS = (() => {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const SHARE = 1, EDIT = 2;
  const PASSWORDS = Array.from({ length: 10000 }, (_, i) => String(i).padStart(4, '0'));

  function bytesToB64url(bytes) {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlToBytes(str) {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function writer() {
    const out = [];
    return {
      u8: (...b) => out.push(...b),
      str(s) {
        const b = enc.encode(s);
        if (b.length > 255) throw new Error('nome longo demais: ' + s);
        out.push(b.length, ...b);
      },
      done: () => bytesToB64url(Uint8Array.from(out)),
    };
  }

  function reader(bytes) {
    let pos = 0;
    const r = {
      u8() {
        if (pos >= bytes.length) throw new Error('invalid');
        return bytes[pos++];
      },
      take(len) {
        if (pos + len > bytes.length) throw new Error('invalid');
        const b = bytes.subarray(pos, pos + len);
        pos += len;
        return b;
      },
      // Throws if there are bytes left over (link altered or glued to other text).
      end() { if (pos !== bytes.length) throw new Error('invalid'); },
      str: () => dec.decode(r.take(r.u8())),
      names: () => Array.from({ length: r.u8() }, r.str),
      rules: () => Array.from({ length: (r.u8() << 8) | r.u8() }, () => [r.u8(), r.u8()]),
    };
    return r;
  }

  // ---------- lock ----------

  // cyrb53 (public domain) — small, fast, non-cryptographic string hash.
  // Only the first 32-bit half is used.
  function hash32(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    return h1 >>> 0;
  }

  const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  const lockHash = (saltHex, giver, password) => hash32(saltHex + '|' + giver + '|' + password);
  const keyOf = h => h & 0xff;
  const checkOf = h => (h >>> 8) & 0xffff;

  // Picks a password for person i whose check no other 4-digit password shares.
  function pickPassword(saltHex, i, used) {
    const checks = new Uint16Array(PASSWORDS.length);
    const counts = new Uint16Array(65536);
    PASSWORDS.forEach((p, q) => { checks[q] = checkOf(lockHash(saltHex, i, p)); counts[checks[q]]++; });
    for (const q of shuffle([...PASSWORDS.keys()])) {
      if (!used.has(PASSWORDS[q]) && counts[checks[q]] === 1) return PASSWORDS[q];
    }
    throw new Error('não foi possível gerar as senhas');
  }

  // ---------- encode ----------

  // game: { names, rules: [[from, to], ...], ring }; to[i] = receiver of i.
  // Returns { link, edit, passwords }: share-link and edit-link fragments
  // (without "#") and the 4-digit password of each person.
  function encodeGame(game, to) {
    const n = game.names.length;
    if (n > 255) throw new Error('máximo de 255 participantes');
    const salt = crypto.getRandomValues(new Uint8Array(2));
    const saltHex = hex(salt);
    const used = new Set();
    const passwords = game.names.map((_, i) => {
      const p = pickPassword(saltHex, i, used);
      used.add(p);
      return p;
    });

    const s = writer();
    s.u8(SHARE, ...salt, n);
    game.names.forEach(s.str);
    passwords.forEach((p, i) => {
      const h = lockHash(saltHex, i, p);
      const c = checkOf(h);
      s.u8(to[i] ^ keyOf(h), c >> 8, c & 0xff);
    });

    return { link: s.done(), edit: encodeConfig(game), passwords };
  }

  // game: { names, rules, ring } → edit-link fragment (without "#").
  function encodeConfig(game) {
    const e = writer();
    const rules = game.rules || [];
    e.u8(EDIT, game.ring ? 1 : 0, game.names.length);
    game.names.forEach(e.str);
    e.u8(rules.length >> 8, rules.length & 0xff);
    rules.forEach(([a, b]) => e.u8(a, b));
    return e.done();
  }

  // ---------- decode ----------

  // Share link fragment (without "#") → { names, unlock(i, password) }.
  // unlock returns the receiver index, or null for a wrong password.
  // Throws Error('edit link') for an edit link, Error('invalid') otherwise.
  function decodeGame(str) {
    const r = reader(b64urlToBytes(str));
    const type = r.u8();
    if (type === EDIT) throw new Error('edit link');
    if (type !== SHARE) throw new Error('invalid');
    const saltHex = hex(r.take(2));
    const names = r.names();
    const n = names.length;
    if (n < 2) throw new Error('invalid');
    const entries = Array.from({ length: n }, () => [r.u8(), r.u8(), r.u8()]);
    r.end();
    const game = {
      names,
      unlock(i, password) {
        const e = entries[i];
        if (!e) return null;
        const h = lockHash(saltHex, i, password);
        if (checkOf(h) !== ((e[1] << 8) | e[2])) return null;
        const rec = e[0] ^ keyOf(h);
        return rec < n && rec !== i ? rec : null;
      },
      // Recovers the whole draw and everyone's password by trying all 10,000
      // for each person (each entry opens with exactly one). Returns
      // { to, passwords }, or null if some entry can't be opened or the result
      // isn't a valid draw.
      revealAll() {
        const passwords = [];
        const to = names.map((_, i) => {
          for (const p of PASSWORDS) {
            const rec = game.unlock(i, p);
            if (rec !== null) { passwords[i] = p; return rec; }
          }
          return null;
        });
        if (to.some(t => t === null) || new Set(to).size !== n) return null;
        return { to, passwords };
      },
    };
    return game;
  }

  // Edit link fragment → { names, rules, ring }. Throws Error('invalid').
  function decodeConfig(str) {
    const r = reader(b64urlToBytes(str));
    if (r.u8() !== EDIT) throw new Error('invalid');
    const ring = (r.u8() & 1) === 1;
    const names = r.names();
    const rules = r.rules();
    r.end();
    return { names, rules, ring };
  }

  // Unbiased random integer in [0, max).
  function randomInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Draw: returns an array `to` where to[i] = index person i gives a present to,
  // or null if no valid draw exists. Nobody draws themself, nobody is drawn twice,
  // and forbidden[i] (a Set) lists indexes person i may not draw.
  function draw(count, forbidden) {
    const allowed = [];
    for (let i = 0; i < count; i++) {
      allowed.push([...Array(count).keys()].filter(j => j !== i && !(forbidden[i] && forbidden[i].has(j))));
      if (allowed[i].length === 0) return null;
    }
    // Most-constrained givers first, ties broken randomly.
    const order = shuffle([...Array(count).keys()]).sort((a, b) => allowed[a].length - allowed[b].length);
    const to = new Array(count).fill(-1);
    const taken = new Array(count).fill(false);
    let steps = 0;

    function solve(k) {
      if (k === order.length) return true;
      if (++steps > 2000000) return false; // safety cap
      const giver = order[k];
      for (const r of shuffle([...allowed[giver]])) {
        if (taken[r]) continue;
        taken[r] = true; to[giver] = r;
        if (solve(k + 1)) return true;
        taken[r] = false; to[giver] = -1;
      }
      return false;
    }

    return solve(0) ? to : null;
  }

  // Like draw(), but everyone ends up in one single ring:
  // A → B → C → … → A. Returns null if the rules make that impossible.
  function drawRing(count, forbidden) {
    const ok = (a, b) => a !== b && !(forbidden[a] && forbidden[a].has(b));
    const start = randomInt(count);
    const path = [start];
    const used = new Array(count).fill(false);
    used[start] = true;
    let steps = 0;

    function extend() {
      if (path.length === count) return ok(path[count - 1], start);
      if (++steps > 2000000) return false; // safety cap
      const last = path[path.length - 1];
      for (const next of shuffle([...Array(count).keys()])) {
        if (used[next] || !ok(last, next)) continue;
        used[next] = true; path.push(next);
        if (extend()) return true;
        used[next] = false; path.pop();
      }
      return false;
    }

    if (!extend()) return null;
    const to = new Array(count);
    for (let k = 0; k < count; k++) to[path[k]] = path[(k + 1) % count];
    return to;
  }

  return {
    encodeGame, encodeConfig, decodeGame, decodeConfig, draw, drawRing,
  };
})();
