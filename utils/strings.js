// String helpers: stats, transforms and regex.
"use strict";

const Strings = (() => {
  const hasSegmenter = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function";
  const segmenter = (granularity) => hasSegmenter ? new Intl.Segmenter(undefined, { granularity }) : null;
  const graphemeSeg = segmenter("grapheme"), wordSeg = segmenter("word"), sentenceSeg = segmenter("sentence");

  const graphemes = (s) => graphemeSeg ? Array.from(graphemeSeg.segment(s), (x) => x.segment) : Array.from(s);

  function countWords(s) {
    // The word segmenter also splits Japanese/Chinese text into words.
    if (wordSeg) { let n = 0; for (const x of wordSeg.segment(s)) if (x.isWordLike) n++; return n; }
    return (s.match(/[\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*/gu) || []).length;
  }

  function countSentences(s) {
    if (!s.trim()) return 0;
    if (sentenceSeg) { let n = 0; for (const x of sentenceSeg.segment(s)) if (x.segment.trim()) n++; return n; }
    return s.split(/[.!?。！？]+(?:\s|$)/).filter((x) => x.trim()).length;
  }

  function stats(s) {
    const codePoints = Array.from(s);
    return [
      ["Length (JS .length, UTF-16 units)", s.length],
      ["Code points", codePoints.length],
      ["Graphemes (visible characters)", graphemes(s).length],
      ["UTF-8 bytes", new TextEncoder().encode(s).length],
      ["Words", countWords(s)],
      ["Sentences", countSentences(s)],
      ["Lines", s === "" ? 0 : s.split(/\r\n|\r|\n/).length],
      ["Whitespace characters", (s.match(/\s/gu) || []).length],
      ["Non-ASCII code points", codePoints.filter((c) => c.codePointAt(0) > 127).length],
    ];
  }

  // ---------- Transforms ----------
  const lines = (s) => s.split("\n");
  const perLine = (f) => (s) => lines(s).map(f).join("\n");
  const capitalize = (w) => { const [first = "", ...rest] = w; return first.toUpperCase() + rest.join("").toLowerCase(); };
  // "parseHTTPResponse code-2" → ["parse", "HTTP", "Response", "code", "2"]
  const splitWords = (line) => line
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const joinWords = (sep, f) => perLine((l) => splitWords(l).map(f).join(sep));

  const TRANSFORMS = {
    reverse: (s) => graphemes(s).reverse().join(""),
    upper: (s) => s.toUpperCase(),
    lower: (s) => s.toLowerCase(),
    title: (s) => s.replace(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu, capitalize),
    camel: joinWords("", (w, i) => (i ? capitalize(w) : w.toLowerCase())),
    pascal: joinWords("", capitalize),
    snake: joinWords("_", (w) => w.toLowerCase()),
    kebab: joinWords("-", (w) => w.toLowerCase()),
    constant: joinWords("_", (w) => w.toUpperCase()),
    trim: perLine((l) => l.trim()),
    sortLines: (s) => lines(s).sort((a, b) => a.localeCompare(b)).join("\n"),
    uniqueLines: (s) => [...new Set(lines(s))].join("\n"),
    reverseLines: (s) => lines(s).reverse().join("\n"),
  };

  const transform = (s, op) => TRANSFORMS[op](s);

  // ---------- Regex ----------
  function makeRegex(pattern, flags) {
    try { return new RegExp(pattern, flags); } catch (e) { throw new Error(e.message); }
  }

  function regexMatches(pattern, flags, text, limit = 1000) {
    const re = makeRegex(pattern, flags);
    if (!re.global) {
      const m = re.exec(text);
      return { matches: m ? [m] : [], truncated: false };
    }
    const matches = [];
    for (const m of text.matchAll(re)) {
      if (matches.length === limit) return { matches, truncated: true };
      matches.push(m);
    }
    return { matches, truncated: false };
  }

  function regexReplace(pattern, flags, text, replacement) {
    const re = makeRegex(pattern, flags);
    const count = re.global ? [...text.matchAll(re)].length : (re.exec(text) ? 1 : 0);
    re.lastIndex = 0;
    return { output: text.replace(re, replacement), count };
  }

  return { stats, transform, graphemes, regexMatches, regexReplace };
})();

if (typeof module !== "undefined") module.exports = Strings;
