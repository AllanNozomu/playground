// Downloads JLPT-style questions for personal study and writes them to local/past-questions.js.
// local/ is gitignored: the questions are not ours to publish, so they stay on this machine.
// Usage: node tools/fetch-past-questions.mjs   (run from the kanji-cards folder)
//
// Source: github.com/dominhhai/jlpt-test, old-format level 1 (1級, about N1) multiple choice.
// The files are Shift-JIS CSV: "n,question" then ",1)a,2)b,3)c,4)d,answer".
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "..", "local");
const base = "https://raw.githubusercontent.com/dominhhai/jlpt-test/master/";
const files = ["mondai1kyu1_462.csv", "mondai1kyu1_1400.csv"];

const questions = new Map();
for (const file of files) {
  const res = await fetch(base + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const text = new TextDecoder("shift_jis").decode(await res.arrayBuffer());
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length - 1; i++) {
    const q = lines[i].match(/^\d+,(.+?),*$/);
    const o = lines[i + 1].match(/^,1\)(.*),2\)(.*),3\)(.*),4\)(.*),([1-4])\s*$/);
    if (!q || !o) continue;
    const options = o.slice(1, 5).map((s) => s.trim());
    const answer = options[+o[5] - 1];
    if (new Set(options).size !== 4 || questions.has(q[1])) continue;
    questions.set(q[1], [q[1], answer, options.filter((x) => x !== answer)]);
    i++;
  }
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "past-questions.js"),
  `// Local only (gitignored). From github.com/dominhhai/jlpt-test, for personal study.\n` +
    `// [question with （　　　） blank, answer, [3 wrong choices]]\n` +
    `const PAST_QUESTIONS = ${JSON.stringify([...questions.values()], null, 0).replace(/\],\[/g, "],\n[")};\n`
);
console.log(`Wrote ${questions.size} questions to local/past-questions.js`);
