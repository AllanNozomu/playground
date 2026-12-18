// Integer base conversion and bitwise operations, on BigInt so any size works.
"use strict";

const Numbers = (() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
  const PREFIXES = { "0x": 16, "0b": 2, "0o": 8 };

  // Parses "255", "-0xff", "0b1111_1111", "0o377", "1 000 000", or digits in the given base.
  // base "auto" means decimal unless a 0x/0b/0o prefix says otherwise.
  function parseInteger(text, base = "auto") {
    let s = String(text).trim().replace(/[_\s']/g, "").toLowerCase();
    let neg = false;
    if (s[0] === "-" || s[0] === "+") { neg = s[0] === "-"; s = s.slice(1); }
    let b = base === "auto" ? 10 : Number(base);
    const prefixBase = PREFIXES[s.slice(0, 2)];
    if (prefixBase && (base === "auto" || prefixBase === b)) { b = prefixBase; s = s.slice(2); }
    if (!s) throw new Error(`"${String(text).trim()}" is not a number`);
    if (/[.,]/.test(s)) throw new Error("Only whole numbers are supported");
    let v = 0n;
    const B = BigInt(b);
    for (const c of s) {
      const d = DIGITS.indexOf(c);
      if (d < 0 || d >= b) throw new Error(`"${c}" is not a base-${b} digit`);
      v = v * B + BigInt(d);
    }
    return neg ? -v : v;
  }

  // Inserts sep every n digits, counting from the right.
  function group(digits, n, sep = "_") {
    let out = "";
    for (let i = digits.length; i > 0; i -= n) out = digits.slice(Math.max(0, i - n), i) + (out ? sep + out : "");
    return out;
  }

  function checkWidth(v, width) {
    const w = BigInt(width);
    if (v < -(1n << (w - 1n)) || v >= 1n << w) throw new Error(`${v} does not fit in ${width} bits`);
  }

  // Digits of v in base b. With a width, negatives are shown in two's complement and
  // bases 2, 8 and 16 are padded to the full width.
  function digitsIn(v, b, { width, grouped }) {
    const size = { 2: 4, 8: 3, 16: 4, 10: 3 }[b] || 0;
    let neg = false;
    if (width) v = BigInt.asUintN(width, v);
    else if (v < 0n) { neg = true; v = -v; }
    let s = v.toString(b);
    const padTo = width && { 2: width, 8: Math.ceil(width / 3), 16: width / 4 }[b];
    if (padTo) s = s.padStart(padTo, "0");
    if (grouped && size) s = group(s, size);
    return (neg ? "-" : "") + s;
  }

  const PREFIX = { 2: "0b", 8: "0o", 16: "0x" };
  const withPrefix = (digits, b) => {
    const p = PREFIX[b] || "";
    return digits[0] === "-" ? "-" + p + digits.slice(1) : p + digits;
  };

  // Rows of [label, value] for one integer.
  function representations(v, { width, grouped, extraBase }) {
    if (width) checkWidth(v, width);
    const rows = [];
    if (width) {
      rows.push(["Decimal (signed)", digitsIn(BigInt.asIntN(width, v), 10, { grouped })]);
      rows.push(["Decimal (unsigned)", digitsIn(BigInt.asUintN(width, v), 10, { grouped })]);
    } else {
      rows.push(["Decimal", digitsIn(v, 10, { grouped })]);
    }
    rows.push(["Hex", withPrefix(digitsIn(v, 16, { width, grouped }), 16)]);
    rows.push(["Octal", withPrefix(digitsIn(v, 8, { width, grouped }), 8)]);
    rows.push(["Binary", withPrefix(digitsIn(v, 2, { width, grouped }), 2)]);
    if (extraBase) rows.push([`Base ${extraBase}`, digitsIn(v, extraBase, { width })]);
    const bits = (width ? BigInt.asUintN(width, v) : v < 0n ? -v : v).toString(2);
    rows.push(["Bits set", String([...bits].filter((c) => c === "1").length)]);
    return rows;
  }

  const table = (rows) => {
    const w = Math.max(...rows.map(([label]) => label.length)) + 2;
    return rows.map(([label, value]) => label.padEnd(w) + value).join("\n");
  };

  // One block per non-empty input line.
  function convert(text, { base = "auto", width, grouped = true, extraBase }) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const blocks = lines.map((line) => {
      let body;
      try { body = table(representations(parseInteger(line, base), { width, grouped, extraBase })); }
      catch (e) { body = "Error: " + e.message; }
      return lines.length > 1 ? `${line}\n${body.replace(/^/gm, "  ")}` : body;
    });
    return blocks.join("\n\n");
  }

  // ---------- Bitwise ----------
  const OPS = {
    shl: { label: "A << B (shift left)", sym: "<<", shift: true },
    shr: { label: "A >> B (shift right, keeps sign)", sym: ">>", shift: true },
    ushr: { label: "A >>> B (shift right, fills with 0)", sym: ">>>", shift: true, needsWidth: true },
    rotl: { label: "Rotate A left by B", sym: "rotl", shift: true, needsWidth: true },
    rotr: { label: "Rotate A right by B", sym: "rotr", shift: true, needsWidth: true },
    and: { label: "A & B (AND)", sym: "&" },
    or: { label: "A | B (OR)", sym: "|" },
    xor: { label: "A ^ B (XOR)", sym: "^" },
    not: { label: "~A (NOT)", sym: "~", unary: true },
  };

  function bitwise({ a, b, op, width, grouped = true }) {
    const spec = OPS[op];
    if (spec.needsWidth && !width) throw new Error(`${spec.sym} needs a bit width`);
    const A = parseInteger(a);
    if (width) checkWidth(A, width);
    let B = null;
    if (!spec.unary) {
      B = parseInteger(b);
      if (spec.shift) {
        if (B < 0n) throw new Error("The shift amount (B) cannot be negative");
        if (B > 100000n) throw new Error("The shift amount (B) is too large");
      } else if (width) {
        checkWidth(B, width);
      }
    }
    const W = width ? BigInt(width) : 0n;
    const signed = (x) => (width ? BigInt.asIntN(width, x) : x);
    const unsigned = (x) => BigInt.asUintN(width, x);
    let r;
    switch (op) {
      case "shl": r = A << B; break;
      case "shr": r = signed(A) >> B; break;
      case "ushr": r = unsigned(A) >> B; break;
      case "rotl": case "rotr": {
        const n = (op === "rotl" ? B : W - B % W) % W, u = unsigned(A);
        r = unsigned((u << n) | (u >> (W - n))); // bits wrap around, none are lost
        break;
      }
      case "and": r = A & B; break;
      case "or": r = A | B; break;
      case "xor": r = A ^ B; break;
      case "not": r = ~A; break;
    }
    const lost = width && signed(r) !== r && unsigned(r) !== r;
    if (width) r = signed(r);

    // Binary lines, right-aligned so the bits line up.
    const bin = (x) => digitsIn(x, 2, { width, grouped });
    const shown = [["A", A], ...(B !== null && !spec.shift ? [["B", B]] : []), [expr(spec), r]];
    const binWidth = Math.max(...shown.map(([, x]) => bin(x).length));
    const lineFor = ([label, x]) => [label, `${bin(x).padStart(binWidth)}   (${x})`];
    const top = shown.map(lineFor);
    if (B !== null && spec.shift) top.splice(1, 0, ["B", String(B)]);

    const out = [table(top), "", "Result", table(representations(r, { width, grouped }))];
    return { output: out.join("\n"), note: lost ? `Bits beyond ${width} were dropped` : "" };
  }

  const expr = (spec) => (spec.unary ? "~A" : spec.sym.length > 3 ? `${spec.sym}(A, B)` : `A ${spec.sym} B`);

  return { parseInteger, convert, bitwise, OPS };
})();

if (typeof module !== "undefined") module.exports = Numbers;
