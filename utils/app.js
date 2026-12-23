// Page UI. Everything stays in memory: nothing is sent, stored or logged.
"use strict";

(() => {
  const C = Codecs, G = Gen, S = Strings, N = Numbers;

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, "");
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    e.append(...children);
    return e;
  }

  const clamp = (n, min, max) => Math.min(max, Math.max(min, Math.floor(Number(n) || min)));

  // ---------- Helpers for the encoders ----------

  // Shows decoded bytes as text when they are valid UTF-8, else as hex.
  function showBytes(bytes, as) {
    if (as === "hex") return { output: C.bytesToHex(bytes), note: `${bytes.length} bytes` };
    if (as === "text") {
      return { output: C.utf8Decode(bytes, false), note: C.isUtf8(bytes) ? "" : "Not valid UTF-8: bad bytes are shown as \uFFFD" };
    }
    if (C.isUtf8(bytes)) return { output: C.utf8Decode(bytes) };
    return { output: C.bytesToHex(bytes), note: `Not valid UTF-8 text, so shown as hex (${bytes.length} bytes)` };
  }

  function readBytes(input, as) {
    if (as === "hex") return C.hexToBytes(input);
    if (as === "base64") return C.base64ToBytes(input);
    try { return C.hexToBytes(input); } catch { /* not hex: try Base64 */ }
    try { return C.base64ToBytes(input); } catch { throw new Error("Input is neither valid hex nor valid Base64"); }
  }

  function relative(seconds) {
    const diff = seconds - Date.now() / 1000, abs = Math.abs(diff);
    const [n, unit] = abs < 60 ? [abs, "s"] : abs < 3600 ? [abs / 60, "min"] : abs < 86400 ? [abs / 3600, "h"] : [abs / 86400, "days"];
    const s = `${Math.round(n)} ${unit}`;
    return diff < 0 ? `${s} ago` : `in ${s}`;
  }

  function jwtText(token) {
    const jwt = C.decodeJWT(token);
    const pretty = (text, name) => {
      try { return C.formatJSON(text, 2); } catch { return `(${name} is not JSON)\n${text}`; }
    };
    const out = ["Header", pretty(jwt.header, "header")];
    if (jwt.encrypted) {
      out.push("", "This is an encrypted JWE: only the header can be read without the key.");
      return { output: out.join("\n") };
    }
    out.push("", "Payload", pretty(jwt.payload, "payload"));
    let claims = {};
    try { claims = JSON.parse(jwt.payload); } catch { /* shown above */ }
    const times = ["iat", "nbf", "exp", "auth_time"].filter((k) => typeof claims[k] === "number");
    if (times.length) {
      out.push("", "Times (UTC)");
      for (const k of times) {
        const iso = new Date(claims[k] * 1000).toISOString().replace(".000Z", "Z");
        out.push(`${k.padEnd(9)} ${iso}  (${relative(claims[k])})`);
      }
    }
    out.push("", "Signature (not verified)", jwt.signature || "(none)");
    const expired = typeof claims.exp === "number" && claims.exp < Date.now() / 1000;
    return { output: out.join("\n"), note: expired ? "Token is expired" : "" };
  }

  // ---------- Helpers for the string utils ----------

  function regexView(text, matches, truncated) {
    const hl = el("div", { class: "hl" });
    let last = 0;
    for (const m of matches) {
      if (!m[0].length || m.index < last) continue;
      hl.append(text.slice(last, m.index), el("mark", {}, m[0]));
      last = m.index + m[0].length;
    }
    hl.append(text.slice(last));

    const show = (v) => (v === undefined ? "undefined" : JSON.stringify(v));
    const list = el("ol", { class: "matches" }, ...matches.map((m) => {
      const groups = m.slice(1).map((g, i) => el("span", { class: "group" }, `$${i + 1} = ${show(g)}`));
      for (const [name, g] of Object.entries(m.groups || {})) groups.push(el("span", { class: "group" }, `<${name}> = ${show(g)}`));
      return el("li", {}, el("code", {}, show(m[0])), el("span", { class: "at" }, ` at ${m.index}`), ...groups);
    }));
    const count = `${matches.length}${truncated ? "+" : ""} match${matches.length === 1 ? "" : "es"}`;
    return {
      nodes: [hl, ...(matches.length ? [list] : [])],
      copy: matches.map((m) => m[0]).join("\n"),
      note: truncated ? `${count}: showing the first ${matches.length}` : count,
    };
  }

  // ---------- Tools ----------
  // A tool has: id, name, modes (shown as buttons when more than one), options, run(input, mode, opts).
  // input: false makes a generator (no input box, a Generate button). Option kinds: check, choices,
  // number, text. An option shows only in its `mode`, or when its show(opts, mode) is true.

  // Choices can be an object, or a list of [value, label] when the order matters
  // (objects put number-like keys first).
  const choiceList = (choices) => (Array.isArray(choices) ? choices : Object.entries(choices));
  const WIDTHS = [["none", "Any size"], ["8", "8 bits"], ["16", "16 bits"], ["32", "32 bits"], ["64", "64 bits"], ["128", "128 bits"]];
  function baseFrom(value, label) {
    const b = Number(value);
    if (!Number.isInteger(b) || b < 2 || b > 36) throw new Error(`${label} must be a whole number from 2 to 36`);
    return b;
  }

  const nameBased = (o, m) => m === "v3" || m === "v5";
  const UUID_NOTES = {
    v1: "v1: time (100 ns since 1582) + random node; no MAC address is used",
    v3: "v3: MD5 of namespace + name; the same input always gives the same UUID",
    v4: "v4: 122 random bits",
    v5: "v5: SHA-1 of namespace + name; the same input always gives the same UUID",
    v6: "v6: like v1 but with the time first, so it sorts by creation time",
    v7: "v7: Unix time in ms + random; sorts by creation time (recommended for database keys)",
    nil: "Nil: all zeros",
    max: "Max: all ones",
  };

  const GROUPS = [
    {
      name: "Encoders",
      tools: [
        {
          id: "base64", name: "Base64",
          modes: { encode: "Encode", decode: "Decode" },
          placeholder: { encode: "Text to encode", decode: "Base64 or Base64url (padding optional)" },
          options: [
            { id: "inputAs", label: "Input", mode: "encode", choices: { text: "Text (UTF-8)", hex: "Hex bytes" } },
            { id: "url", label: "URL-safe (- _)", mode: "encode", check: false },
            { id: "pad", label: "Padding (=)", mode: "encode", check: true },
            { id: "outputAs", label: "Output", mode: "decode", choices: { auto: "Auto", text: "Text (UTF-8)", hex: "Hex" } },
          ],
          run(input, mode, o) {
            if (mode === "encode") {
              const bytes = o.inputAs === "hex" ? C.hexToBytes(input) : C.utf8Encode(input);
              return { output: C.bytesToBase64(bytes, { url: o.url, pad: o.pad }) };
            }
            return showBytes(C.base64ToBytes(input), o.outputAs);
          },
        },
        {
          id: "hex", name: "Hex",
          modes: { encode: "Text → Hex", decode: "Hex → Text" },
          placeholder: { encode: "Text to encode", decode: "Hex, e.g. 48656c6c6f, 48 65 6c or 0x48, 0x65" },
          options: [
            { id: "sep", label: "Separator", mode: "encode", choices: { "": "None", " ": "Space", ":": "Colon" } },
            { id: "upper", label: "Uppercase", mode: "encode", check: false },
          ],
          run(input, mode, o) {
            if (mode === "encode") return { output: C.bytesToHex(C.utf8Encode(input), o.sep, o.upper) };
            return showBytes(C.hexToBytes(input), "text");
          },
        },
        {
          id: "url", name: "URL",
          modes: { encode: "Encode", decode: "Decode" },
          placeholder: { encode: "Text to percent-encode", decode: "Percent-encoded text, e.g. a%20b%26c" },
          options: [{ id: "form", label: "Form encoding (space as +)", check: false }],
          run(input, mode, o) {
            if (mode === "encode") {
              const s = encodeURIComponent(input);
              return { output: o.form ? s.replace(/%20/g, "+") : s };
            }
            try {
              return { output: decodeURIComponent(o.form ? input.replace(/\+/g, " ") : input) };
            } catch {
              throw new Error("Malformed percent-encoding: a % is not followed by a valid UTF-8 sequence");
            }
          },
        },
        {
          id: "json", name: "JSON", swap: false,
          modes: { format: "Format", minify: "Minify" },
          placeholder: { format: "JSON to format", minify: "JSON to minify" },
          options: [
            { id: "indent", label: "Indent", mode: "format", choices: { 2: "2 spaces", 4: "4 spaces", tab: "Tab" } },
            { id: "sort", label: "Sort keys", check: false },
          ],
          run(input, mode, o) {
            const indent = mode === "minify" ? undefined : o.indent === "tab" ? "\t" : Number(o.indent);
            return {
              output: C.formatJSON(input, indent, o.sort),
              note: C.hasRawJSON ? "" : "This browser may round numbers longer than 15 digits",
            };
          },
        },
        {
          id: "cbor", name: "CBOR",
          modes: { decode: "Decode", encode: "Encode from JSON" },
          placeholder: { decode: "CBOR as hex or Base64, e.g. a2616101616282 0203", encode: "JSON to encode as CBOR" },
          options: [
            { id: "inputAs", label: "Input", mode: "decode", choices: { auto: "Auto", hex: "Hex", base64: "Base64" } },
            { id: "outputAs", label: "Output", mode: "encode", choices: { hex: "Hex", base64: "Base64" } },
          ],
          run(input, mode, o) {
            if (mode === "encode") {
              const bytes = C.cborEncode(C.parseJSON(input, { bigints: true }));
              return { output: o.outputAs === "base64" ? C.bytesToBase64(bytes) : C.bytesToHex(bytes), note: `${bytes.length} bytes` };
            }
            const bytes = readBytes(input, o.inputAs);
            const items = C.cborDecode(bytes);
            const notes = [`${bytes.length} bytes, shown in CBOR diagnostic notation`];
            if (items.length > 1) notes.push(`${items.length} top-level items (CBOR sequence)`);
            return { output: items.map((n) => C.cborDiagnostic(n)).join("\n\n"), note: notes.join(" · ") };
          },
        },
        {
          id: "jwt", name: "JWT",
          placeholder: { "": "eyJhbGciOi..." },
          run: jwtText,
        },
      ],
    },
    {
      name: "String utils",
      tools: [
        {
          id: "info", name: "String info",
          placeholder: { "": "Text to inspect" },
          run(input) {
            const rows = S.stats(input);
            const width = Math.max(...rows.map(([label]) => label.length)) + 2;
            return { output: rows.map(([label, n]) => label.padEnd(width) + n.toLocaleString("en-US")).join("\n") };
          },
        },
        {
          id: "transform", name: "Transform",
          placeholder: { "": "Text to transform" },
          options: [
            {
              id: "op", label: "Operation", choices: {
                reverse: "Reverse", upper: "UPPERCASE", lower: "lowercase", title: "Title Case",
                camel: "camelCase", pascal: "PascalCase", snake: "snake_case", kebab: "kebab-case", constant: "CONSTANT_CASE",
                trim: "Trim each line", sortLines: "Sort lines", uniqueLines: "Remove duplicate lines", reverseLines: "Reverse line order",
              },
            },
          ],
          run: (input, mode, o) => ({ output: S.transform(input, o.op) }),
        },
        {
          id: "regex", name: "Regex", swap: false,
          modes: { match: "Match", replace: "Replace" },
          placeholder: { match: "Text to search", replace: "Text to search" },
          options: [
            { id: "pattern", label: "Pattern", text: "", wide: true, placeholder: "e.g. (?<year>\\d{4})-(\\d{2})" },
            { id: "replacement", label: "Replace with", text: "", wide: true, mode: "replace", placeholder: "e.g. $2/$<year>  ($& = whole match)" },
            { id: "g", label: "g (all matches)", check: true },
            { id: "i", label: "i (ignore case)", check: false },
            { id: "m", label: "m (^ $ per line)", check: false },
            { id: "s", label: "s (. matches newline)", check: false },
            { id: "u", label: "u (Unicode)", check: false },
          ],
          run(input, mode, o) {
            if (!o.pattern) return { output: "", note: "Type a pattern" };
            const flags = ["g", "i", "m", "s", "u"].filter((f) => o[f]).join("");
            if (mode === "replace") {
              const r = S.regexReplace(o.pattern, flags, input, o.replacement);
              return { output: r.output, note: `${r.count} replacement${r.count === 1 ? "" : "s"}` };
            }
            const { matches, truncated } = S.regexMatches(o.pattern, flags, input);
            return regexView(input, matches, truncated);
          },
        },
      ],
    },
    {
      name: "Generators",
      tools: [
        {
          id: "uuid", name: "UUID", input: false,
          modes: { v1: "v1", v3: "v3", v4: "v4", v5: "v5", v6: "v6", v7: "v7", nil: "Nil", max: "Max" },
          defaultMode: "v4",
          options: [
            { id: "count", label: "How many", number: 5, min: 1, max: 1000, show: (o, m) => !nameBased(o, m) && m !== "nil" && m !== "max" },
            { id: "ns", label: "Namespace", choices: { dns: "DNS", url: "URL", oid: "OID", x500: "X.500", custom: "Custom" }, show: nameBased },
            { id: "nsCustom", label: "Namespace UUID", text: "", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", show: (o, m) => nameBased(o, m) && o.ns === "custom" },
            { id: "name", label: "Name", text: "", wide: true, placeholder: "e.g. example.com", show: nameBased },
            { id: "hyphens", label: "Hyphens", check: true },
            { id: "upper", label: "Uppercase", check: false },
          ],
          run(_, mode, o) {
            let ids;
            if (mode === "v3" || mode === "v5") {
              const ns = o.ns === "custom" ? o.nsCustom : G.NAMESPACES[o.ns];
              ids = [G.uuidNamed(mode === "v3" ? 3 : 5, ns, o.name)];
            } else {
              const n = mode === "nil" || mode === "max" ? 1 : clamp(o.count, 1, 1000);
              ids = Array.from({ length: n }, () => G.uuid(mode));
            }
            ids = ids.map((id) => {
              if (!o.hyphens) id = id.replace(/-/g, "");
              return o.upper ? id.toUpperCase() : id;
            });
            return { output: ids.join("\n"), note: UUID_NOTES[mode] };
          },
        },
        {
          id: "lorem", name: "Random text", input: false,
          modes: { lorem: "Lorem ipsum", random: "Random characters" },
          options: [
            { id: "count", label: "How many", number: 3, min: 1, max: 10000 },
            { id: "unit", label: "", choices: { paragraphs: "Paragraphs", sentences: "Sentences", words: "Words" } },
            { id: "start", label: "Start with “Lorem ipsum”", check: true, mode: "lorem" },
            { id: "numbers", label: "Numbers", check: false },
            { id: "special", label: "Special characters", check: false },
            { id: "specials", label: "", text: "-?!%@#$&*", placeholder: "characters to use", show: (o) => o.special },
          ],
          run(_, mode, o) {
            const output = G.randomText({
              source: mode, unit: o.unit, count: clamp(o.count, 1, 10000), start: o.start,
              numbers: o.numbers, specials: o.special ? o.specials : "",
            });
            const words = output.split(/\s+/).length;
            return { output, note: `${words.toLocaleString("en-US")} words · ${output.length.toLocaleString("en-US")} characters` };
          },
        },
      ],
    },
    {
      name: "Numbers",
      tools: [
        {
          id: "bases", name: "Base converter",
          placeholder: { "": "One number per line: 255, -42, 0xff, 0b1010, 0o17" },
          options: [
            { id: "base", label: "Input base", choices: [["auto", "Auto (0x, 0b, 0o prefixes)"], ["2", "2 (binary)"], ["8", "8 (octal)"], ["10", "10 (decimal)"], ["16", "16 (hex)"], ["custom", "Other"]] },
            { id: "customBase", label: "Base", number: 36, min: 2, max: 36, show: (o) => o.base === "custom" },
            { id: "width", label: "Bit width", choices: WIDTHS },
            { id: "extraBase", label: "Also show base", text: "", placeholder: "2–36" },
            { id: "grouped", label: "Group digits", check: true },
          ],
          run(input, mode, o) {
            const base = o.base === "custom" ? baseFrom(o.customBase, "Input base") : o.base;
            const extraBase = o.extraBase.trim() ? baseFrom(o.extraBase, "Also show base") : undefined;
            const width = o.width === "none" ? undefined : Number(o.width);
            return {
              output: N.convert(input, { base, width, grouped: o.grouped, extraBase }),
              note: width ? `Negative numbers are shown in ${width}-bit two's complement` : "",
            };
          },
        },
        {
          id: "bitwise", name: "Bitwise", input: false, live: true,
          options: [
            { id: "a", label: "A", text: "0b1011", placeholder: "e.g. 42, 0xff, 0b1010" },
            { id: "op", label: "", choices: Object.fromEntries(Object.entries(N.OPS).map(([k, v]) => [k, v.label])) },
            { id: "b", label: "B", text: "2", placeholder: "number", show: (o) => !N.OPS[o.op].unary },
            { id: "width", label: "Bit width", choices: WIDTHS, default: "32" },
            { id: "grouped", label: "Group digits", check: true },
          ],
          run(_, mode, o) {
            const width = o.width === "none" ? undefined : Number(o.width);
            return N.bitwise({ a: o.a, b: o.b, op: o.op, width, grouped: o.grouped });
          },
        },
      ],
    },
  ];

  const TOOLS = GROUPS.flatMap((g) => g.tools);
  for (const t of TOOLS) {
    t.modes ||= { "": "" };
    t.options ||= [];
    t.placeholder ||= {};
  }

  // In-memory state only (never localStorage), so pasted data is gone when the tab closes.
  const state = Object.fromEntries(TOOLS.map((t) => [t.id, {
    mode: t.defaultMode || Object.keys(t.modes)[0],
    input: "",
    result: null,
    opts: Object.fromEntries(t.options.map((op) => [op.id,
      "check" in op ? op.check : "number" in op ? op.number : "text" in op ? op.text : op.default ?? choiceList(op.choices)[0][0]])),
  }]));
  let current = TOOLS[0];

  const menu = document.getElementById("menu");
  const main = document.getElementById("tool");
  const noAssist = { spellcheck: "false", autocomplete: "off", autocorrect: "off", autocapitalize: "off" };

  function renderMenu() {
    menu.replaceChildren(...GROUPS.map((g) => el("div", { class: "group" },
      el("h2", {}, g.name),
      ...g.tools.map((tool) => el("button", {
        type: "button", "aria-current": tool === current ? "page" : false,
        onclick: () => { current = tool; render({ focusInput: true }); },
      }, tool.name)))));
  }

  // generate: for generators, make a new result instead of showing the last one.
  function render({ focusInput = false, generate = false } = {}) {
    const keepFocus = document.activeElement && document.activeElement.id;
    renderMenu();
    const t = current, s = state[t.id];
    const isGenerator = t.input === false;

    const input = el("textarea", { id: "input", ...noAssist, placeholder: t.placeholder[s.mode] || "" });
    input.value = s.input;
    const output = el("textarea", { id: "output", ...noAssist, readonly: true });
    const view = el("div", { class: "view", id: "view", tabindex: "0", hidden: true });
    const status = el("p", { class: "status", "aria-live": "polite" });

    const show = (r) => {
      status.className = "status";
      if (r instanceof Error) {
        output.value = "";
        status.textContent = r.message;
        status.className = "status error";
      } else {
        output.value = r.nodes ? r.copy || "" : r.output;
        status.textContent = r.note || "";
      }
      const nodes = r && r.nodes;
      output.hidden = !!nodes;
      view.hidden = !nodes;
      view.replaceChildren(...(nodes || []));
    };

    const update = () => {
      s.input = input.value;
      if (!isGenerator && !s.input) { s.result = { output: "" }; return show(s.result); }
      try { s.result = t.run(s.input, s.mode, s.opts); } catch (e) { s.result = e; }
      show(s.result);
    };
    input.addEventListener("input", update);

    // Option controls. Choices and checkboxes re-render, since they can show or hide other options.
    const controls = t.options.filter((op) => (op.show ? op.show(s.opts, s.mode) : !op.mode || op.mode === s.mode)).map((op) => {
      const id = `opt-${op.id}`;
      if ("check" in op) {
        const box = el("input", { type: "checkbox", id, onchange: (e) => { s.opts[op.id] = e.target.checked; render({ generate: true }); } });
        box.checked = s.opts[op.id];
        return el("label", { class: "opt" }, box, op.label);
      }
      if ("choices" in op) {
        const select = el("select", { id, "aria-label": op.label || op.id, onchange: (e) => { s.opts[op.id] = e.target.value; render({ generate: true }); } },
          ...choiceList(op.choices).map(([v, label]) => el("option", { value: v }, label)));
        select.value = s.opts[op.id];
        return el("label", { class: "opt" }, op.label, select);
      }
      const field = el("input", {
        id, ...noAssist,
        type: "number" in op ? "number" : "text",
        min: op.min, max: op.max, placeholder: op.placeholder,
        class: "number" in op ? "num" : "text",
        oninput: (e) => { s.opts[op.id] = e.target.value; update(); },
      });
      field.value = s.opts[op.id];
      return el("label", { class: "opt" + (op.wide ? " wide" : "") }, op.label, field);
    });

    const modeKeys = Object.keys(t.modes);
    const modes = modeKeys.length < 2 ? [] : [el("div", { class: "seg", role: "group", "aria-label": "Mode" },
      ...modeKeys.map((m) => el("button", {
        type: "button", "aria-pressed": String(m === s.mode),
        onclick: () => { s.mode = m; render({ generate: true }); },
      }, t.modes[m])))];

    const copy = el("button", {
      type: "button", class: "small",
      onclick: async () => {
        try { await navigator.clipboard.writeText(output.value); } catch { output.hidden = false; output.select(); document.execCommand("copy"); output.hidden = !view.hidden; }
        copy.textContent = "Copied";
        setTimeout(() => { copy.textContent = "Copy"; }, 1200);
      },
    }, "Copy");

    const outputPane = el("div", { class: "pane" },
      el("div", { class: "pane-head" }, el("label", { for: "output" }, "Output"), copy),
      output, view);

    let panes;
    if (isGenerator) {
      panes = el("div", { class: "panes single" }, outputPane);
    } else {
      const canSwap = t.swap !== false && modeKeys.length === 2;
      const swap = !canSwap ? el("div") : el("button", {
        type: "button", class: "swap", title: "Use output as input and switch mode", "aria-label": "Swap",
        onclick: () => {
          s.input = output.value;
          s.mode = modeKeys[(modeKeys.indexOf(s.mode) + 1) % 2];
          render({ focusInput: true });
        },
      }, "⇄");
      panes = el("div", { class: "panes" },
        el("div", { class: "pane" },
          el("div", { class: "pane-head" }, el("label", { for: "input" }, "Input"),
            el("button", { type: "button", class: "small", onclick: () => { input.value = ""; update(); input.focus(); } }, "Clear")),
          input),
        swap, outputPane);
    }

    const generateBtn = isGenerator && !t.live ? [el("button", { type: "button", class: "primary", id: "generate", onclick: update }, "Generate")] : [];
    main.replaceChildren(
      el("h2", { class: "tool-title" }, t.name),
      el("div", { class: "controls" }, ...generateBtn, ...modes, ...controls),
      panes,
      status,
    );

    if (isGenerator && !t.live && !generate && s.result) show(s.result);
    else update();

    if (focusInput) (isGenerator ? main.querySelector("#generate, .controls input, .controls select") : input).focus();
    else if (keepFocus && document.getElementById(keepFocus)) document.getElementById(keepFocus).focus();
  }

  render();

  // Offline copy of the page when served over http(s). Opening the file from disk works offline already.
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* still works online */ });
  }
})();
