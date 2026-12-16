// Kanji Cards: JLPT flash cards with 4-choice answers. No dependencies.
// KANJI rows come from kanji-data.js: [kanji, level, meanings, on, kun]
// WORDS rows come from words-data.js: [word, level, meanings, reading] (kanji compounds like 天気)
// SIMILAR comes from similar-data.js: { kanji: "look-alike kanji" }

const LEVELS = [5, 4, 3, 2, 1];
const state = { level: 5, mode: "k2r", deck: [], pos: 0, card: null, answered: false, right: 0, total: 0 };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const toCard = ([kanji, level, meanings, on, kun]) => ({ kanji, level, meanings, on, kun });
const toWord = ([kanji, level, meanings, reading]) => ({ kanji, level, meanings, reading, word: true });
const kanjiByChar = new Map(KANJI.map((r) => [r[0], r]));

// "か.つ" -> "か(つ)": okurigana shown in parentheses.
const fmtKun = (r) => r.replace(/\.(.+)$/, "($1)");
// Kun'yomi first, on'yomi on the next line; a compound shows its word reading.
const readingText = (c) =>
  c.word ? c.reading : [c.kun.slice(0, 3).map(fmtKun).join("、"), c.on.slice(0, 3).join("、")].filter(Boolean).join("\n");
const meaningText = (c) => c.meanings.join(", ");

// Answer log, kept in localStorage and saved as a JSON file for later analysis.
const LOG_KEY = "kanjiCards.log";
const loadLog = () => {
  try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; }
};
function logAnswer(entry) {
  const log = loadLog();
  log.push(entry);
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
  updateLogButton(log.length);
}
const updateLogButton = (n) => ($("save-log").textContent = `Save log (${n})`);
function saveLog() {
  const log = loadLog();
  const blob = new Blob([JSON.stringify(log, null, 1)], { type: "application/json" });
  const a = el("a");
  a.href = URL.createObjectURL(blob);
  a.download = `kanji-cards-log-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function buildDeck() {
  state.deck = shuffle([
    ...KANJI.filter((r) => r[1] === state.level).map(toCard),
    ...WORDS.filter((r) => r[1] === state.level).map(toWord),
  ]);
  state.pos = 0;
  state.right = state.total = 0;
}

// Three distractors from the same level and kind (kanji or compound) whose shown label differs from the answer's and from each other.
function pickOptions(card, label) {
  const seen = new Set([label(card)]);
  const picks = [card];
  for (const c of shuffle(state.deck.slice())) {
    if (picks.length === 4) break;
    const l = label(c);
    if (c.kanji === card.kanji || !c.word !== !card.word || seen.has(l)) continue;
    seen.add(l);
    picks.push(c);
  }
  return shuffle(picks);
}

function render() {
  if (state.pos >= state.deck.length) {
    shuffle(state.deck);
    state.pos = 0;
  }
  const card = (state.card = state.deck[state.pos]);
  state.answered = false;

  const prompt = $("prompt");
  prompt.replaceChildren();
  if (state.mode === "k2r") {
    prompt.append(el("div", card.word ? "kanji word" : "kanji", card.kanji));
  } else {
    prompt.append(el("div", "meaning", meaningText(card)), el("div", "readings", readingText(card)));
  }

  const label = state.mode === "k2r" ? readingText : (c) => c.kanji;
  const box = $("options");
  box.className = "options" + (state.mode === "r2k" ? " kanji" : "");
  box.replaceChildren(
    ...pickOptions(card, label).map((c, i) => {
      const b = el("button");
      b.append(el("span", "n", String(i + 1)), document.createTextNode(label(c)));
      b.dataset.kanji = c.kanji;
      b.onclick = () => answer(b);
      return b;
    })
  );

  $("details").hidden = true;
  $("next").hidden = true;
  $("score").textContent = `${state.right} / ${state.total}`;
  $("progress").textContent = `· card ${state.pos + 1} of ${state.deck.length}`;
}

function answer(btn) {
  if (state.answered) return;
  state.answered = true;
  const card = state.card;
  const ok = btn.dataset.kanji === card.kanji;
  state.total++;
  if (ok) state.right++;

  for (const b of $("options").children) {
    b.disabled = true;
    if (b.dataset.kanji === card.kanji) b.classList.add("ok");
  }
  if (!ok) btn.classList.add("bad");

  const label = state.mode === "k2r" ? readingText : (c) => c.kanji;
  const byKanji = new Map([...$("options").children].map((b) => [b.dataset.kanji, b]));
  logAnswer({
    time: new Date().toISOString(),
    level: "N" + card.level,
    mode: state.mode === "k2r" ? "kanji→reading" : "meaning→kanji",
    kind: card.word ? "word" : "kanji",
    card: card.kanji,
    answer: label(card),
    correct: ok,
    chosen: btn.dataset.kanji,
    chosenAnswer: label(state.deck.find((c) => c.kanji === btn.dataset.kanji)),
    options: [...byKanji.keys()],
  });

  const d = $("details");
  const dl = el("dl");
  const row = (k, v) => dl.append(el("dt", null, k), el("dd", null, v || "—"));
  row("Meaning", meaningText(card));
  if (card.word) {
    row("Reading", card.reading);
    const parts = [...new Set(card.kanji)].filter((ch) => kanjiByChar.has(ch));
    row("Kanji", parts.map((ch) => `${ch} ${kanjiByChar.get(ch)[2][0]}`).join(" · "));
  } else {
    row("Kun'yomi", card.kun.map(fmtKun).join("、"));
    row("On'yomi", card.on.join("、"));
    const similar = [...(SIMILAR[card.kanji] || "")].map((ch) => kanjiByChar.get(ch));
    if (similar.length) {
      dl.append(el("dt", null, "Looks like"));
      const dd = el("dd", "similar");
      for (const [ch, lv, meanings, on, kun] of similar) {
        const s = el("span", "sim");
        s.title = [kun.slice(0, 2).map(fmtKun).join("、"), on.slice(0, 2).join("、")].filter(Boolean).join(" / ");
        s.append(el("b", null, ch), document.createTextNode(` ${meanings[0]} `), el("small", null, "N" + lv));
        dd.append(s);
      }
      dl.append(dd);
    }
  }
  row("Level", "N" + card.level);
  d.replaceChildren(el("div", card.word ? "big word" : "big", card.kanji), dl);
  d.hidden = false;

  $("score").textContent = `${state.right} / ${state.total}`;
  $("next").hidden = false;
  $("next").focus();
}

function next() {
  state.pos++;
  render();
}

function setPressed(group, match) {
  for (const b of $(group).children) b.setAttribute("aria-pressed", String(match(b)));
}

// Level buttons
for (const lv of LEVELS) {
  const b = el("button", null, "N" + lv);
  b.dataset.level = lv;
  b.onclick = () => {
    state.level = lv;
    setPressed("levels", (x) => +x.dataset.level === lv);
    buildDeck();
    render();
  };
  $("levels").append(b);
}
setPressed("levels", (x) => +x.dataset.level === state.level);

// Mode buttons
for (const b of $("modes").children) {
  b.onclick = () => {
    state.mode = b.dataset.mode;
    setPressed("modes", (x) => x === b);
    render();
  };
}

$("next").onclick = next;
$("save-log").onclick = saveLog;
updateLogButton(loadLog().length);

document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (!state.answered && e.key >= "1" && e.key <= "4") {
    const b = $("options").children[+e.key - 1];
    if (b) answer(b);
  } else if (state.answered && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    next();
  }
});

buildDeck();
render();
