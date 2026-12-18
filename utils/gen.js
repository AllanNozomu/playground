// Generators: UUIDs (RFC 9562) and random text. Randomness comes from crypto.getRandomValues.
"use strict";

const Gen = (() => {
  const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
  const randomInt = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

  // ---------- Hashes for name-based UUIDs (v3 = MD5, v5 = SHA-1) ----------
  const rotl = (x, n) => (x << n) | (x >>> (32 - n));

  function pad(bytes, littleEndian) {
    const len = bytes.length, total = Math.ceil((len + 9) / 64) * 64;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    const lo = (len * 8) >>> 0, hi = Math.floor(len / 0x20000000);
    if (littleEndian) { dv.setUint32(total - 8, lo, true); dv.setUint32(total - 4, hi, true); }
    else { dv.setUint32(total - 8, hi); dv.setUint32(total - 4, lo); }
    return dv;
  }

  const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

  function md5(bytes) {
    const dv = pad(bytes, true);
    const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
    for (let off = 0; off < dv.byteLength; off += 64) {
      let [a, b, c, d] = h;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; }
        else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        f = (f + a + MD5_K[i] + dv.getUint32(off + g * 4, true)) >>> 0;
        a = d; d = c; c = b;
        b = (b + rotl(f, MD5_S[(i >> 4) * 4 + (i % 4)])) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    }
    const out = new DataView(new ArrayBuffer(16));
    h.forEach((x, i) => out.setUint32(i * 4, x, true));
    return new Uint8Array(out.buffer);
  }

  function sha1(bytes) {
    const dv = pad(bytes, false);
    const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
    const w = new Uint32Array(80);
    for (let off = 0; off < dv.byteLength; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      let [a, b, c, d, e] = h;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const t = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
        e = d; d = c; c = rotl(b, 30) >>> 0; b = a; a = t;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0;
    }
    const out = new DataView(new ArrayBuffer(20));
    h.forEach((x, i) => out.setUint32(i * 4, x));
    return new Uint8Array(out.buffer);
  }

  // ---------- UUIDs ----------
  const NAMESPACES = {
    dns: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
    url: "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
    oid: "6ba7b812-9dad-11d1-80b4-00c04fd430c8",
    x500: "6ba7b814-9dad-11d1-80b4-00c04fd430c8",
  };

  const formatUuid = (b) => {
    const h = hex(b);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };

  function parseUuid(text) {
    const h = text.trim().replace(/^urn:uuid:/i, "").replace(/[{}-]/g, "");
    if (!/^[0-9a-fA-F]{32}$/.test(h)) throw new Error("Namespace is not a valid UUID");
    return Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
  }

  // Sets the version nibble and the RFC 9562 variant bits (10xx).
  function stamp(b, version) {
    b[6] = (b[6] & 0x0f) | (version << 4);
    b[8] = (b[8] & 0x3f) | 0x80;
    return b;
  }

  function writeBig(b, offset, length, value) {
    for (let i = 0; i < length; i++) b[offset + length - 1 - i] = Number((value >> BigInt(8 * i)) & 0xffn);
  }

  // v1/v6 state: random clock sequence and random node (multicast bit set, so it is never a real MAC address).
  const clockSeq = randomInt(0x4000);
  const node = randomBytes(6);
  node[0] |= 0x01;
  let lastGregorian = 0n;

  function gregorianTimestamp() {
    // 100 ns intervals since 1582-10-15. Bumped by 1 when called twice in the same tick, so ids stay unique.
    let ts = BigInt(Date.now() + 12219292800000) * 10000n;
    if (ts <= lastGregorian) ts = lastGregorian + 1n;
    lastGregorian = ts;
    return ts;
  }

  function timeBased(version) {
    const ts = gregorianTimestamp();
    const b = new Uint8Array(16);
    if (version === 1) {
      writeBig(b, 0, 4, ts & 0xffffffffn);
      writeBig(b, 4, 2, (ts >> 32n) & 0xffffn);
      writeBig(b, 6, 2, (ts >> 48n) & 0x0fffn);
    } else {
      writeBig(b, 0, 6, ts >> 12n);
      writeBig(b, 6, 2, ts & 0x0fffn);
    }
    b[8] = clockSeq >> 8;
    b[9] = clockSeq & 0xff;
    b.set(node, 10);
    return stamp(b, version);
  }

  // v7: 48-bit Unix ms, then a 12-bit counter that keeps ids made in the same ms in order.
  let lastMs = 0, lastSeq = 0;
  function v7() {
    let ms = Date.now(), seq;
    if (ms <= lastMs) {
      ms = lastMs;
      seq = lastSeq + 1;
      if (seq > 0xfff) { ms += 1; seq = randomInt(0x800); }
    } else {
      seq = randomInt(0x800);
    }
    lastMs = ms; lastSeq = seq;
    const b = randomBytes(16);
    writeBig(b, 0, 6, BigInt(ms));
    b[6] = seq >> 8;
    b[7] = seq & 0xff;
    return stamp(b, 7);
  }

  function uuid(version) {
    switch (version) {
      case "v1": return formatUuid(timeBased(1));
      case "v4": return formatUuid(stamp(randomBytes(16), 4));
      case "v6": return formatUuid(timeBased(6));
      case "v7": return formatUuid(v7());
      case "nil": return "00000000-0000-0000-0000-000000000000";
      case "max": return "ffffffff-ffff-ffff-ffff-ffffffffffff";
    }
    throw new Error("Unknown UUID version " + version);
  }

  function uuidNamed(version, namespace, name) {
    const ns = parseUuid(namespace);
    const nameBytes = new TextEncoder().encode(name);
    const data = new Uint8Array(16 + nameBytes.length);
    data.set(ns);
    data.set(nameBytes, 16);
    const digest = version === 3 ? md5(data) : sha1(data);
    return formatUuid(stamp(digest.slice(0, 16), version));
  }

  // ---------- Random text ----------
  const LOREM = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore " +
    "et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea " +
    "commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur " +
    "excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum").split(" ");
  const CLASSIC = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
  const LETTERS = "abcdefghijklmnopqrstuvwxyz";

  const DIGITS = "0123456789";

  // extra: { numbers: bool, specials: array of characters to mix in, or null }.
  // Random characters draw from letters plus the chosen extras. Lorem ipsum keeps
  // its words but turns some into numbers and adds special characters to some.
  function word(source, extra) {
    if (source === "lorem") {
      if (extra.numbers && randomInt(6) === 0) return String(randomInt(10000));
      let w = LOREM[randomInt(LOREM.length)];
      if (extra.specials && randomInt(6) === 0) {
        const c = extra.specials[randomInt(extra.specials.length)];
        w = randomInt(2) ? w + c : c + w;
      }
      return w;
    }
    const pool = [...LETTERS, ...(extra.numbers ? DIGITS : ""), ...(extra.specials || [])];
    let w = "";
    for (let n = 2 + randomInt(9); n > 0; n--) w += pool[randomInt(pool.length)];
    return w;
  }

  function sentence(source, extra) {
    const n = 5 + randomInt(10);
    const words = Array.from({ length: n }, () => word(source, extra));
    if (n > 7 && randomInt(2)) words[2 + randomInt(n - 4)] += ",";
    words[0] = words[0][0].toUpperCase() + words[0].slice(1);
    return words.join(" ") + ".";
  }

  function paragraph(source, extra) {
    return Array.from({ length: 3 + randomInt(4) }, () => sentence(source, extra));
  }

  // source: "lorem" | "random"; unit: "words" | "sentences" | "paragraphs"
  function randomText({ source, unit, count, start, numbers = false, specials = "" }) {
    // Array.from keeps emoji and other surrogate pairs whole.
    const extra = { numbers, specials: Array.from(new Set(Array.from(specials.replace(/\s/g, "")))) };
    if (!extra.specials.length) extra.specials = null;
    const classic = start && source === "lorem";
    if (unit === "words") {
      const words = Array.from({ length: count }, () => word(source, extra));
      if (classic) CLASSIC.replace(/[,.]/g, "").split(" ").slice(0, count).forEach((w, i) => { words[i] = w; });
      return words.join(" ");
    }
    if (unit === "sentences") {
      const sentences = Array.from({ length: count }, () => sentence(source, extra));
      if (classic) sentences[0] = CLASSIC;
      return sentences.join(" ");
    }
    const paragraphs = Array.from({ length: count }, () => paragraph(source, extra));
    if (classic) paragraphs[0][0] = CLASSIC;
    return paragraphs.map((p) => p.join(" ")).join("\n\n");
  }

  return { NAMESPACES, uuid, uuidNamed, randomText, md5, sha1, hex };
})();

if (typeof module !== "undefined") module.exports = Gen;
