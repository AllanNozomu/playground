// Page UI. Everything stays in memory: nothing is sent, stored or logged.
"use strict";

(() => {
  const C = Codecs;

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

  const TOOLS = [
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
      id: "jwt", name: "JWT", swap: false,
      modes: { decode: "Decode" },
      placeholder: { decode: "eyJhbGciOi..." },
      options: [],
      run: jwtText,
    },
  ];

  // In-memory state only (never localStorage), so pasted data is gone when the tab closes.
  const state = Object.fromEntries(TOOLS.map((t) => [t.id, {
    mode: Object.keys(t.modes)[0],
    input: "",
    opts: Object.fromEntries(t.options.map((op) => [op.id, "check" in op ? op.check : Object.keys(op.choices)[0]])),
  }]));
  let current = TOOLS[0];

  const tabs = document.getElementById("tabs");
  const main = document.getElementById("tool");
  const noAssist = { spellcheck: "false", autocomplete: "off", autocorrect: "off", autocapitalize: "off" };

  function render(focus = true) {
    const t = current, s = state[t.id];

    tabs.replaceChildren(...TOOLS.map((tool) => el("button", {
      type: "button", role: "tab", "aria-selected": String(tool === t),
      onclick: () => { current = tool; render(); },
    }, tool.name)));

    const input = el("textarea", { id: "input", ...noAssist, placeholder: t.placeholder[s.mode] || "" });
    input.value = s.input;
    const output = el("textarea", { id: "output", ...noAssist, readonly: true });
    const status = el("p", { class: "status", "aria-live": "polite" });

    const update = () => {
      s.input = input.value;
      status.className = "status";
      if (!s.input) { output.value = ""; status.textContent = ""; return; }
      try {
        const r = t.run(s.input, s.mode, s.opts);
        output.value = r.output;
        status.textContent = r.note || "";
      } catch (e) {
        output.value = "";
        status.textContent = e.message;
        status.className = "status error";
      }
    };
    input.addEventListener("input", update);

    const modeKeys = Object.keys(t.modes);
    const modes = modeKeys.length < 2 ? [] : [el("div", { class: "seg", role: "group", "aria-label": "Mode" },
      ...modeKeys.map((m) => el("button", {
        type: "button", "aria-pressed": String(m === s.mode),
        onclick: () => { s.mode = m; render(); },
      }, t.modes[m])))];

    const options = t.options.filter((op) => !op.mode || op.mode === s.mode).map((op) => {
      if ("check" in op) {
        const box = el("input", { type: "checkbox", onchange: (e) => { s.opts[op.id] = e.target.checked; update(); } });
        box.checked = s.opts[op.id];
        return el("label", { class: "opt" }, box, " ", op.label);
      }
      const select = el("select", { onchange: (e) => { s.opts[op.id] = e.target.value; update(); } },
        ...Object.entries(op.choices).map(([v, label]) => el("option", { value: v }, label)));
      select.value = s.opts[op.id];
      return el("label", { class: "opt" }, op.label + " ", select);
    });

    const copy = el("button", {
      type: "button", class: "small",
      onclick: async () => {
        try { await navigator.clipboard.writeText(output.value); } catch { output.select(); document.execCommand("copy"); }
        copy.textContent = "Copied";
        setTimeout(() => { copy.textContent = "Copy"; }, 1200);
      },
    }, "Copy");

    const swap = t.swap === false ? el("div") : el("button", {
      type: "button", class: "swap", title: "Use output as input and switch mode", "aria-label": "Swap",
      onclick: () => {
        s.input = output.value;
        s.mode = modeKeys[(modeKeys.indexOf(s.mode) + 1) % modeKeys.length];
        render();
      },
    }, "⇄");

    main.replaceChildren(
      el("div", { class: "controls" }, ...modes, ...options),
      el("div", { class: "panes" },
        el("div", { class: "pane" },
          el("div", { class: "pane-head" }, el("label", { for: "input" }, "Input"),
            el("button", { type: "button", class: "small", onclick: () => { input.value = ""; update(); input.focus(); } }, "Clear")),
          input),
        swap,
        el("div", { class: "pane" },
          el("div", { class: "pane-head" }, el("label", { for: "output" }, "Output"), copy),
          output)),
      status,
    );
    update();
    if (focus) input.focus();
  }

  render(false);
})();
