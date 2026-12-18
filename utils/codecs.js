// Pure encode/decode functions. No dependencies, no network, no storage.
"use strict";

const Codecs = (() => {
  const encoder = new TextEncoder();
  const strictDecoder = new TextDecoder("utf-8", { fatal: true });
  const looseDecoder = new TextDecoder("utf-8");

  // ---------- UTF-8 ----------
  const utf8Encode = (text) => encoder.encode(text);
  const utf8Decode = (bytes, strict = true) => (strict ? strictDecoder : looseDecoder).decode(bytes);
  function isUtf8(bytes) {
    try { strictDecoder.decode(bytes); return true; } catch { return false; }
  }

  // ---------- Hex ----------
  function bytesToHex(bytes, sep = "", upper = false) {
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(sep);
    return upper ? hex.toUpperCase() : hex;
  }

  // Accepts "48656c6c6f", "48 65 6c", "48:65:6c", "0x48, 0x65", "\x48\x65".
  function hexToBytes(text) {
    const hex = text.replace(/0x|\\x/gi, "").replace(/[\s:,-]/g, "");
    if (!/^[0-9a-fA-F]*$/.test(hex)) throw new Error("Not valid hex: it has characters other than 0-9 and a-f");
    if (hex.length % 2) throw new Error("Not valid hex: odd number of digits");
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  // ---------- Base64 ----------
  function bytesToBase64(bytes, { url = false, pad = true } = {}) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    let b64 = btoa(bin);
    if (url) b64 = b64.replace(/\+/g, "-").replace(/\//g, "_");
    if (!pad) b64 = b64.replace(/=+$/, "");
    return b64;
  }

  // Accepts standard and URL-safe alphabets, with or without padding and whitespace.
  function base64ToBytes(text) {
    let b64 = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) throw new Error("Not valid Base64: unexpected characters");
    b64 = b64.replace(/=+$/, "");
    if (b64.length % 4 === 1) throw new Error("Not valid Base64: wrong length");
    b64 += "=".repeat((4 - (b64.length % 4)) % 4);
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  }

  // ---------- JSON ----------
  const hasRawJSON = typeof JSON.rawJSON === "function";

  function jsonError(err, text) {
    let msg = err.message;
    const m = /position (\d+)/.exec(msg);
    if (m && !/line \d+/.test(msg)) {
      const before = text.slice(0, Number(m[1])).split("\n");
      msg += ` (line ${before.length} column ${before[before.length - 1].length + 1})`;
    }
    return new Error("Invalid JSON: " + msg);
  }

  // Marks a number written as a float (1.0, 1e3) so CBOR keeps it a float.
  class FloatLiteral { constructor(v) { this.v = v; } }

  // Keeps numbers exactly as written (no precision loss on big or long numbers)
  // where the browser supports JSON.rawJSON. With bigints (for CBOR), big integers
  // become BigInt and whole numbers written as floats become FloatLiteral.
  function parseJSON(text, { bigints = false } = {}) {
    const reviver = !hasRawJSON ? undefined : function (key, value, ctx) {
      if (typeof value !== "number" || !ctx || ctx.source === undefined) return value;
      if (bigints) {
        const intLiteral = /^-?\d+$/.test(ctx.source);
        if (intLiteral) return Number.isSafeInteger(value) ? value : BigInt(ctx.source);
        return Number.isInteger(value) ? new FloatLiteral(value) : value;
      }
      return JSON.rawJSON(ctx.source);
    };
    try { return JSON.parse(text, reviver); } catch (e) { throw jsonError(e, text); }
  }

  function sortKeysDeep(v) {
    if (Array.isArray(v)) return v.map(sortKeysDeep);
    if (v && typeof v === "object" && !(hasRawJSON && JSON.isRawJSON(v))) {
      // fromEntries makes own properties, so a "__proto__" key stays a plain key.
      return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeysDeep(v[k])]));
    }
    return v;
  }

  function formatJSON(text, indent, sortKeys = false) {
    let value = parseJSON(text);
    if (sortKeys) value = sortKeysDeep(value);
    return JSON.stringify(value, null, indent);
  }

  // ---------- CBOR (RFC 8949) ----------
  const MAX_DEPTH = 1000;

  function halfToNumber(h) {
    const sign = h & 0x8000 ? -1 : 1, exp = (h >> 10) & 0x1f, frac = h & 0x3ff;
    if (exp === 0) return sign * frac * 2 ** -24;
    if (exp === 31) return frac ? NaN : sign * Infinity;
    return sign * (1 + frac / 1024) * 2 ** (exp - 15);
  }

  // Decodes every top-level item (more than one = a CBOR sequence) into nodes
  // that keep CBOR-only details (byte strings, tags, floats vs ints, indefinite lengths).
  function cborDecode(bytes) {
    if (!bytes.length) throw new Error("CBOR: no data");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 0;

    const need = (n) => {
      if (pos + n > bytes.length) throw new Error(`CBOR: data ends early (needed ${n} more byte(s) at offset ${pos})`);
    };
    const isBreak = () => { need(1); return bytes[pos] === 0xff; };

    function readArg(ai, start) {
      if (ai < 24) return ai;
      if (ai === 24) { need(1); return bytes[pos++]; }
      if (ai === 25) { need(2); const v = view.getUint16(pos); pos += 2; return v; }
      if (ai === 26) { need(4); const v = view.getUint32(pos); pos += 4; return v; }
      if (ai === 27) {
        need(8); const v = view.getBigUint64(pos); pos += 8;
        return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v;
      }
      throw new Error(`CBOR: reserved additional information ${ai} at offset ${start}`);
    }

    function count(n, minBytesEach, start) {
      if (typeof n === "bigint" || n * minBytesEach > bytes.length - pos) {
        throw new Error(`CBOR: length ${n} at offset ${start} is longer than the data`);
      }
      return n;
    }

    function item(depth) {
      if (depth > MAX_DEPTH) throw new Error("CBOR: nested too deeply");
      need(1);
      const start = pos;
      const ib = bytes[pos++], mt = ib >> 5, ai = ib & 31;

      if (mt === 7) {
        if (ai === 20) return { k: "bool", v: false };
        if (ai === 21) return { k: "bool", v: true };
        if (ai === 22) return { k: "null" };
        if (ai === 23) return { k: "undefined" };
        if (ai < 20) return { k: "simple", v: ai };
        if (ai === 24) { need(1); return { k: "simple", v: bytes[pos++] }; }
        if (ai === 25) { need(2); const v = halfToNumber(view.getUint16(pos)); pos += 2; return { k: "float", v }; }
        if (ai === 26) { need(4); const v = view.getFloat32(pos); pos += 4; return { k: "float", v }; }
        if (ai === 27) { need(8); const v = view.getFloat64(pos); pos += 8; return { k: "float", v }; }
        if (ai === 31) throw new Error(`CBOR: unexpected "break" (0xff) at offset ${start}`);
        throw new Error(`CBOR: reserved additional information ${ai} at offset ${start}`);
      }

      if (ai === 31) {
        if (mt === 2 || mt === 3) {
          const chunks = [];
          while (!isBreak()) {
            const at = pos;
            const chunk = item(depth + 1);
            if (chunk.k !== (mt === 2 ? "bytes" : "text")) {
              throw new Error(`CBOR: chunk at offset ${at} of an indefinite-length string has the wrong type`);
            }
            chunks.push(chunk);
          }
          pos++;
          return { k: "chunks", v: chunks };
        }
        if (mt === 4) {
          const items = [];
          while (!isBreak()) items.push(item(depth + 1));
          pos++;
          return { k: "array", v: items, indef: true };
        }
        if (mt === 5) {
          const pairs = [];
          while (!isBreak()) pairs.push([item(depth + 1), item(depth + 1)]);
          pos++;
          return { k: "map", v: pairs, indef: true };
        }
        throw new Error(`CBOR: indefinite length is not allowed for major type ${mt} at offset ${start}`);
      }

      const n = readArg(ai, start);
      switch (mt) {
        case 0:
          return { k: "int", v: n };
        case 1:
          return { k: "int", v: typeof n === "bigint" || n >= Number.MAX_SAFE_INTEGER ? -1n - BigInt(n) : -1 - n };
        case 2: {
          const len = count(n, 1, start);
          return { k: "bytes", v: bytes.slice(pos, (pos += len)) };
        }
        case 3: {
          const len = count(n, 1, start);
          try {
            return { k: "text", v: utf8Decode(bytes.subarray(pos, (pos += len))) };
          } catch {
            throw new Error(`CBOR: text string at offset ${start} is not valid UTF-8`);
          }
        }
        case 4: {
          const items = [];
          for (let i = count(n, 1, start); i > 0; i--) items.push(item(depth + 1));
          return { k: "array", v: items };
        }
        case 5: {
          const pairs = [];
          for (let i = count(n, 2, start); i > 0; i--) pairs.push([item(depth + 1), item(depth + 1)]);
          return { k: "map", v: pairs };
        }
        case 6:
          return { k: "tag", tag: n, v: item(depth + 1) };
      }
    }

    const items = [];
    while (pos < bytes.length) items.push(item(0));
    return items;
  }

  function floatToDiag(v) {
    if (Number.isNaN(v)) return "NaN";
    if (v === Infinity) return "Infinity";
    if (v === -Infinity) return "-Infinity";
    if (Object.is(v, -0)) return "-0.0";
    const s = String(v);
    return /[.eE]/.test(s) ? s : s + ".0";
  }

  // CBOR diagnostic notation (RFC 8949 section 8), pretty-printed.
  function cborDiagnostic(node, indent = "") {
    const inner = indent + "  ";
    let open, close, parts;
    switch (node.k) {
      case "int": return String(node.v);
      case "float": return floatToDiag(node.v);
      case "bytes": return `h'${bytesToHex(node.v)}'`;
      case "text": return JSON.stringify(node.v);
      case "bool": return String(node.v);
      case "null": return "null";
      case "undefined": return "undefined";
      case "simple": return `simple(${node.v})`;
      case "tag": return `${node.tag}(${cborDiagnostic(node.v, indent)})`;
      case "chunks":
        open = "(_ "; close = ")";
        parts = node.v.map((c) => cborDiagnostic(c, inner));
        break;
      case "array":
        open = node.indef ? "[_ " : "["; close = "]";
        parts = node.v.map((c) => cborDiagnostic(c, inner));
        break;
      case "map":
        open = node.indef ? "{_ " : "{"; close = "}";
        parts = node.v.map(([a, b]) => cborDiagnostic(a, inner) + ": " + cborDiagnostic(b, inner));
        break;
    }
    const flat = open + parts.join(", ") + close;
    if (!flat.includes("\n") && indent.length + flat.length <= 72) return flat;
    return open.trimEnd() + "\n" + parts.map((p) => inner + p).join(",\n") + "\n" + indent + close;
  }

  // Encodes a JSON value (BigInt allowed) with the shortest heads and floats.
  function cborEncode(value) {
    const out = [];
    const pushBytes = (b) => { for (const x of b) out.push(x); };

    function head(mt, n) {
      if (typeof n === "bigint" && n <= BigInt(Number.MAX_SAFE_INTEGER)) n = Number(n);
      if (typeof n === "number" && n < 24) return out.push((mt << 5) | n);
      if (typeof n === "number" && n < 0x100) return out.push((mt << 5) | 24, n);
      if (typeof n === "number" && n < 0x10000) return out.push((mt << 5) | 25, n >> 8, n & 0xff);
      if (typeof n === "number" && n < 0x100000000) {
        return out.push((mt << 5) | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
      }
      const big = BigInt(n);
      out.push((mt << 5) | 27);
      for (let shift = 56n; shift >= 0n; shift -= 8n) out.push(Number((big >> shift) & 0xffn));
    }

    function float(v) {
      if (Number.isNaN(v)) return out.push(0xf9, 0x7e, 0x00);
      if (Math.fround(v) === v) {
        const dv = new DataView(new ArrayBuffer(4));
        dv.setFloat32(0, v);
        const bits = dv.getUint32(0);
        const sign = bits >>> 31, exp = (bits >>> 23) & 0xff, mant = bits & 0x7fffff;
        // Half precision when it holds the value exactly (normal numbers, zero, infinity).
        let half = -1;
        if (exp === 0 && mant === 0) half = sign << 15;
        else if (exp === 255 && mant === 0) half = (sign << 15) | 0x7c00;
        else if (exp - 127 >= -14 && exp - 127 <= 15 && (mant & 0x1fff) === 0) {
          half = (sign << 15) | ((exp - 127 + 15) << 10) | (mant >>> 13);
        }
        if (half >= 0) return out.push(0xf9, half >> 8, half & 0xff);
        return out.push(0xfa, ...new Uint8Array(dv.buffer));
      }
      const dv = new DataView(new ArrayBuffer(8));
      dv.setFloat64(0, v);
      out.push(0xfb, ...new Uint8Array(dv.buffer));
    }

    function enc(v, depth) {
      if (depth > MAX_DEPTH) throw new Error("JSON nested too deeply");
      if (v === null) return out.push(0xf6);
      if (v === true) return out.push(0xf5);
      if (v === false) return out.push(0xf4);
      if (typeof v === "bigint") {
        const neg = v < 0n, mag = neg ? -1n - v : v;
        if (mag < 1n << 64n) return head(neg ? 1 : 0, mag);
        let hex = mag.toString(16);
        if (hex.length % 2) hex = "0" + hex;
        const b = hexToBytes(hex);
        head(6, neg ? 3 : 2); // bignum tags
        head(2, b.length);
        return pushBytes(b);
      }
      if (v instanceof FloatLiteral) return float(v.v);
      if (typeof v === "number") {
        if (Number.isSafeInteger(v) && !Object.is(v, -0)) return v >= 0 ? head(0, v) : head(1, -1 - v);
        return float(v);
      }
      if (typeof v === "string") {
        const b = utf8Encode(v);
        head(3, b.length);
        return pushBytes(b);
      }
      if (Array.isArray(v)) {
        head(4, v.length);
        for (const x of v) enc(x, depth + 1);
        return;
      }
      const keys = Object.keys(v);
      head(5, keys.length);
      for (const k of keys) { enc(k, depth + 1); enc(v[k], depth + 1); }
    }

    enc(value, 0);
    return Uint8Array.from(out);
  }

  // ---------- JWT ----------
  // Decodes only; the signature is not verified.
  function decodeJWT(token) {
    const parts = token.trim().split(".");
    if (parts.length !== 3 && parts.length !== 5) {
      throw new Error(`A JWT has 3 parts separated by "." (5 for an encrypted JWE); this has ${parts.length}`);
    }
    const part = (p, name) => {
      try { return utf8Decode(base64ToBytes(p)); } catch (e) { throw new Error(`${name}: ${e.message}`); }
    };
    const header = part(parts[0], "Header");
    if (parts.length === 5) return { header, encrypted: true };
    return { header, payload: part(parts[1], "Payload"), signature: parts[2] };
  }

  return {
    utf8Encode, utf8Decode, isUtf8,
    bytesToHex, hexToBytes,
    bytesToBase64, base64ToBytes,
    parseJSON, formatJSON, hasRawJSON,
    cborDecode, cborDiagnostic, cborEncode,
    decodeJWT,
  };
})();

if (typeof module !== "undefined") module.exports = Codecs;
