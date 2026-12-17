// Builds sentences-data.js from Tatoeba exports (CC BY 2.0 FR, https://tatoeba.org).
// Usage: node tools/build-sentences.mjs <tatoeba dir>   (run from the kanji-cards folder)
// The dir needs, unpacked from https://downloads.tatoeba.org/exports/:
//   jpn_sentences_detailed.tsv, jpn-eng_links.tsv, eng_sentences.tsv (per_language/...), user_languages.csv
//
// Keeps short Japanese sentences by native speakers that have an English translation and whose
// kanji are all in kanji-data.js. A sentence's level is its hardest kanji. For every kanji it keeps
// up to PER_KANJI of the shortest sentences at that kanji's level, so examples never need harder kanji.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const PER_KANJI = 3;
const [dir] = process.argv.slice(2);
if (!dir) throw new Error("usage: node tools/build-sentences.mjs <tatoeba dir>");

const KANJI = new Function(fs.readFileSync("kanji-data.js", "utf8") + ";return KANJI;")();
const klevel = new Map(KANJI.map((r) => [r[0], r[1]]));

async function* rows(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, file)), crlfDelay: Infinity });
  for await (const line of rl) yield line.split("\t");
}

const natives = new Set();
for await (const [lang, level, user] of rows("user_languages.csv")) if (lang === "jpn" && level === "5") natives.add(user);

// Kana, known kanji, 々 and Japanese punctuation only: no Latin letters or digits.
const allowed = /^[\u3041-\u3096\u30a1-\u30fa\u30fc\u3005\u4e00-\u9fff。、？！「」『』・…〜ー]+$/u;
const jpn = new Map();
for await (const [id, , text, user] of rows("jpn_sentences_detailed.tsv")) {
  if (!natives.has(user) || text.length < 5 || text.length > 28 || !allowed.test(text)) continue;
  const kanji = [...text].filter((c) => /\p{Script=Han}/u.test(c) && c !== "々");
  if (!kanji.length || !kanji.every((c) => klevel.has(c))) continue;
  jpn.set(id, { id: +id, text, user, kanji, level: Math.min(...kanji.map((c) => klevel.get(c))) });
}

const links = new Map();
for await (const [j, e] of rows("jpn-eng_links.tsv")) if (jpn.has(j)) (links.get(e) || links.set(e, []).get(e)).push(j);
for await (const [id, , text] of rows("eng_sentences.tsv")) {
  for (const j of links.get(id) || []) {
    const s = jpn.get(j);
    if (!s.en || text.length < s.en.length) s.en = text; // shortest translation reads best as an answer
  }
}

const candidates = [...jpn.values()].filter((s) => s.en && s.en.length <= 90).sort((a, b) => a.text.length - b.text.length || a.id - b.id);
const picked = new Map();
for (const [k, lv] of klevel) {
  let n = 0;
  for (const s of candidates) {
    if (n === PER_KANJI) break;
    if (s.level === lv && s.kanji.includes(k)) {
      picked.set(s.id, s);
      n++;
    }
  }
}

const list = [...picked.values()].sort((a, b) => b.level - a.level || a.id - b.id);
fs.writeFileSync(
  "sentences-data.js",
  `// Example sentences: [tatoeba id, level, Japanese, English, author]\n` +
    `// From Tatoeba (https://tatoeba.org), CC BY 2.0 FR; each sentence's author is listed.\n` +
    `// Built by tools/build-sentences.mjs. Level is the hardest kanji in the sentence.\n` +
    `const SENTENCES = [\n${list.map((s) => JSON.stringify([s.id, s.level, s.text, s.en, s.user])).join(",\n")}\n];\n`
);
const counts = {};
for (const s of list) counts["N" + s.level] = (counts["N" + s.level] || 0) + 1;
const covered = new Set(list.flatMap((s) => s.kanji)).size;
console.log(`natives ${natives.size}, candidates ${candidates.length}, kept ${list.length}`, counts, `kanji with examples: ${covered}/${klevel.size}`);
