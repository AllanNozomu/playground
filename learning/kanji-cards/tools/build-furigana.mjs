// Builds furigana-data.js: the reading of every sentence in sentences-data.js, from Tatoeba's
// transcriptions (CC BY 2.0 FR, https://tatoeba.org).
// Usage: node tools/build-furigana.mjs <transcriptions.csv>   (run from the kanji-cards folder)
// transcriptions.csv is in https://downloads.tatoeba.org/exports/transcriptions.tar.bz2
//
// Tatoeba writes "[場所|ば|しょ]": one reading per kanji when it can be split, else one for the
// whole word ("[今日|きょう]"). The app's format is "[場|ば][所|しょ]": split wherever Tatoeba did.
// Transcriptions with no user were made by software and not checked by a person: listed apart.
import fs from "node:fs";

const [file] = process.argv.slice(2);
if (!file) throw new Error("usage: node tools/build-furigana.mjs <transcriptions.csv>");

const SENTENCES = new Function(fs.readFileSync("sentences-data.js", "utf8") + ";return SENTENCES;")();
const text = new Map(SENTENCES.map((r) => [String(r[0]), r[2]]));

const split = (t) =>
  t.replace(/\[([^|\]]+)\|([^\]]+)\]/g, (all, base, readings) => {
    const parts = readings.split("|");
    const chars = [...base];
    return parts.length > 1 && parts.length === chars.length ? chars.map((c, i) => `[${c}|${parts[i]}]`).join("") : `[${base}|${parts.join("")}]`;
  });

const out = {}, unchecked = [];
for (const line of fs.readFileSync(file, "utf8").split("\n")) {
  const [id, lang, , user, t] = line.split("\t");
  if (lang !== "jpn" || !text.has(id) || !t) continue;
  const f = split(t);
  if (f.replace(/\[([^|\]]+)\|[^\]]*\]/g, "$1") !== text.get(id)) continue; // text changed since: skip
  out[id] = f;
  if (!user || user === "\\N") unchecked.push(+id);
}

const missing = SENTENCES.length - Object.keys(out).length;
fs.writeFileSync(
  "furigana-data.js",
  `// Readings of the sentences in sentences-data.js: { tatoeba id: "[漢|かん][字|じ]を…" }.
// From Tatoeba transcriptions (https://tatoeba.org), CC BY 2.0 FR. Built by tools/build-furigana.mjs.
// FURIGANA_UNCHECKED: ids whose readings were made by software and not checked by a person.
const FURIGANA = {\n${Object.entries(out).map(([id, f]) => `${id}:${JSON.stringify(f)}`).join(",\n")}\n};
const FURIGANA_UNCHECKED = new Set([${unchecked.join(",")}]);
`
);
console.log(`furigana for ${Object.keys(out).length} sentences (${unchecked.length} unchecked), ${missing} without`);
